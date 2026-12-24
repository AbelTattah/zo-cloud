import { NextResponse } from "next/server";
import { canManage, getApiContext } from "@/lib/api-auth";
import { logAudit } from "@/lib/audit";
import { query, withTransaction } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { enqueue } from "@/lib/queue";
import type { AppRow } from "@/lib/types";
import { countApps, isUsableWorkspace, randomSuffix, subscriptionBlocker, getWorkspaceRole } from "@/lib/workspaces";

const BUILD_PACKS = ["nixpacks", "railpack", "static", "dockerfile"] as const;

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
    buildPack?: string;
    port?: number;
    rootDirectory?: string;
    installCommand?: string;
    buildCommand?: string;
    startCommand?: string;
    envs?: Array<{ key?: string; value?: string; isBuild?: boolean }>;
  }>(req);
  if (!body) return jsonError("Invalid request");

  const name = (body.name ?? "").trim().slice(0, 60);
  if (name.length < 1) return jsonError("Give your app a name");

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

  const buildPack = (body.buildPack ?? "nixpacks") as (typeof BUILD_PACKS)[number];
  if (!BUILD_PACKS.includes(buildPack)) return jsonError("Unsupported build pack");

  const defaultPort = buildPack === "static" ? 80 : 3000;
  const port = body.port === undefined || body.port === null ? defaultPort : Number(body.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return jsonError("Port must be a number between 1 and 65535");

  const rootDirectory = (body.rootDirectory ?? "").trim().slice(0, 200) || null;
  const installCommand = (body.installCommand ?? "").trim().slice(0, 500) || null;
  const buildCommand = (body.buildCommand ?? "").trim().slice(0, 500) || null;
  const startCommand = (body.startCommand ?? "").trim().slice(0, 500) || null;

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
  try {
    const app = await withTransaction(async (client) => {
      const res = await client.query<AppRow>(
        `INSERT INTO apps (workspace_id, name, subdomain, repo_url, branch, build_pack, port, root_directory, install_command, build_command, start_command)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
        [workspace.id, name, subdomain, repoUrl, branch, buildPack, port, rootDirectory, installCommand, buildCommand, startCommand],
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
    await enqueue("provision_app", { appId: app.id });
    await logAudit({
      workspaceId: workspace.id,
      userId: ctx.user.id,
      actorEmail: ctx.user.email,
      action: "app.create",
      targetType: "app",
      targetId: app.id,
      detail: { name, repoUrl, branch, buildPack, port, envCount: envs.length },
      ip: clientIp(req),
    });
    return NextResponse.json({ ok: true, appId: app.id, redirect: `/dashboard/apps/${app.id}` });
  } catch (err) {
    console.error("create app failed", err);
    return jsonError("Could not create the app. Try again.", 500);
  }
}
