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

type EnvInput = { key?: string; value?: string; isBuild?: boolean; isBuildTime?: boolean };
type EnvEntry = { key: string; value: string; isBuild: boolean };

function parseEnvEntry(raw: EnvInput): EnvEntry | { error: string } {
  const key = String(raw.key ?? "").trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
    return { error: key ? `Variable name "${key}" must start with a letter or underscore and use only letters, numbers and underscores` : "Env var name is required" };
  }
  if (key.length > 100) return { error: `Variable name "${key.slice(0, 30)}…" is too long` };
  const value = String(raw.value ?? "").slice(0, 10_000);
  const isBuild = Boolean(raw.isBuild ?? raw.isBuildTime);
  return { key, value, isBuild };
}

async function upsertEnv(appId: string, entry: EnvEntry) {
  await query(
    "INSERT INTO app_envs (app_id, key, value, is_build) VALUES ($1, $2, $3, $4) ON CONFLICT (app_id, key) DO UPDATE SET value = EXCLUDED.value, is_build = EXCLUDED.is_build",
    [appId, entry.key, entry.value, entry.isBuild],
  );
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const api = await getApiContext();
  if (!api) return jsonError("Sign in to continue", 401);
  if (!canManage(api.role)) return jsonError("Only owners and admins can edit env vars", 403);
  const { id } = await ctx.params;
  const app = await getAppForWorkspace(id, api.workspace.id);
  if (!app) return jsonError("App not found", 404);
  const body = await readJson<{
    key?: string;
    value?: string;
    isBuild?: boolean;
    isBuildTime?: boolean;
    originalKey?: string;
    envs?: EnvInput[];
  }>(req);
  if (!body) return jsonError("Invalid request");

  if (Array.isArray(body.envs)) {
    if (!body.envs.length) return jsonError("Add at least one variable");
    if (body.envs.length > 100) return jsonError("Too many variables at once (limit 100)");
    const merged = new Map<string, EnvEntry>();
    for (const raw of body.envs) {
      if (!raw || typeof raw !== "object") return jsonError("Invalid variable entry");
      const parsed = parseEnvEntry(raw);
      if ("error" in parsed) return jsonError(parsed.error);
      merged.set(parsed.key, parsed);
    }
    const entries = Array.from(merged.values());
    if (app.coolify_app_uuid) {
      for (const item of entries) {
        try {
          await setEnv(app.coolify_app_uuid, item.key, item.value, item.isBuild);
        } catch (err) {
          return jsonError(`Coolify rejected ${item.key}: ${err instanceof Error ? err.message : "unknown error"}`, 502);
        }
      }
    }
    for (const item of entries) await upsertEnv(app.id, item);
    await redeploy(app.id, app.coolify_app_uuid);
    await logAudit({
      workspaceId: api.workspace.id,
      userId: api.user.id,
      actorEmail: api.user.email,
      action: "env.set",
      targetType: "app",
      targetId: app.id,
      detail: { app: app.name, keys: entries.map((e) => e.key), buildTimeKeys: entries.filter((e) => e.isBuild).map((e) => e.key) },
      ip: clientIp(req),
    });
    return NextResponse.json({
      ok: true,
      note: `${entries.length} variable${entries.length === 1 ? "" : "s"} saved. The app is redeploying to apply the change.`,
    });
  }

  const parsed = parseEnvEntry(body);
  if ("error" in parsed) return jsonError(parsed.error);
  const { key, value, isBuild } = parsed;
  const originalKey = typeof body.originalKey === "string" ? body.originalKey.trim() : "";
  const renaming = Boolean(originalKey && originalKey !== key);

  if (renaming) {
    const existing = await one("SELECT 1 FROM app_envs WHERE app_id = $1 AND key = $2", [app.id, originalKey]);
    if (!existing) return jsonError("Original variable not found", 404);
    const conflict = await one("SELECT 1 FROM app_envs WHERE app_id = $1 AND key = $2", [app.id, key]);
    if (conflict) return jsonError(`A variable named ${key} already exists`, 409);
  }

  try {
    if (app.coolify_app_uuid) {
      await setEnv(app.coolify_app_uuid, key, value, isBuild);
      if (renaming) await deleteEnvByKey(app.coolify_app_uuid, originalKey);
    }
  } catch (err) {
    return jsonError(`Coolify rejected the variable: ${err instanceof Error ? err.message : "unknown error"}`, 502);
  }

  if (renaming) {
    await query("UPDATE app_envs SET key = $3, value = $4, is_build = $5 WHERE app_id = $1 AND key = $2", [
      app.id,
      originalKey,
      key,
      value,
      isBuild,
    ]);
  } else {
    await upsertEnv(app.id, { key, value, isBuild });
  }
  await redeploy(app.id, app.coolify_app_uuid);
  await logAudit({
    workspaceId: api.workspace.id,
    userId: api.user.id,
    actorEmail: api.user.email,
    action: "env.set",
    targetType: "app",
    targetId: app.id,
    detail: { app: app.name, key, isBuild, ...(renaming ? { renamedFrom: originalKey } : {}) },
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
