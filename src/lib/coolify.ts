import "server-only";
import { coolifyConfig } from "./settings";

export class CoolifyError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function cApi<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const cfg = await coolifyConfig();
  let res: Response;
  try {
    res = await fetch(`${cfg.url}${path}`, {
      method: init.method ?? "GET",
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        Accept: "application/json",
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(45_000),
      cache: "no-store",
    });
  } catch (err) {
    throw new CoolifyError(`Coolify is unreachable: ${err instanceof Error ? err.message : "network error"}`, 502);
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const d = data as { message?: string; errors?: Record<string, string[]> } | null;
    const detail = d?.errors ? ` (${Object.entries(d.errors).map(([k, v]) => `${k}: ${v.join(", ")}`).join("; ")})` : "";
    throw new CoolifyError(`${d?.message ?? `Coolify request failed`}${detail}`, res.status);
  }
  return data as T;
}

export async function coolifyHealth(): Promise<{ ok: boolean; error?: string }> {
  try {
    await cApi("/servers");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "unreachable" };
  }
}

export async function createProject(name: string, description?: string): Promise<string> {
  const res = await cApi<{ uuid: string }>("/projects", { method: "POST", body: { name, description } });
  return res.uuid;
}

export async function deleteProject(uuid: string): Promise<void> {
  await cApi(`/projects/${uuid}`, { method: "DELETE" });
}

export interface CoolifyBuildPlan {
  buildPack: string;
  isStatic: boolean;
  isSpa: boolean;
  publishDirectory: string | null;
}

const NODE_FRAMEWORKS = new Set(["nextjs", "vite", "astro", "gatsby", "node"]);

const NIXPACKS_NODE_INSTALL = "npm ci || npm install";

export function isNodeFramework(framework: string | null | undefined): boolean {
  return Boolean(framework && NODE_FRAMEWORKS.has(framework));
}

export function coolifyBuildPlan(input: {
  buildPack: string;
  framework?: string | null;
  publishDirectory?: string | null;
  isSpa?: boolean;
}): CoolifyBuildPlan {
  if (input.buildPack === "static") {
    const publish = (input.publishDirectory ?? "").trim();
    const raw = input.framework === "html" || !publish || publish === "." || publish === "./" || publish === "/";
    if (raw) {
      return { buildPack: "static", isStatic: false, isSpa: Boolean(input.isSpa), publishDirectory: null };
    }
    return {
      buildPack: "railpack",
      isStatic: true,
      isSpa: Boolean(input.isSpa),
      publishDirectory: coolifyDirectory(publish),
    };
  }
  return { buildPack: input.buildPack, isStatic: false, isSpa: false, publishDirectory: null };
}

export function effectiveInstallCommand(input: {
  buildPack: string;
  framework?: string | null;
  installCommand?: string | null;
}): string | null {
  const explicit = (input.installCommand ?? "").trim();
  if (explicit) return explicit;
  if (input.buildPack === "nixpacks" && isNodeFramework(input.framework)) return NIXPACKS_NODE_INSTALL;
  return null;
}

export interface CreateAppInput {
  projectUuid: string;
  name: string;
  repoUrl: string;
  branch: string;
  autoDeploy?: boolean;
  buildPack: string;
  framework?: string | null;
  port: number;
  domains: string[];
  limitsMemory?: string;
  limitsCpus?: string;
  baseDirectory?: string;
  publishDirectory?: string | null;
  isSpa?: boolean;
  installCommand?: string | null;
  buildCommand?: string | null;
  startCommand?: string | null;
  dockerfileLocation?: string | null;
  healthCheckPath?: string | null;
  privateKeyUuid?: string;
}

export async function createPrivateKey(input: { name: string; privateKey: string; description?: string }): Promise<string> {
  const res = await cApi<{ uuid: string }>("/security/keys", {
    method: "POST",
    body: { name: input.name, description: input.description ?? "Tattah Cloud deploy key", private_key: input.privateKey },
  });
  return res.uuid;
}

export async function deletePrivateKey(uuid: string): Promise<void> {
  await cApi(`/security/keys/${uuid}`, { method: "DELETE" });
}

