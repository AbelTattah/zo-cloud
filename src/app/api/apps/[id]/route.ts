import { NextResponse } from "next/server";
import { canManage, getApiContext } from "@/lib/api-auth";
import { logAudit } from "@/lib/audit";
import { query } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError } from "@/lib/http";
import { enqueue } from "@/lib/queue";
import { getAppForWorkspace } from "@/lib/workspaces";

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const api = await getApiContext();
  if (!api) return jsonError("Sign in to continue", 401);
  if (!canManage(api.role)) return jsonError("Only owners and admins can delete apps", 403);
  const { id } = await ctx.params;
  const app = await getAppForWorkspace(id, api.workspace.id);
  if (!app) return jsonError("App not found", 404);
  await query("UPDATE apps SET status = 'deleting', updated_at = now() WHERE id = $1", [app.id]);
  await enqueue("delete_app", { appId: app.id });
  await logAudit({
    workspaceId: api.workspace.id,
    userId: api.user.id,
    actorEmail: api.user.email,
    action: "app.delete",
    targetType: "app",
    targetId: app.id,
    detail: { name: app.name, subdomain: app.subdomain },
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true, redirect: "/dashboard" });
}
