import { NextResponse } from "next/server";
import { canManage, getApiContext } from "@/lib/api-auth";
import { query } from "@/lib/db";
import { isSameOrigin, jsonError } from "@/lib/http";

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const api = await getApiContext();
  if (!api) return jsonError("Sign in to continue", 401);
  if (!canManage(api.role)) return jsonError("Only owners and admins can revoke invites", 403);
  const { id } = await ctx.params;
  await query("DELETE FROM workspace_invites WHERE id = $1 AND workspace_id = $2", [id, api.workspace.id]);
  return NextResponse.json({ ok: true });
}
