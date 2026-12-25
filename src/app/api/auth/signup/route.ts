import { NextResponse } from "next/server";
import { createSession, hashPassword, isValidEmail, normalizeEmail } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { one, query, withTransaction } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, rateLimit, readJson } from "@/lib/http";
import { notifyWelcome } from "@/lib/notify";
import type { UserRow, WorkspaceRow } from "@/lib/types";
import { createWorkspaceForUser, setActiveWorkspace } from "@/lib/workspaces";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  if (!rateLimit(`signup:${clientIp(req)}`, 10, 10 * 60_000)) return jsonError("Too many attempts. Try again in a few minutes.", 429);
  const body = await readJson<{ name?: string; email?: string; password?: string; invite?: string; referral?: string }>(req);
  if (!body) return jsonError("Invalid request");
  const email = normalizeEmail(body.email ?? "");
  const password = body.password ?? "";
  const name = (body.name ?? "").trim().slice(0, 80);
  if (!isValidEmail(email)) return jsonError("Enter a valid email address");
  if (password.length < 8) return jsonError("Password must be at least 8 characters");
  if (password.length > 200) return jsonError("Password is too long");

  const existing = await one("SELECT 1 FROM users WHERE email = $1", [email]);
  if (existing) return jsonError("An account with that email already exists. Try logging in.", 409);

  try {
    const result = await withTransaction(async (client) => {
      const countRes = await client.query<{ n: string }>("SELECT count(*)::text AS n FROM users");
      const isFirst = Number(countRes.rows[0]?.n ?? 0) === 0;
      const adminEmail = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
      const isAdmin = isFirst || (adminEmail !== "" && adminEmail === email);
      const userRes = await client.query<UserRow>(
        `INSERT INTO users (email, name, password_hash, is_admin) VALUES ($1, $2, $3, $4) RETURNING *`,
        [email, name || null, hashPassword(password), isAdmin],
      );
      return userRes.rows[0];
    });

    await createSession(result.id, { method: "password", ip: clientIp(req), userAgent: req.headers.get("user-agent") });

    // Invite acceptance takes priority over creating a personal workspace.
    const inviteToken = (body.invite ?? "").trim();
    if (inviteToken) {
      const invite = await one<{ id: string; workspace_id: string; email: string; expires_at: string; accepted_at: string | null }>(
        "SELECT * FROM workspace_invites WHERE token = $1",
        [inviteToken],
      );
      if (invite && !invite.accepted_at && new Date(invite.expires_at) > new Date() && invite.email.toLowerCase() === email) {
        await query("INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [invite.workspace_id, result.id]);
        await query("UPDATE workspace_invites SET accepted_at = now() WHERE id = $1", [invite.id]);
        await setActiveWorkspace(invite.workspace_id);
        await logAudit({
          workspaceId: invite.workspace_id,
          userId: result.id,
          actorEmail: result.email,
          action: "team.invite_accept",
          targetType: "invite",
          targetId: invite.id,
          detail: { email: invite.email },
          ip: clientIp(req),
        });
        await notifyWelcome(result);
        return NextResponse.json({ ok: true, redirect: "/dashboard" });
      }
    }

    const ws = await createWorkspaceForUser(result, name ? `${name}'s workspace` : undefined);
    const referralCode = (body.referral ?? "").trim();
    if (referralCode) {
      const referrer = await one<WorkspaceRow>("SELECT * FROM workspaces WHERE slug = $1", [referralCode]);
      if (referrer && referrer.id !== ws.id && referrer.owner_id !== result.id) {
        await query("UPDATE workspaces SET referred_by = $2, updated_at = now() WHERE id = $1", [ws.id, referrer.id]);
      }
    }
    await setActiveWorkspace(ws.id);
    await logAudit({
      workspaceId: ws.id,
      userId: result.id,
      actorEmail: result.email,
      action: "auth.signup",
      targetType: "workspace",
      targetId: ws.id,
      detail: { workspace: ws.name },
      ip: clientIp(req),
    });
    await notifyWelcome(result);
    return NextResponse.json({ ok: true, redirect: "/dashboard" });
  } catch (err) {
    console.error("signup failed", err);
    return jsonError("Could not create your account. Try again.", 500);
  }
}
