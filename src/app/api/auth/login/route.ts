import { NextResponse } from "next/server";
import { createSession, hashPassword, normalizeEmail, passwordNeedsRehash, verifyPassword, verifyPasswordDummy } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { one, query } from "@/lib/db";
import { describeDevice } from "@/lib/device";
import { clientIp, isSameOrigin, jsonError, rateLimit, readJson } from "@/lib/http";
import { notifyLogin } from "@/lib/notify";
import type { UserRow } from "@/lib/types";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const ip = clientIp(req);
  const ua = req.headers.get("user-agent");
  const body = await readJson<{ email?: string; password?: string }>(req);
  if (!body) return jsonError("Invalid request");
  const email = normalizeEmail(body.email ?? "");
  const password = body.password ?? "";
  if (!rateLimit(`login:${ip}`, 20, 10 * 60_000) || !rateLimit(`login:email:${email.slice(0, 254)}`, 10, 15 * 60_000)) {
    return jsonError("Too many attempts. Try again in a few minutes.", 429);
  }
  if (password.length > 200 || email.length > 254 || !email) {
    verifyPasswordDummy("x");
    return jsonError("Wrong email or password", 401);
  }
  const user = await one<UserRow>("SELECT * FROM users WHERE email = $1", [email]);
  let passwordOk = false;
  if (user && user.password_hash) passwordOk = verifyPassword(password, user.password_hash);
  else verifyPasswordDummy(password);
  if (!user || !passwordOk) {
    await logAudit({
      userId: user?.id ?? null,
      actorEmail: email || null,
      action: "auth.login_failed",
      targetType: "user",
      targetId: user?.id ?? null,
      detail: { method: "password", device: describeDevice(ua), reason: user ? "bad_password" : "unknown_email" },
      ip,
    });
    return jsonError("Wrong email or password", 401);
  }
  if (passwordNeedsRehash(user.password_hash)) {
    await query("UPDATE users SET password_hash = $2 WHERE id = $1", [user.id, hashPassword(password)]).catch(() => undefined);
  }
  await createSession(user.id, { method: "password", ip, userAgent: ua });
  await logAudit({
    userId: user.id,
    actorEmail: user.email,
    action: "auth.login",
    targetType: "user",
    targetId: user.id,
    detail: { method: "password", device: describeDevice(ua) },
    ip,
  });
  await notifyLogin(user, { method: "password", ip, userAgent: ua });
  return NextResponse.json({ ok: true, redirect: "/dashboard" });
}
