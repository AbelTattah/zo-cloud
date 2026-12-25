import { NextResponse } from "next/server";
import { currentSession, getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { query } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError } from "@/lib/http";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  const { id } = await params;
  if (!UUID_RE.test(id)) return jsonError("Session not found", 404);
  const cur = await currentSession();
  if (cur?.id === id) return jsonError("Use Log out to end your current session.", 400);
  const rows = await query<{ id: string }>("DELETE FROM sessions WHERE id = $1 AND user_id = $2 RETURNING id::text AS id", [id, user.id]);
  if (rows.length === 0) return jsonError("Session not found", 404);
  await logAudit({
    userId: user.id,
    actorEmail: user.email,
    action: "auth.session_revoke",
    targetType: "session",
    targetId: id,
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true });
}
