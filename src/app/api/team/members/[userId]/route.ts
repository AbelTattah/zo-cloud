import { NextResponse } from "next/server";
import { getApiContext, isOwner } from "@/lib/api-auth";
import { query } from "@/lib/db";
import { isSameOrigin, jsonError } from "@/lib/http";

export async function DELETE(req: Request, ctx: { params: Promise<{ userId: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const api = await getApiContext();
  if (!api) return jsonError("Sign in to continue", 401);
  if (!isOwner(api.role)) return jsonError("Only the workspace owner can remove members", 403);
  const { userId } = await ctx.params;
  if (userId === api.workspace.owner_id) return jsonError("The workspace owner can't be removed");
  await query("DELETE FROM workspace_members WHERE workspace_id = $1 AND user_id = $2", [api.workspace.id, userId]);
  return NextResponse.json({ ok: true });
}
