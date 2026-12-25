import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { query } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, readJson } from "@/lib/http";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  const body = await readJson<{ loginNotifications?: unknown }>(req);
  if (!body || typeof body.loginNotifications !== "boolean") return jsonError("Invalid request");
  await query("UPDATE users SET login_notifications = $2 WHERE id = $1", [user.id, body.loginNotifications]);
  await logAudit({
    userId: user.id,
    actorEmail: user.email,
    action: "auth.notifications_update",
    targetType: "user",
    targetId: user.id,
    detail: { loginNotifications: body.loginNotifications },
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true, loginNotifications: body.loginNotifications });
}
