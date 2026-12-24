import { NextResponse } from "next/server";
import { getApiContext, isOwner } from "@/lib/api-auth";
import { logAudit } from "@/lib/audit";
import { one, query } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError } from "@/lib/http";

export async function DELETE(req: Request, ctx: { params: Promise<{ userId: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const api = await getApiContext();
  if (!api) return jsonError("Sign in to continue", 401);
  if (!isOwner(api.role)) return jsonError("Only the workspace owner can remove members", 403);
  const { userId } = await ctx.params;
  if (userId === api.workspace.owner_id) return jsonError("The workspace owner can't be removed");
  const removed = await one<{ email: string }>("SELECT email FROM users WHERE id = $1", [userId]);
  await query("DELETE FROM workspace_members WHERE workspace_id = $1 AND user_id = $2", [api.workspace.id, userId]);
  await logAudit({
    workspaceId: api.workspace.id,
    userId: api.user.id,
    actorEmail: api.user.email,
    action: "team.member_remove",
    targetType: "user",
    targetId: userId,
    detail: { email: removed?.email ?? null },
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true });
}
