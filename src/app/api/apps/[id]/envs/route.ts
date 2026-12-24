import { NextResponse } from "next/server";
import { canManage, getApiContext } from "@/lib/api-auth";
import { logAudit } from "@/lib/audit";
import { deleteEnvByKey, setEnv } from "@/lib/coolify";
import { one, query } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { enqueue } from "@/lib/queue";
import { getAppForWorkspace } from "@/lib/workspaces";

async function redeploy(appId: string, coolifyAppUuid: string | null) {
  if (!coolifyAppUuid) return;
  await query("UPDATE apps SET status = 'deploying', updated_at = now() WHERE id = $1", [appId]);
  await enqueue("deploy_app", { appId });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const api = await getApiContext();
  if (!api) return jsonError("Sign in to continue", 401);
  if (!canManage(api.role)) return jsonError("Only owners and admins can edit env vars", 403);
  const { id } = await ctx.params;
  const app = await getAppForWorkspace(id, api.workspace.id);
  if (!app) return jsonError("App not found", 404);
  const body = await readJson<{ key?: string; value?: string; isBuild?: boolean; isBuildTime?: boolean }>(req);
  if (!body) return jsonError("Invalid request");
  const key = (body.key ?? "").trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) return jsonError("Env var name must start with a letter and use letters, numbers and underscores");
  if (key.length > 100) return jsonError("Env var name is too long");
  const value = String(body.value ?? "").slice(0, 10_000);
  const isBuild = Boolean(body.isBuild ?? body.isBuildTime);
  try {
    if (app.coolify_app_uuid) await setEnv(app.coolify_app_uuid, key, value, isBuild);
  } catch (err) {
    return jsonError(`Coolify rejected the variable: ${err instanceof Error ? err.message : "unknown error"}`, 502);
  }
  await query(
    "INSERT INTO app_envs (app_id, key, value, is_build) VALUES ($1, $2, $3, $4) ON CONFLICT (app_id, key) DO UPDATE SET value = EXCLUDED.value, is_build = EXCLUDED.is_build",
    [app.id, key, value, isBuild],
  );
  await redeploy(app.id, app.coolify_app_uuid);
  await logAudit({
    workspaceId: api.workspace.id,
    userId: api.user.id,
    actorEmail: api.user.email,
    action: "env.set",
    targetType: "app",
    targetId: app.id,
    detail: { app: app.name, key, isBuild },
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true, note: "Saved. The app is redeploying to apply the change." });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const api = await getApiContext();
  if (!api) return jsonError("Sign in to continue", 401);
  if (!canManage(api.role)) return jsonError("Only owners and admins can edit env vars", 403);
  const { id } = await ctx.params;
  const app = await getAppForWorkspace(id, api.workspace.id);
  if (!app) return jsonError("App not found", 404);
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!key) return jsonError("Missing key");
  const existing = await one("SELECT 1 FROM app_envs WHERE app_id = $1 AND key = $2", [app.id, key]);
  if (!existing) return jsonError("Env var not found", 404);
  try {
    if (app.coolify_app_uuid) await deleteEnvByKey(app.coolify_app_uuid, key);
  } catch (err) {
    return jsonError(`Coolify rejected the change: ${err instanceof Error ? err.message : "unknown error"}`, 502);
  }
  await query("DELETE FROM app_envs WHERE app_id = $1 AND key = $2", [app.id, key]);
  await redeploy(app.id, app.coolify_app_uuid);
  await logAudit({
    workspaceId: api.workspace.id,
    userId: api.user.id,
    actorEmail: api.user.email,
    action: "env.delete",
    targetType: "app",
    targetId: app.id,
    detail: { app: app.name, key },
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true, note: "Removed. The app is redeploying to apply the change." });
}
