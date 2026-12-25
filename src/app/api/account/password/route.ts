import { NextResponse } from "next/server";
import { currentSession, getCurrentUser, hashPassword, verifyPassword } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { query } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, rateLimit, readJson } from "@/lib/http";
import { notifySecurity } from "@/lib/notify";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  const ip = clientIp(req);
  if (!rateLimit(`password-change:${user.id}`, 15, 15 * 60_000)) return jsonError("Too many attempts. Try again in a few minutes.", 429);
  const body = await readJson<{ currentPassword?: string; newPassword?: string }>(req);
  if (!body) return jsonError("Invalid request");
  const newPassword = String(body.newPassword ?? "");
  const currentPassword = String(body.currentPassword ?? "");
  if (newPassword.length < 8) return jsonError("New password must be at least 8 characters");
  if (newPassword.length > 200) return jsonError("New password is too long");
  const hadPassword = Boolean(user.password_hash);
  if (user.password_hash && !verifyPassword(currentPassword, user.password_hash)) {
    return jsonError("Current password is incorrect.", 400);
  }
  if (user.password_hash && currentPassword === newPassword) {
    return jsonError("Choose a password you haven't used here before.", 400);
  }

  await query("UPDATE users SET password_hash = $2 WHERE id = $1", [user.id, hashPassword(newPassword)]);
  const cur = await currentSession();
  if (cur) {
    await query("DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2", [user.id, cur.tokenHash]);
  } else {
    await query("DELETE FROM sessions WHERE user_id = $1", [user.id]);
  }
  await logAudit({
    userId: user.id,
    actorEmail: user.email,
    action: hadPassword ? "auth.password_change" : "auth.password_set",
    targetType: "user",
    targetId: user.id,
    ip,
  });
  await notifySecurity(
    user,
    hadPassword ? "Your Tattah Cloud password was changed" : "A password was added to your Tattah Cloud account",
    ["All other devices were signed out for your security."],
    { ip, userAgent: req.headers.get("user-agent") },
  );
  return NextResponse.json({ ok: true });
}
