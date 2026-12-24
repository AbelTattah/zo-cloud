import { NextResponse } from "next/server";
import { canManage, getApiContext } from "@/lib/api-auth";
import { logAudit } from "@/lib/audit";
import { stopApplication, startApplication } from "@/lib/coolify";
import { query } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { getAppForWorkspace, isUsableWorkspace, subscriptionBlocker } from "@/lib/workspaces";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const api = await getApiContext();
  if (!api) return jsonError("Sign in to continue", 401);
  if (!canManage(api.role)) return jsonError("Only owners and admins can manage apps", 403);
  const { id } = await ctx.params;
  const app = await getAppForWorkspace(id, api.workspace.id);
  if (!app) return jsonError("App not found", 404);
  if (!app.coolify_app_uuid) return jsonError("App is not provisioned yet", 409);
  const body = await readJson<{ action?: string }>(req);
  const action = body?.action;
  if (action === "stop") {
    await stopApplication(app.coolify_app_uuid);
    await query("UPDATE apps SET status = 'stopped', updated_at = now() WHERE id = $1", [app.id]);
  } else if (action === "start") {
    if (!isUsableWorkspace(api.workspace)) return jsonError(subscriptionBlocker(api.workspace) ?? "Workspace is not active", 402);
    await startApplication(app.coolify_app_uuid);
    await query("UPDATE apps SET status = 'running', updated_at = now() WHERE id = $1", [app.id]);
  } else {
    return jsonError("Unknown action");
  }
  await logAudit({
    workspaceId: api.workspace.id,
    userId: api.user.id,
    actorEmail: api.user.email,
    action: `app.${action}`,
    targetType: "app",
    targetId: app.id,
    detail: { name: app.name },
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true });
}
