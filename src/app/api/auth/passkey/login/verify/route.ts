import { NextResponse } from "next/server";
import type { AuthenticationResponseJSON } from "@simplewebauthn/server";
import { createSession } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { one } from "@/lib/db";
import { describeDevice } from "@/lib/device";
import { clientIp, isSameOrigin, jsonError, rateLimit, readJson } from "@/lib/http";
import { notifyLogin } from "@/lib/notify";
import { takeChallenge, verifyAuthentication } from "@/lib/passkeys";
import type { UserRow } from "@/lib/types";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const ip = clientIp(req);
  const ua = req.headers.get("user-agent");
  if (!rateLimit(`passkey-login:${ip}`, 40, 10 * 60_000)) return jsonError("Too many attempts. Try again in a few minutes.", 429);
  const body = await readJson<{ response?: AuthenticationResponseJSON }>(req);
  const state = await takeChallenge();
  if (!body?.response || !state || state.kind !== "login") {
    return jsonError("Passkey sign-in expired. Try again.", 400);
  }
  try {
    const passkey = await verifyAuthentication(state, body.response);
    if (!passkey) {
      await logAudit({
        actorEmail: state.email ?? null,
        action: "auth.login_failed",
        targetType: "user",
        detail: { method: "passkey", device: describeDevice(ua), reason: "verification_failed" },
        ip,
      });
      return jsonError("That passkey couldn't be verified. Try again or use your password.", 401);
    }
    const user = await one<UserRow>("SELECT * FROM users WHERE id = $1", [passkey.user_id]);
    if (!user) return jsonError("That passkey couldn't be verified. Try again or use your password.", 401);
    if (state.email && user.email.toLowerCase() !== state.email.toLowerCase()) {
      await logAudit({
        userId: user.id,
        actorEmail: user.email,
        action: "auth.login_failed",
        targetType: "user",
        targetId: user.id,
        detail: { method: "passkey", reason: "email_mismatch" },
        ip,
      });
      return jsonError("That passkey belongs to a different account than the email you entered. Clear the email field or use the matching account.", 400);
    }
    await createSession(user.id, { method: "passkey", ip, userAgent: ua });
    await logAudit({
      userId: user.id,
      actorEmail: user.email,
      action: "auth.login",
      targetType: "user",
      targetId: user.id,
      detail: { method: "passkey", passkey: passkey.name, device: describeDevice(ua) },
      ip,
    });
    await notifyLogin(user, { method: "passkey", ip, userAgent: ua });
    return NextResponse.json({ ok: true, redirect: "/dashboard" });
  } catch (err) {
    console.warn("passkey login verify failed", err instanceof Error ? err.message : err);
    await logAudit({
      actorEmail: state.email ?? null,
      action: "auth.login_failed",
      targetType: "user",
      detail: { method: "passkey", device: describeDevice(ua), reason: "verification_error" },
      ip,
    });
    return jsonError("Passkey sign-in failed. Try again or use your password.", 401);
  }
}
