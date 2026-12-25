import { NextResponse } from "next/server";
import { currentSession, getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { query } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError } from "@/lib/http";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  const cur = await currentSession();
  const rows = cur
    ? await query<{ token_hash: string }>("DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2 RETURNING token_hash", [user.id, cur.tokenHash])
    : await query<{ token_hash: string }>("DELETE FROM sessions WHERE user_id = $1 RETURNING token_hash", [user.id]);
  await logAudit({
    userId: user.id,
    actorEmail: user.email,
    action: "auth.session_revoke_others",
    targetType: "user",
    targetId: user.id,
    detail: { revoked: rows.length },
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true, revoked: rows.length });
}