export function coolifyDirectory(path: string | null | undefined): string {
  const trimmed = (path ?? "").trim();
  if (!trimmed || trimmed === "." || trimmed === "/" || trimmed === "./") return "/";
  const clean = trimmed.replace(/^\.\//, "").replace(/^\/+/, "").replace(/\/+$/, "");
  return `/${clean}`;
}

export function coolifyFilePath(path: string | null | undefined, fallback = "Dockerfile"): string {
  const trimmed = (path ?? "").trim();
  const clean = trimmed.replace(/^\.\//, "").replace(/^\/+/, "").replace(/\/+$/, "");
  return `/${clean || fallback}`;
}

export function coolifyHealthPath(path: string): string {
  const trimmed = path.trim();
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

export async function createApplication(input: CreateAppInput): Promise<string> {
  const cfg = await coolifyConfig();
  const plan = coolifyBuildPlan(input);
  const isStaticSite = input.buildPack === "static";
  const installCommand = effectiveInstallCommand(input);
  const body: Record<string, unknown> = {
    project_uuid: input.projectUuid,
    environment_name: "production",
    server_uuid: cfg.serverUuid,
    destination_uuid: cfg.destinationUuid,
    git_repository: input.repoUrl,
    git_branch: input.branch || "main",
    build_pack: plan.buildPack,
    name: input.name,
    domains: input.domains.join(","),
    ports_exposes: String(isStaticSite ? 80 : input.port || 3000),
    autogenerate_domain: false,
    instant_deploy: false,
    is_auto_deploy_enabled: Boolean(input.autoDeploy),
    is_preview_deployments_enabled: false,
    is_static: plan.isStatic,
    is_spa: plan.isSpa,
  };
  if (input.limitsMemory) body.limits_memory = input.limitsMemory;
  if (input.limitsCpus) body.limits_cpus = input.limitsCpus;
  if (input.baseDirectory) body.base_directory = coolifyDirectory(input.baseDirectory);
  if (plan.publishDirectory) body.publish_directory = plan.publishDirectory;
  if (installCommand) body.install_command = installCommand;
  if (input.buildCommand) body.build_command = input.buildCommand;
  if (!isStaticSite && input.startCommand) body.start_command = input.startCommand;
  if (input.dockerfileLocation) body.dockerfile_location = coolifyFilePath(input.dockerfileLocation);
  if (isStaticSite) {
    body.health_check_enabled = true;
    body.health_check_path = "/";
    body.health_check_host = "127.0.0.1";
  } else if (input.healthCheckPath) {
    body.health_check_enabled = true;
    body.health_check_path = coolifyHealthPath(input.healthCheckPath);
    body.health_check_host = "127.0.0.1";
  } else {
    body.health_check_enabled = false;
  }
  if (input.privateKeyUuid) {
    body.private_key_uuid = input.privateKeyUuid;
    const res = await cApi<{ uuid: string }>("/applications/private-deploy-key", { method: "POST", body });
    return res.uuid;
  }
  const res = await cApi<{ uuid: string }>("/applications/public", { method: "POST", body });
  return res.uuid;
}

export async function updateApplication(uuid: string, patch: Record<string, unknown>): Promise<void> {
  await cApi(`/applications/${uuid}`, { method: "PATCH", body: patch });
}

export async function deleteApplication(uuid: string): Promise<void> {
  await cApi(
    `/applications/${uuid}?delete_configurations=true&delete_volumes=true&docker_cleanup=true&delete_connected_networks=true&delete_backups=false`,
    { method: "DELETE" },
  );
}

export async function setEnv(uuid: string, key: string, value: string, isBuild = false): Promise<void> {
  const body = { key, value, is_preview: false, is_runtime: true, is_buildtime: isBuild };
  try {
    await cApi(`/applications/${uuid}/envs`, { method: "POST", body });
  } catch (err) {
    if (err instanceof CoolifyError && (err.status === 409 || err.status === 422)) {
      await cApi(`/applications/${uuid}/envs`, { method: "PATCH", body });
      return;
    }
    throw err;
  }
}

export async function deleteEnvByKey(uuid: string, key: string): Promise<void> {
  const envs = await cApi<Array<{ uuid: string; key: string }>>(`/applications/${uuid}/envs`);
  const found = envs.find((e) => e.key === key);
  if (found) await cApi(`/applications/${uuid}/envs/${found.uuid}`, { method: "DELETE" });
}

export async function triggerDeploy(uuid: string): Promise<string> {
  const res = await cApi<{ deployments: Array<{ deployment_uuid: string; message?: string }> }>(`/deploy?uuid=${encodeURIComponent(uuid)}`, { method: "POST" });
  const dep = res.deployments?.[0];
  if (!dep?.deployment_uuid) throw new CoolifyError("Coolify did not return a deployment id", 502);
  return dep.deployment_uuid;
}

export interface DeploymentInfo {
  status: string;
  finished: boolean;
  failed: boolean;
  logText: string;
}

export async function getDeployment(uuid: string): Promise<DeploymentInfo> {
  const d = await cApi<{ status?: string; finished_at?: string | null; logs?: string }>(`/deployments/${uuid}`);
  const status = (d.status ?? "unknown").toLowerCase();
  let logText = "";
  try {
    const logs = typeof d.logs === "string" ? JSON.parse(d.logs) : d.logs;
    if (Array.isArray(logs)) logText = logs.map((x: { output?: string }) => x.output ?? "").join("");
  } catch {
    logText = typeof d.logs === "string" ? d.logs : "";
  }
  return {
    status,
    finished: status === "finished" || status === "success" || Boolean(d.finished_at && status !== "failed" && status !== "cancelled"),
    failed: status === "failed" || status === "cancelled" || status === "error",
    logText,
  };
}

export async function getAppLogs(uuid: string, lines = 300): Promise<{ ok: boolean; logs: string }> {
  try {
    const res = await cApi<{ logs?: string | string[] }>(`/applications/${uuid}/logs?lines=${lines}`);
    const logs = Array.isArray(res.logs) ? res.logs.join("\n") : res.logs ?? "";
    return { ok: true, logs };
  } catch (err) {
    return { ok: false, logs: err instanceof Error ? err.message : "Could not load logs" };
  }
}

export async function stopApplication(uuid: string): Promise<void> {
  await cApi(`/applications/${uuid}/stop?docker_cleanup=false`, { method: "POST" });
}

export async function startApplication(uuid: string): Promise<void> {
  await cApi(`/applications/${uuid}/start?force=false&instant_deploy=false`, { method: "POST" });
}

export async function getServerStatus(): Promise<{ reachable: boolean; name: string }> {
  const cfg = await coolifyConfig();
  const servers = await cApi<Array<{ uuid: string; name: string; is_reachable: boolean }>>("/servers");
  const s = servers.find((x) => x.uuid === cfg.serverUuid) ?? servers[0];
  return { reachable: Boolean(s?.is_reachable), name: s?.name ?? "unknown" };
}

export interface CreateDatabaseInput {
  projectUuid: string;
  name: string;
  subdomain: string;
  password: string;
  dbName?: string;
  dbUser?: string;
  limitsMemory?: string;
  limitsCpus?: string;
}

export async function createPostgresDatabase(input: CreateDatabaseInput): Promise<string> {
  const cfg = await coolifyConfig();
  const res = await cApi<{ uuid: string }>("/databases/postgresql", {
    method: "POST",
    body: {
      server_uuid: cfg.serverUuid,
      project_uuid: input.projectUuid,
      environment_name: "production",
      destination_uuid: cfg.destinationUuid,
      name: input.name,
      postgres_user: input.dbUser ?? "zo",
      postgres_password: input.password,
      postgres_db: input.dbName ?? "app",
      limits_memory: input.limitsMemory,
      limits_cpus: input.limitsCpus,
      instant_deploy: true,
    },
  });
  return res.uuid;
}

export interface CoolifyDatabase {
  uuid: string;
  name: string;
  status?: string;
  internal_db_url?: string | null;
  external_db_url?: string | null;
  postgres_password?: string;
  postgres_user?: string;
  postgres_db?: string;
  backup_configs?: unknown[];
  limits_memory?: string;
}

export async function listDatabases(): Promise<CoolifyDatabase[]> {
  return cApi<CoolifyDatabase[]>("/databases");
}

export async function getDatabase(uuid: string): Promise<CoolifyDatabase | null> {
  try {
    return await cApi<CoolifyDatabase>(`/databases/${uuid}`);
  } catch {
    const all = await listDatabases();
    return all.find((d) => d.uuid === uuid) ?? null;
  }
}

export async function deleteDatabase(uuid: string): Promise<void> {
  await cApi(`/databases/${uuid}?delete_configurations=true&delete_volumes=true&docker_cleanup=true&delete_backups=false`, { method: "DELETE" });
}

export async function stopDatabase(uuid: string): Promise<void> {
  await cApi(`/databases/${uuid}/stop`, { method: "POST" });
}

export async function startDatabase(uuid: string): Promise<void> {
  await cApi(`/databases/${uuid}/start`, { method: "POST" });
}

export async function listDatabaseBackups(uuid: string): Promise<Array<Record<string, unknown>>> {
  try {
    const res = await cApi<unknown>(`/databases/${uuid}/backups`);
    return Array.isArray(res) ? (res as Array<Record<string, unknown>>) : [];
  } catch {
    return [];
  }
}

export async function createDatabaseBackupSchedule(uuid: string, frequency: string, backupNow = false): Promise<unknown> {
  return cApi(`/databases/${uuid}/backups`, {
    method: "POST",
    body: {
      frequency,
      enabled: true,
      save_s3: false,
      dump_all: true,
      backup_now: backupNow,
      database_backup_retention_amount_locally: 7,
      database_backup_retention_days_locally: 14,
    },
  });
}

export async function updateDatabaseBackupSchedule(uuid: string, backupUuid: string, patch: Record<string, unknown>): Promise<unknown> {
  return cApi(`/databases/${uuid}/backups/${backupUuid}`, { method: "PATCH", body: patch });
}

export async function deleteDatabaseBackupSchedule(uuid: string, backupUuid: string): Promise<void> {
  await cApi(`/databases/${uuid}/backups/${backupUuid}`, { method: "DELETE" });
}
