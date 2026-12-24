import { NextResponse } from "next/server";
import { canManage, getApiContext } from "@/lib/api-auth";
import { logAudit } from "@/lib/audit";
import { query } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError } from "@/lib/http";
import { enqueue } from "@/lib/queue";
import { getAppForWorkspace, isUsableWorkspace, subscriptionBlocker } from "@/lib/workspaces";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const api = await getApiContext();
  if (!api) return jsonError("Sign in to continue", 401);
  if (!canManage(api.role)) return jsonError("Only owners and admins can deploy", 403);
  if (!isUsableWorkspace(api.workspace)) return jsonError(subscriptionBlocker(api.workspace) ?? "Workspace is not active", 402);
  const { id } = await ctx.params;
  const app = await getAppForWorkspace(id, api.workspace.id);
  if (!app) return jsonError("App not found", 404);
  if (app.status === "suspended") return jsonError("Workspace is suspended. Pay your balance to deploy again.", 402);
  if (app.coolify_app_uuid) {
    await query("UPDATE apps SET status = 'deploying', last_error = NULL, updated_at = now() WHERE id = $1", [app.id]);
    await enqueue("deploy_app", { appId: app.id });
  } else {
    await enqueue("provision_app", { appId: app.id });
  }
  await logAudit({
    workspaceId: api.workspace.id,
    userId: api.user.id,
    actorEmail: api.user.email,
    action: "app.deploy",
    targetType: "app",
    targetId: app.id,
    detail: { name: app.name },
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true });
}
