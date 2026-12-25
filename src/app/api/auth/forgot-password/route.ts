import { NextResponse } from "next/server";
import { isValidEmail, normalizeEmail } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { sha256, randomToken } from "@/lib/crypto";
import { one, withTransaction } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, rateLimit, readJson } from "@/lib/http";
import { queueEmail } from "@/lib/notify";
import { appUrl } from "@/lib/settings";
import type { UserRow } from "@/lib/types";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const ip = clientIp(req);
  if (!rateLimit(`forgot:${ip}`, 10, 15 * 60_000)) return jsonError("Too many requests. Try again in a few minutes.", 429);
  const body = await readJson<{ email?: string }>(req);
  if (!body) return jsonError("Invalid request");
  const email = normalizeEmail(body.email ?? "");
  if (!isValidEmail(email)) return jsonError("Enter a valid email address");
  if (!rateLimit(`forgot:email:${sha256(email).slice(0, 32)}`, 3, 15 * 60_000)) return jsonError("Too many requests. Try again in a few minutes.", 429);

  const user = await one<UserRow>("SELECT * FROM users WHERE email = $1", [email]);
  if (user) {
    const token = randomToken(32);
    await withTransaction(async (client) => {
      await client.query("UPDATE password_reset_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL", [user.id]);
      await client.query("INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '1 hour')", [user.id, sha256(token)]);
    });
    const base = await appUrl();
    const link = `${base}/reset-password?token=${token}`;
    const text = [
      `Hi ${user.name || user.email.split("@")[0] || "there"},`,
      "",
      "We received a request to reset your Tattah Cloud password.",
      "",
      "Open this link to choose a new password (it expires in 1 hour and works once):",
      link,
      "",
      "If you didn't ask for this, you can ignore this email — your password stays the same.",
      `Requested from IP: ${ip !== "unknown" ? ip : "unknown"}`,
      "",
      "— Tattah Cloud by Tattah Technologies",
    ].join("\n");
    await queueEmail(user.email, "Reset your Tattah Cloud password", text);
    await logAudit({
      userId: user.id,
      actorEmail: user.email,
      action: "auth.password_reset_requested",
      targetType: "user",
      targetId: user.id,
      ip,
    });
  }

  // Same response whether or not the account exists so this can't be used to discover emails.
  return NextResponse.json({ ok: true });
}
