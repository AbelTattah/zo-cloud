import { NextResponse } from "next/server";
import { canManage, getApiContext } from "@/lib/api-auth";
import { parseAppConfig } from "@/lib/app-presets";
import { logAudit } from "@/lib/audit";
import { installAutoDeployWebhook, newWebhookSecret } from "@/lib/autodeploy";
import { createPrivateKey, deletePrivateKey } from "@/lib/coolify";
import { decryptSecret } from "@/lib/crypto";
import { query, withTransaction } from "@/lib/db";
import {
  addGithubDeployKey,
  fetchGithubRepo,
  GithubApiError,
  githubRepoFullName,
  removeGithubDeployKey,
  type GithubRepoDetails,
} from "@/lib/github";
import { clientIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { enqueue } from "@/lib/queue";
import { generateDeployKey } from "@/lib/ssh";
import type { AppRow } from "@/lib/types";
import { countApps, isUsableWorkspace, randomSuffix, subscriptionBlocker, getWorkspaceRole } from "@/lib/workspaces";

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 24) || "app"
  );
}

async function uniqueSubdomain(name: string): Promise<string> {
  const base = slugify(name);
  for (let i = 0; i < 15; i++) {
    const candidate = `${base}-${randomSuffix(4)}`;
    const a = await query("SELECT 1 FROM apps WHERE subdomain = $1", [candidate]);
    const d = await query("SELECT 1 FROM databases WHERE subdomain = $1", [candidate]);
    if (a.length === 0 && d.length === 0) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const ctx = await getApiContext();
  if (!ctx) return jsonError("Sign in to continue", 401);
  const { workspace, role } = ctx;
  if (!canManage(role)) return jsonError("Only workspace owners and admins can create apps", 403);
  if (!isUsableWorkspace(workspace)) return jsonError(subscriptionBlocker(workspace) ?? "Workspace is not active", 402);

  const body = await readJson<{
    name?: string;
    repoFullName?: string;
    repoUrl?: string;
    branch?: string;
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
    envs?: Array<{ key?: string; value?: string; isBuild?: boolean }>;
  }>(req);
  if (!body) return jsonError("Invalid request");
  if (body.autoDeploy !== undefined && typeof body.autoDeploy !== "boolean") return jsonError("autoDeploy must be true or false");
  const autoDeploy = body.autoDeploy === true;

  const name = (body.name ?? "").trim().slice(0, 60);
  if (name.length < 1) return jsonError("Give your app a name");

  const parsedConfig = parseAppConfig(body);
  if (!parsedConfig.ok) return jsonError(parsedConfig.error);
  const config = parsedConfig.value;

  let repoUrl = (body.repoUrl ?? "").trim();
  const repoFullName = (body.repoFullName ?? "").trim();
  if (!repoUrl && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repoFullName)) {
    repoUrl = `https://github.com/${repoFullName}`;
  }
  if (!repoUrl) return jsonError("Pick a GitHub repository");
  try {
    const parsed = new URL(repoUrl);
    if (parsed.protocol !== "https:") return jsonError("Repository URL must start with https://");
    if (parsed.username || parsed.password) return jsonError("Repository URL must not contain credentials");
    if (!/^github\.com$|^gitlab\.com$|^bitbucket\.org$/i.test(parsed.hostname) && !parsed.hostname.includes(".")) {
      return jsonError("Unsupported repository host");
    }
    repoUrl = parsed.toString().replace(/\/$/, "");
  } catch {
    return jsonError("That repository URL doesn't look right");
  }

  const branch = (body.branch ?? "main").trim() || "main";
  if (!/^[A-Za-z0-9._/-]{1,100}$/.test(branch)) return jsonError("Invalid branch name");

  const githubFullName = githubRepoFullName(repoUrl);
  let repoIsPrivate = false;
  let githubToken: string | null = null;
  if (githubFullName) {
    githubToken = decryptSecret(ctx.user.github_token);
    let details: GithubRepoDetails | null | undefined;
    try {
      details = await fetchGithubRepo(githubToken, githubFullName);
    } catch (err) {
      if (githubToken && err instanceof GithubApiError && err.status === 401) {
        return jsonError("Your GitHub connection expired. Reconnect GitHub in Settings and try again.");
      }
      details = undefined;
    }
    if (details === null) {
      return jsonError(
        githubToken
          ? "We couldn't find that GitHub repository, or your GitHub account doesn't have access to it."
          : "That GitHub repository is private or doesn't exist. Connect your GitHub account in Settings to deploy private repositories.",
      );
    }
    if (details?.private) {
      if (!githubToken) return jsonError("Connect your GitHub account in Settings to deploy private repositories.");
      if (!details.permissions?.admin) {
        return jsonError(`You need admin access to ${details.full_name} so Tattah Cloud can add a read-only deploy key.`, 403);
      }
      repoIsPrivate = true;
    }
  }

  const envs: Array<{ key: string; value: string; isBuild: boolean }> = [];
  for (const raw of body.envs ?? []) {
    const key = (raw.key ?? "").trim();
    if (!key) continue;
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) return jsonError(`Invalid env var name: ${key}`);
    const value = String(raw.value ?? "").slice(0, 10_000);
    envs.push({ key, value, isBuild: Boolean(raw.isBuild) });
  }

  const plan = (await import("@/lib/workspaces")).planFor(workspace);
  const existing = await countApps(workspace.id);
  if (existing >= plan.apps) {
    return jsonError(`Your ${plan.name} plan includes ${plan.apps} app${plan.apps === 1 ? "" : "s"}. Upgrade to add more.`, 402);
  }

  const subdomain = await uniqueSubdomain(name);

  let coolifyKeyUuid: string | null = null;
  let deployKeyId: number | null = null;
  if (repoIsPrivate && githubFullName && githubToken) {
    const { privateKey, publicKey } = generateDeployKey(`tattah-cloud-${subdomain}`);
    try {
      coolifyKeyUuid = await createPrivateKey({ name: `tattah-${subdomain}`, privateKey, description: `Deploy key for ${githubFullName}` });
    } catch (err) {
      console.error("create deploy key failed", err);
      return jsonError("Could not prepare the deploy key with the hosting provider. Try again in a moment.", 502);
    }
    try {
      const key = await addGithubDeployKey(githubToken, githubFullName, `tattah-cloud-${subdomain}`, publicKey);
      deployKeyId = key.id;
    } catch (err) {
      await deletePrivateKey(coolifyKeyUuid).catch(() => undefined);
      if (err instanceof GithubApiError) {
        if (err.status === 403 || err.status === 404) {
          return jsonError(`GitHub refused to add a deploy key to ${githubFullName}. Make sure your GitHub account has admin access to the repository.`, 403);
        }
        return jsonError(`GitHub could not add a deploy key to ${githubFullName}${err.message ? `: ${err.message}` : ""}.`, 502);
      }
      return jsonError("Could not reach GitHub to add a deploy key. Try again.", 502);
    }
  }

  try {
    const webhookSecret = autoDeploy ? newWebhookSecret() : null;
    const app = await withTransaction(async (client) => {
      const res = await client.query<AppRow>(
        `INSERT INTO apps (workspace_id, name, subdomain, repo_url, branch, build_pack, port, root_directory, install_command, build_command, start_command, repo_private, coolify_private_key_uuid, github_deploy_key_id, github_deploy_key_user_id, framework, publish_directory, is_spa, dockerfile_location, health_check_path, auto_deploy, webhook_secret)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22) RETURNING *`,
        [
          workspace.id,
          name,
          subdomain,
          repoUrl,
          branch,
          config.buildPack,
          config.port,
          config.rootDirectory,
          config.installCommand,
          config.buildCommand,
          config.startCommand,
          repoIsPrivate,
          coolifyKeyUuid,
          deployKeyId,
          repoIsPrivate ? ctx.user.id : null,
          config.framework,
          config.publishDirectory,
          config.isSpa,
          config.dockerfileLocation,
          config.healthCheckPath,
          autoDeploy,
          webhookSecret,
        ],
      );
      const created = res.rows[0];
      for (const env of envs) {
        await client.query("INSERT INTO app_envs (app_id, key, value, is_build) VALUES ($1, $2, $3, $4) ON CONFLICT (app_id, key) DO UPDATE SET value = EXCLUDED.value, is_build = EXCLUDED.is_build", [
          created.id,
          env.key,
          env.value,
          env.isBuild,
        ]);
      }
      return created;
    });
    if (autoDeploy && webhookSecret) {
      const hook = await installAutoDeployWebhook({ repoUrl, token: githubToken, secret: webhookSecret });
      if (hook.installed && hook.id) {
        await query("UPDATE apps SET github_webhook_id = $2, updated_at = now() WHERE id = $1", [app.id, hook.id]);
      }
    }
    await enqueue("provision_app", { appId: app.id });
    await logAudit({
      workspaceId: workspace.id,
      userId: ctx.user.id,
      actorEmail: ctx.user.email,
      action: "app.create",
      targetType: "app",
      targetId: app.id,
      detail: { name, repoUrl, branch, framework: config.framework, buildPack: config.buildPack, port: config.port, envCount: envs.length, private: repoIsPrivate, autoDeploy },
      ip: clientIp(req),
    });
    return NextResponse.json({ ok: true, appId: app.id, redirect: `/dashboard/apps/${app.id}` });
  } catch (err) {
    if (deployKeyId && githubFullName && githubToken) {
      await removeGithubDeployKey(githubToken, githubFullName, deployKeyId).catch(() => undefined);
    }
    if (coolifyKeyUuid) await deletePrivateKey(coolifyKeyUuid).catch(() => undefined);
    console.error("create app failed", err);
    return jsonError("Could not create the app. Try again.", 500);
  }
}
