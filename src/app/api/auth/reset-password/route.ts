import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { sha256 } from "@/lib/crypto";
import { one, withTransaction } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, rateLimit, readJson } from "@/lib/http";
import { notifySecurity } from "@/lib/notify";
import type { PasswordResetRow, UserRow } from "@/lib/types";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const ip = clientIp(req);
  if (!rateLimit(`reset:${ip}`, 15, 15 * 60_000)) return jsonError("Too many attempts. Try again in a few minutes.", 429);
  const body = await readJson<{ token?: string; password?: string }>(req);
  if (!body) return jsonError("Invalid request");
  const token = String(body.token ?? "").trim();
  const password = String(body.password ?? "");
  if (password.length < 8) return jsonError("Password must be at least 8 characters");
  if (password.length > 200) return jsonError("Password is too long");
  const invalid = "This reset link is invalid or has expired. Request a new one.";
  if (!token || token.length > 200) return jsonError(invalid, 400);

  const row = await one<PasswordResetRow>(
    "SELECT * FROM password_reset_tokens WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()",
    [sha256(token)],
  );
  if (!row) return jsonError(invalid, 400);
  const user = await one<UserRow>("SELECT * FROM users WHERE id = $1", [row.user_id]);
  if (!user) return jsonError(invalid, 400);

  await withTransaction(async (client) => {
    await client.query("UPDATE users SET password_hash = $2 WHERE id = $1", [user.id, hashPassword(password)]);
    await client.query("UPDATE password_reset_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL", [user.id]);
    await client.query("DELETE FROM sessions WHERE user_id = $1", [user.id]);
  });

  await logAudit({
    userId: user.id,
    actorEmail: user.email,
    action: "auth.password_reset",
    targetType: "user",
    targetId: user.id,
    ip,
  });
  await notifySecurity(
    user,
    "Your Tattah Cloud password was reset",
    ["All devices were signed out for your security.", "You can now sign in with your new password."],
    { ip, userAgent: req.headers.get("user-agent") },
  );
  return NextResponse.json({ ok: true, redirect: "/login?reset=1" });
}
