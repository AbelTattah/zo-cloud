import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createSession, getCurrentUser, normalizeEmail } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { encryptSecret } from "@/lib/crypto";
import { one, query, withTransaction } from "@/lib/db";
import { exchangeGithubCode, fetchGithubPrimaryEmail, fetchGithubUser } from "@/lib/github";
import { clientIp } from "@/lib/http";
import { notifyLogin, notifyWelcome } from "@/lib/notify";
import { appUrl, getGithubOAuth } from "@/lib/settings";
import type { UserRow } from "@/lib/types";
import { createWorkspaceForUser, setActiveWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

function fail(base: string, reason: string) {
  return NextResponse.redirect(`${base}/login?error=${encodeURIComponent(reason)}`);
}

export async function GET(req: Request) {
  const base = await appUrl();
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const jar = await cookies();
  const stored = jar.get("zo_gh_state")?.value ?? "";
  jar.delete("zo_gh_state");
  if (!code || !state || !stored) return fail(base, "github_cancelled");
  const [expectedState, mode, userId] = stored.split(":");
  if (!expectedState || expectedState !== state) return fail(base, "github_state_mismatch");

  const oauth = await getGithubOAuth();
  if (!oauth) return fail(base, "github_not_configured");

  try {
    const token = await exchangeGithubCode({ clientId: oauth.clientId, clientSecret: oauth.clientSecret, code, redirectUri: `${base}/api/auth/github/callback` });
    const ghUser = await fetchGithubUser(token);
    const encryptedToken = encryptSecret(token);
    const githubId = String(ghUser.id);

    if (mode === "link" && userId) {
      const me = await one<UserRow>("SELECT * FROM users WHERE id = $1", [userId]);
      if (!me) return fail(base, "github_link_failed");
      const taken = await one<{ id: string }>("SELECT id FROM users WHERE github_id = $1 AND id <> $2", [githubId, me.id]);
      if (taken) return NextResponse.redirect(`${base}/dashboard/settings?github=already_linked`);
      await query(
        "UPDATE users SET github_id = $2, github_login = $3, github_token = $4, github_connected_at = now() WHERE id = $1",
        [me.id, githubId, ghUser.login, encryptedToken],
      );
      await logAudit({
        userId: me.id,
        actorEmail: me.email,
        action: "auth.github_link",
        targetType: "user",
        targetId: me.id,
        detail: { github: ghUser.login },
        ip: clientIp(req),
      });
      return NextResponse.redirect(`${base}/dashboard/settings?github=connected`);
    }

    const email = normalizeEmail((await fetchGithubPrimaryEmail(token)) ?? ghUser.email ?? `${ghUser.login}@users.noreply.github.com`);
    const { user, isNew } = await withTransaction(async (client) => {
      let existing = (await client.query<UserRow>("SELECT * FROM users WHERE github_id = $1", [githubId])).rows[0];
      if (!existing) {
        existing = (await client.query<UserRow>("SELECT * FROM users WHERE email = $1", [email])).rows[0];
      }
      if (existing) {
        const res = await client.query<UserRow>(
          "UPDATE users SET github_id = $2, github_login = $3, github_token = $4, github_connected_at = now(), name = COALESCE(name, $5) WHERE id = $1 RETURNING *",
          [existing.id, githubId, ghUser.login, encryptedToken, ghUser.name],
        );
        return { user: res.rows[0], isNew: false };
      }
      const countRes = await client.query<{ n: string }>("SELECT count(*)::text AS n FROM users");
      const isFirst = Number(countRes.rows[0]?.n ?? 0) === 0;
      const adminEmail = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
      const isAdmin = isFirst || (adminEmail !== "" && adminEmail === email);
      const res = await client.query<UserRow>(
        `INSERT INTO users (email, name, password_hash, is_admin, github_id, github_login, github_token, github_connected_at)
         VALUES ($1, $2, NULL, $3, $4, $5, $6, now()) RETURNING *`,
        [email, ghUser.name || ghUser.login, isAdmin, githubId, ghUser.login, encryptedToken],
      );
      return { user: res.rows[0], isNew: true };
    });

    const existingWs = await one<{ id: string }>("SELECT id FROM workspaces WHERE owner_id = $1 ORDER BY created_at ASC LIMIT 1", [user.id]);
    if (existingWs) {
      await setActiveWorkspace(existingWs.id);
    } else {
      const ws = await createWorkspaceForUser(user, ghUser.name ? `${ghUser.name}'s workspace` : undefined);
      await setActiveWorkspace(ws.id);
    }
    const ip = clientIp(req);
    const ua = req.headers.get("user-agent");
    await createSession(user.id, { method: "github", ip, userAgent: ua });
    await logAudit({
      userId: user.id,
      actorEmail: user.email,
      action: "auth.login",
      targetType: "user",
      targetId: user.id,
      detail: { method: "github", github: ghUser.login },
      ip,
    });
    if (isNew) await notifyWelcome(user);
    else await notifyLogin(user, { method: "github", ip, userAgent: ua });
    return NextResponse.redirect(`${base}/dashboard`);
  } catch (err) {
    console.error("github oauth failed", err);
    return fail(base, "github_failed");
  }
}
