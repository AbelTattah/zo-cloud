import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { one, query, withTransaction } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { setActiveWorkspace } from "@/lib/workspaces";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  const body = await readJson<{ token?: string }>(req);
  const token = (body?.token ?? "").trim();
  const invite = await one<{ id: string; workspace_id: string; email: string; expires_at: string; accepted_at: string | null }>(
    "SELECT * FROM workspace_invites WHERE token = $1",
    [token],
  );
  if (!invite) return jsonError("This invite link is invalid.", 404);
  if (invite.accepted_at) return jsonError("This invite has already been accepted.", 409);
  if (new Date(invite.expires_at) <= new Date()) return jsonError("This invite has expired. Ask for a new one.", 410);
  if (invite.email.toLowerCase() !== user.email.toLowerCase()) {
    return jsonError(`This invite was sent to ${invite.email}. Sign in with that email to accept it.`, 403);
  }
  await withTransaction(async (client) => {
    await client.query("INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [invite.workspace_id, user.id]);
    await client.query("UPDATE workspace_invites SET accepted_at = now() WHERE id = $1", [invite.id]);
  });
  await setActiveWorkspace(invite.workspace_id);
  await logAudit({
    workspaceId: invite.workspace_id,
    userId: user.id,
    actorEmail: user.email,
    action: "team.invite_accept",
    targetType: "invite",
    targetId: invite.id,
    detail: { email: invite.email },
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true, redirect: "/dashboard" });
}
