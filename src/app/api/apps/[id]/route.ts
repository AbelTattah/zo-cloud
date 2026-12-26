import { NextResponse } from "next/server";
import { canManage, getApiContext } from "@/lib/api-auth";
import { parseAppConfig } from "@/lib/app-presets";
import { logAudit } from "@/lib/audit";
import { installAutoDeployWebhook, newWebhookSecret } from "@/lib/autodeploy";
import { coolifyBuildPlan, coolifyDirectory, coolifyFilePath, effectiveInstallCommand, isNodeFramework, setEnv, updateApplication } from "@/lib/coolify";
import { decryptSecret } from "@/lib/crypto";
import { query } from "@/lib/db";
import { githubRepoFullName } from "@/lib/github";
import { clientIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { enqueue } from "@/lib/queue";
import { getAppForWorkspace } from "@/lib/workspaces";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const api = await getApiContext();
  if (!api) return jsonError("Sign in to continue", 401);
  if (!canManage(api.role)) return jsonError("Only owners and admins can edit deployment settings", 403);
  const { id } = await ctx.params;
  const app = await getAppForWorkspace(id, api.workspace.id);
  if (!app) return jsonError("App not found", 404);

  const body = await readJson<{
    framework?: string;
    buildPack?: string;
    port?: number | string;
    rootDirectory?: string;
    publishDirectory?: string;
    isSpa?: boolean;
    dockerfileLocation?: string;
    installCommand?: string;
    buildCommand?: string;
    startCommand?: string;
    healthCheckPath?: string;
    autoDeploy?: boolean;
  }>(req);
  if (!body) return jsonError("Invalid request");
  if (body.autoDeploy !== undefined && typeof body.autoDeploy !== "boolean") return jsonError("autoDeploy must be true or false");
  const autoDeploy = body.autoDeploy !== undefined ? body.autoDeploy : Boolean(app.auto_deploy);
  const autoDeployChanged = autoDeploy !== Boolean(app.auto_deploy);

  const parsed = parseAppConfig({
    framework: body.framework ?? app.framework ?? "other",
    buildPack: body.buildPack ?? app.build_pack,
    port: body.port ?? app.port,
    rootDirectory: body.rootDirectory !== undefined ? body.rootDirectory : app.root_directory ?? "",
    publishDirectory: body.publishDirectory !== undefined ? body.publishDirectory : app.publish_directory ?? "",
    isSpa: body.isSpa !== undefined ? body.isSpa : app.is_spa,
    dockerfileLocation: body.dockerfileLocation !== undefined ? body.dockerfileLocation : app.dockerfile_location ?? "",
    installCommand: body.installCommand !== undefined ? body.installCommand : app.install_command ?? "",
    buildCommand: body.buildCommand !== undefined ? body.buildCommand : app.build_command ?? "",
    startCommand: body.startCommand !== undefined ? body.startCommand : app.start_command ?? "",
    healthCheckPath: body.healthCheckPath !== undefined ? body.healthCheckPath : app.health_check_path ?? "",
  });
  if (!parsed.ok) return jsonError(parsed.error);
  const cfg = parsed.value;

  const isStatic = cfg.buildPack === "static";
  const isDocker = cfg.buildPack === "dockerfile";
  const same = (a: string | null, b: string | null) => (a ?? "") === (b ?? "");
  const settingsChanged =
    cfg.framework !== (app.framework ?? "other") ||
    cfg.buildPack !== app.build_pack ||
    cfg.port !== app.port ||
    !same(cfg.rootDirectory, app.root_directory) ||
    !same(cfg.publishDirectory, app.publish_directory) ||
    cfg.isSpa !== app.is_spa ||
    !same(cfg.dockerfileLocation, app.dockerfile_location) ||
    !same(cfg.installCommand, app.install_command) ||
    !same(cfg.buildCommand, app.build_command) ||
    !same(cfg.startCommand, app.start_command) ||
    !same(cfg.healthCheckPath, app.health_check_path);
  const plan = coolifyBuildPlan({
    buildPack: cfg.buildPack,
    framework: cfg.framework,
    publishDirectory: cfg.publishDirectory,
    isSpa: cfg.isSpa,
  });
  const installCommand = effectiveInstallCommand({
    buildPack: cfg.buildPack,
    framework: cfg.framework,
    installCommand: cfg.installCommand,
  });

  if (app.coolify_app_uuid) {
    try {
      const patch: Record<string, unknown> = {
        build_pack: plan.buildPack,
        is_static: plan.isStatic,
        is_spa: plan.isSpa,
        ports_exposes: String(cfg.port),
        base_directory: coolifyDirectory(cfg.rootDirectory),
        publish_directory: plan.publishDirectory,
        dockerfile_location: isDocker ? coolifyFilePath(cfg.dockerfileLocation) : null,
        install_command: installCommand,
        build_command: cfg.buildCommand,
        start_command: cfg.startCommand,
        health_check_enabled: isStatic ? true : Boolean(cfg.healthCheckPath),
        health_check_host: "127.0.0.1",
        is_auto_deploy_enabled: autoDeploy,
      };
      if (isStatic) patch.health_check_path = "/";
      else if (cfg.healthCheckPath) patch.health_check_path = cfg.healthCheckPath;
      await updateApplication(app.coolify_app_uuid, patch);
      if (cfg.buildPack === "nixpacks" && isNodeFramework(cfg.framework)) {
        const nodeVersion = await query("SELECT 1 FROM app_envs WHERE app_id = $1 AND key = 'NIXPACKS_NODE_VERSION'", [app.id]);
        if (nodeVersion.length === 0) await setEnv(app.coolify_app_uuid, "NIXPACKS_NODE_VERSION", "22", true).catch(() => undefined);
      }
    } catch (err) {
      return jsonError(`The hosting provider rejected these settings: ${err instanceof Error ? err.message : "unknown error"}`, 502);
    }
  }

  let webhookSecret = app.webhook_secret;
  let githubWebhookId: number | null = app.github_webhook_id ? Number(app.github_webhook_id) : null;
  let webhookNote = "";
  if (autoDeploy) {
    if (!webhookSecret) webhookSecret = newWebhookSecret();
    if (autoDeployChanged || !githubWebhookId) {
      const hook = await installAutoDeployWebhook({
        repoUrl: app.repo_url,
        token: decryptSecret(api.user.github_token),
        secret: webhookSecret,
      });
      githubWebhookId = hook.installed ? hook.id : null;
      webhookNote = hook.installed
        ? `Webhook installed on ${githubRepoFullName(app.repo_url)} — pushes to ${app.branch} deploy automatically.`
        : hook.error || "Add the GitHub webhook shown below so pushes deploy automatically.";
    }
  }

  await query(
    `UPDATE apps
        SET framework = $2, build_pack = $3, port = $4, root_directory = $5, publish_directory = $6, is_spa = $7,
            dockerfile_location = $8, install_command = $9, build_command = $10, start_command = $11,
            health_check_path = $12, auto_deploy = $13, webhook_secret = $14, github_webhook_id = $15,
            last_error = NULL, updated_at = now()
      WHERE id = $1`,
    [
      app.id,
      cfg.framework,
      cfg.buildPack,
      cfg.port,
      cfg.rootDirectory,
      cfg.publishDirectory,
      cfg.isSpa,
      cfg.dockerfileLocation,
      cfg.installCommand,
      cfg.buildCommand,
      cfg.startCommand,
      cfg.healthCheckPath,
      autoDeploy,
      webhookSecret,
      githubWebhookId,
    ],
  );

  let note = "Deployment settings saved.";
  const autoNote = autoDeploy
    ? `Auto-deploy enabled for ${app.branch}. ${webhookNote}`.trim()
    : "Auto-deploy disabled. Use Redeploy to deploy new commits.";
  if (app.coolify_app_uuid && settingsChanged) {
    await query("UPDATE apps SET status = 'deploying', updated_at = now() WHERE id = $1", [app.id]);
    await enqueue("deploy_app", { appId: app.id });
    note = "Deployment settings saved. The app is redeploying with the new configuration.";
    if (autoDeployChanged) note += ` ${autoNote}`;
  } else if (autoDeployChanged) {
    note = autoNote;
  } else if (!settingsChanged) {
    note = "No changes to save.";
  }

  await logAudit({
    workspaceId: api.workspace.id,
    userId: api.user.id,
    actorEmail: api.user.email,
    action: "app.config_update",
    targetType: "app",
    targetId: app.id,
    detail: {
      name: app.name,
      framework: cfg.framework,
      buildPack: cfg.buildPack,
      port: cfg.port,
      rootDirectory: cfg.rootDirectory,
      publishDirectory: cfg.publishDirectory,
      isSpa: cfg.isSpa,
      dockerfileLocation: cfg.dockerfileLocation,
      healthCheckPath: cfg.healthCheckPath,
      autoDeploy,
    },
    ip: clientIp(req),
  });

  return NextResponse.json({ ok: true, note });
}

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
