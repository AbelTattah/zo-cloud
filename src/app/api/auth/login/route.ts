import { NextResponse } from "next/server";
import { createSession, normalizeEmail, verifyPassword } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { one } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, rateLimit, readJson } from "@/lib/http";
import type { UserRow } from "@/lib/types";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  if (!rateLimit(`login:${clientIp(req)}`, 20, 10 * 60_000)) return jsonError("Too many attempts. Try again in a few minutes.", 429);
  const body = await readJson<{ email?: string; password?: string }>(req);
  if (!body) return jsonError("Invalid request");
  const email = normalizeEmail(body.email ?? "");
  const password = body.password ?? "";
  const user = await one<UserRow>("SELECT * FROM users WHERE email = $1", [email]);
  if (!user || !verifyPassword(password, user.password_hash)) {
    await logAudit({
      userId: user?.id ?? null,
      actorEmail: email || null,
      action: "auth.login_failed",
      targetType: "user",
      targetId: user?.id ?? null,
      ip: clientIp(req),
    });
    return jsonError("Wrong email or password", 401);
  }
  await createSession(user.id);
  await logAudit({
    userId: user.id,
    actorEmail: user.email,
    action: "auth.login",
    targetType: "user",
    targetId: user.id,
    detail: { method: "password" },
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true, redirect: "/dashboard" });
}
