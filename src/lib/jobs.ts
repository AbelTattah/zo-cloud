import "server-only";
import {
  createApplication,
  createPostgresDatabase,
  deleteApplication,
  deleteDatabase,
  deletePrivateKey,
  getDatabase,
  getDeployment,
  isNodeFramework,
  setEnv,
  startApplication,
  startDatabase,
  stopApplication,
  stopDatabase,
  triggerDeploy,
} from "./coolify";
import { decryptSecret } from "./crypto";
import { githubRepoFullName, githubSshUrl, removeGithubDeployKey } from "./github";
import { query, one } from "./db";
import { sendMail } from "./mail";
import { PLANS } from "./plans";
import { coolifyConfig, appUrl, appBaseDomain } from "./settings";
import type { AppRow, DatabaseRow, JobRow, PaymentRow, UserRow, WorkspaceRow } from "./types";
import { isUsableWorkspace, planFor } from "./workspaces";

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function tail(text: string, max = 1500): string {
  return text.length > max ? text.slice(-max) : text;
}

const DEPLOY_SYNC_TIMEOUT_MS = 60 * 60_000;
const DEPLOY_SYNC_INTERVAL_MS = 5000;

function deploySyncStartedAt(payload: Record<string, unknown>, ticks: number): number {
  const startedAt = Number(payload.startedAt);
  if (Number.isFinite(startedAt) && startedAt > 0) return startedAt;
  return Date.now() - ticks * DEPLOY_SYNC_INTERVAL_MS;
}

async function ensureWorkspaceProject(ws: WorkspaceRow): Promise<string> {
  if (ws.coolify_project_uuid) return ws.coolify_project_uuid;
  const { createProject } = await import("./coolify");
  const uuid = await createProject(`tattah-${ws.slug}`, `Tattah Cloud workspace ${ws.slug}`);
  await query("UPDATE workspaces SET coolify_project_uuid = $2, updated_at = now() WHERE id = $1", [ws.id, uuid]);
  ws.coolify_project_uuid = uuid;
  return uuid;
}

async function handleProvisionApp(payload: Record<string, unknown>): Promise<void> {
  const appId = String(payload.appId ?? "");
  const app = await one<AppRow>("SELECT * FROM apps WHERE id = $1", [appId]);
  if (!app || app.status === "deleted") return;
  const ws = await one<WorkspaceRow>("SELECT * FROM workspaces WHERE id = $1", [app.workspace_id]);
  if (!ws || !isUsableWorkspace(ws)) {
    await query("UPDATE apps SET status = 'failed', last_error = 'Workspace is not active', updated_at = now() WHERE id = $1", [app.id]);
    return;
  }
  await query("UPDATE apps SET status = 'provisioning', last_error = NULL, updated_at = now() WHERE id = $1", [app.id]);
  try {
    const projectUuid = await ensureWorkspaceProject(ws);
    let coolifyAppUuid = app.coolify_app_uuid;
    const cfg = await coolifyConfig();
    if (!coolifyAppUuid) {
      const plan = planFor(ws);
      const url = `https://${app.subdomain}.${cfg.baseDomain}`;
      const domains = [url, ...app.custom_domains.map((d) => `https://${d}`)];
      let repoUrl = app.repo_url;
      if (app.repo_private) {
        const fullName = githubRepoFullName(app.repo_url);
        if (!fullName || !app.coolify_private_key_uuid) throw new Error("Private repository deploy key is missing");
        repoUrl = githubSshUrl(fullName);
      }
      coolifyAppUuid = await createApplication({
        projectUuid,
        name: `${app.subdomain}`,
        repoUrl,
        branch: app.branch,
        autoDeploy: app.auto_deploy,
        buildPack: app.build_pack,
        framework: app.framework,
        port: app.port,
        domains,
        privateKeyUuid: app.coolify_private_key_uuid ?? undefined,
        limitsMemory: `${plan.memoryMb}m`,
        limitsCpus: String(plan.cpus),
        baseDirectory: app.root_directory ?? undefined,
        publishDirectory: app.publish_directory ?? undefined,
        isSpa: app.is_spa,
        installCommand: app.install_command ?? undefined,
        buildCommand: app.build_command ?? undefined,
        startCommand: app.start_command ?? undefined,
        dockerfileLocation: app.build_pack === "dockerfile" ? app.dockerfile_location ?? "Dockerfile" : undefined,
        healthCheckPath: app.health_check_path ?? undefined,
      });
      await query(
        "UPDATE apps SET coolify_app_uuid = $2, coolify_project_uuid = $3, url = $4, limits_memory = $5, limits_cpus = $6, updated_at = now() WHERE id = $1",
        [app.id, coolifyAppUuid, projectUuid, url, `${plan.memoryMb}m`, String(plan.cpus)],
      );
      const envs = await query<{ key: string; value: string; is_build: boolean }>("SELECT key, value, is_build FROM app_envs WHERE app_id = $1", [app.id]);
      for (const env of envs) {
        await setEnv(coolifyAppUuid, env.key, env.value, env.is_build);
      }
      if (app.build_pack === "nixpacks" && isNodeFramework(app.framework) && !envs.some((env) => env.key === "NIXPACKS_NODE_VERSION")) {
        await setEnv(coolifyAppUuid, "NIXPACKS_NODE_VERSION", "22", true);
      }
    }
    const { enqueue } = await import("./queue");
    await enqueue("deploy_app", { appId: app.id });
  } catch (err) {
    await query("UPDATE apps SET status = 'failed', last_error = $2, updated_at = now() WHERE id = $1", [app.id, tail(errMsg(err), 1000)]);
    throw err;
  }
}

async function handleDeployApp(payload: Record<string, unknown>): Promise<void> {
  const appId = String(payload.appId ?? "");
  const app = await one<AppRow>("SELECT * FROM apps WHERE id = $1", [appId]);
  if (!app || app.status === "deleted") return;
  if (!app.coolify_app_uuid) {
    const { enqueue } = await import("./queue");
    await enqueue("provision_app", { appId: app.id });
    return;
  }
  const ws = await one<WorkspaceRow>("SELECT * FROM workspaces WHERE id = $1", [app.workspace_id]);
  if (!ws || !isUsableWorkspace(ws)) {
    await query("UPDATE apps SET status = 'failed', last_error = 'Workspace is not active', updated_at = now() WHERE id = $1", [app.id]);
    return;
  }
  try {
    const deploymentUuid = await triggerDeploy(app.coolify_app_uuid);
    await query(
      "UPDATE apps SET status = 'deploying', last_deployment_uuid = $2, last_deployment_status = 'queued', last_error = NULL, updated_at = now() WHERE id = $1",
      [app.id, deploymentUuid],
    );
    const { enqueue } = await import("./queue");
    await enqueue("sync_deployment", { appId: app.id, deploymentUuid, ticks: 0, startedAt: Date.now() }, new Date(Date.now() + 6000));
  } catch (err) {
    await query("UPDATE apps SET status = 'failed', last_error = $2, updated_at = now() WHERE id = $1", [app.id, tail(errMsg(err), 1000)]);
    throw err;
  }
}

async function handleSyncDeployment(payload: Record<string, unknown>): Promise<void> {
  const appId = String(payload.appId ?? "");
  const deploymentUuid = String(payload.deploymentUuid ?? "");
  const ticks = Number(payload.ticks ?? 0);
  const startedAt = deploySyncStartedAt(payload, ticks);
  const app = await one<AppRow>("SELECT * FROM apps WHERE id = $1", [appId]);
  if (!app || app.status === "deleted") return;
  if (app.last_deployment_uuid !== deploymentUuid) return;
  const { enqueue } = await import("./queue");
  let dep;
  try {
    dep = await getDeployment(deploymentUuid);
  } catch (err) {
    if (Date.now() - startedAt < DEPLOY_SYNC_TIMEOUT_MS) {
      await enqueue("sync_deployment", { appId, deploymentUuid, ticks: ticks + 1, startedAt }, new Date(Date.now() + DEPLOY_SYNC_INTERVAL_MS));
    } else {
      await query("UPDATE apps SET status = 'failed', last_error = $2, updated_at = now() WHERE id = $1", [app.id, errMsg(err)]);
    }
    return;
  }
  if (dep.failed) {
    const lastLines = dep.logText.split("\n").filter(Boolean).slice(-12).join("\n");
    await query(
      "UPDATE apps SET status = 'failed', last_deployment_status = $2, last_error = $3, updated_at = now() WHERE id = $1",
      [app.id, dep.status, tail(lastLines || "Deployment failed", 1500)],
    );
    return;
  }
  if (dep.finished) {
    const ws = await one<WorkspaceRow>("SELECT * FROM workspaces WHERE id = $1", [app.workspace_id]);
    if (ws && !isUsableWorkspace(ws)) {
      await stopApplication(app.coolify_app_uuid as string).catch(() => undefined);
      await query("UPDATE apps SET status = 'suspended', last_deployment_status = 'finished', updated_at = now() WHERE id = $1", [app.id]);
      return;
    }
    await query(
      "UPDATE apps SET status = 'running', last_deployment_status = 'finished', last_error = NULL, updated_at = now() WHERE id = $1",
      [app.id],
    );
    return;
  }
  await query("UPDATE apps SET status = 'deploying', last_deployment_status = $2, updated_at = now() WHERE id = $1", [app.id, dep.status]);
  if (Date.now() - startedAt < DEPLOY_SYNC_TIMEOUT_MS) {
    await enqueue("sync_deployment", { appId, deploymentUuid, ticks: ticks + 1, startedAt }, new Date(Date.now() + DEPLOY_SYNC_INTERVAL_MS));
  } else {
    await query("UPDATE apps SET status = 'failed', last_error = 'Deployment timed out after 60 minutes while building. Check the logs.', updated_at = now() WHERE id = $1", [app.id]);
  }
}

async function handleApplyWorkspaceState(payload: Record<string, unknown>): Promise<void> {
  const workspaceId = String(payload.workspaceId ?? "");
  const ws = await one<WorkspaceRow>("SELECT * FROM workspaces WHERE id = $1", [workspaceId]);
  if (!ws) return;
  const apps = await query<AppRow>("SELECT * FROM apps WHERE workspace_id = $1 AND status <> 'deleted'", [ws.id]);
  const dbs = await query<DatabaseRow>("SELECT * FROM databases WHERE workspace_id = $1 AND status <> 'deleted'", [ws.id]);
  const shouldRun = ws.subscription_status === "active" || ws.subscription_status === "trialing" || ws.subscription_status === "past_due";

  if (shouldRun) {
    for (const app of apps) {
      if (!app.coolify_app_uuid || app.status !== "suspended") continue;
      try {
        await startApplication(app.coolify_app_uuid);
        await query("UPDATE apps SET status = 'running', last_error = NULL, updated_at = now() WHERE id = $1", [app.id]);
      } catch (err) {
        await query("UPDATE apps SET last_error = $2, updated_at = now() WHERE id = $1", [app.id, `Could not resume: ${errMsg(err)}`]);
      }
    }
    for (const db of dbs) {
      if (!db.coolify_db_uuid || db.status !== "suspended") continue;
      try {
        await startDatabase(db.coolify_db_uuid);
        await query("UPDATE databases SET status = 'running', updated_at = now() WHERE id = $1", [db.id]);
      } catch (err) {
        console.error("resume database failed", db.id, errMsg(err));
      }
    }
  } else {
    for (const app of apps) {
      if (!app.coolify_app_uuid) continue;
      if (!["running", "starting", "deploying"].includes(app.status)) continue;
      try {
        await stopApplication(app.coolify_app_uuid);
        await query("UPDATE apps SET status = 'suspended', updated_at = now() WHERE id = $1", [app.id]);
      } catch (err) {
        await query("UPDATE apps SET last_error = $2, updated_at = now() WHERE id = $1", [app.id, `Could not suspend: ${errMsg(err)}`]);
        throw err;
      }
    }
    for (const db of dbs) {
      if (!db.coolify_db_uuid || db.status !== "running") continue;
      try {
        await stopDatabase(db.coolify_db_uuid);
        await query("UPDATE databases SET status = 'suspended', updated_at = now() WHERE id = $1", [db.id]);
      } catch (err) {
        console.error("suspend database failed", db.id, errMsg(err));
      }
    }
  }
}

async function handleDeleteApp(payload: Record<string, unknown>): Promise<void> {
  const appId = String(payload.appId ?? "");
  const app = await one<AppRow>("SELECT * FROM apps WHERE id = $1", [appId]);
  if (!app) return;
  if (app.coolify_app_uuid) {
    try {
      await deleteApplication(app.coolify_app_uuid);
    } catch (err) {
      console.warn("deleteApplication failed (continuing)", errMsg(err));
    }
  }
  if (app.repo_private && app.github_deploy_key_id) {
    const fullName = githubRepoFullName(app.repo_url);
    if (fullName) {
      try {
        let owner: UserRow | null = null;
        if (app.github_deploy_key_user_id) owner = await one<UserRow>("SELECT * FROM users WHERE id = $1", [app.github_deploy_key_user_id]);
        if (!owner) owner = await one<UserRow>("SELECT u.* FROM users u JOIN workspaces w ON w.owner_id = u.id WHERE w.id = $1", [app.workspace_id]);
        const token = decryptSecret(owner?.github_token);
        if (token) await removeGithubDeployKey(token, fullName, app.github_deploy_key_id);
      } catch (err) {
        console.warn("removeGithubDeployKey failed (continuing)", errMsg(err));
      }
    }
  }
  if (app.coolify_private_key_uuid) {
    try {
      await deletePrivateKey(app.coolify_private_key_uuid);
    } catch (err) {
      console.warn("deletePrivateKey failed (continuing)", errMsg(err));
    }
  }
  await query("UPDATE apps SET status = 'deleted', updated_at = now() WHERE id = $1", [app.id]);
}

async function handleProvisionDatabase(payload: Record<string, unknown>): Promise<void> {
  const dbId = String(payload.dbId ?? "");
  const db = await one<DatabaseRow>("SELECT * FROM databases WHERE id = $1", [dbId]);
  if (!db || db.status === "deleted") return;
  const ws = await one<WorkspaceRow>("SELECT * FROM workspaces WHERE id = $1", [db.workspace_id]);
  if (!ws || !isUsableWorkspace(ws)) {
    await query("UPDATE databases SET status = 'failed', updated_at = now() WHERE id = $1", [db.id]);
    return;
  }
  await query("UPDATE databases SET status = 'provisioning', updated_at = now() WHERE id = $1", [db.id]);
  try {
    const projectUuid = await ensureWorkspaceProject(ws);
    const plan = planFor(ws);
    const coolifyUuid = await createPostgresDatabase({
      projectUuid,
      name: db.subdomain,
      subdomain: db.subdomain,
      password: db.password || "",
      limitsMemory: "256m",
      limitsCpus: String(Math.min(0.5, plan.cpus)),
    });
    await query(
      "UPDATE databases SET coolify_db_uuid = $2, limits_memory = '256m', updated_at = now() WHERE id = $1",
      [db.id, coolifyUuid],
    );
    const { enqueue } = await import("./queue");
    await enqueue("sync_database", { dbId: db.id, ticks: 0 }, new Date(Date.now() + 8000));
  } catch (err) {
    await query("UPDATE databases SET status = 'failed', updated_at = now() WHERE id = $1", [db.id]);
    throw err;
  }
}

async function handleSyncDatabase(payload: Record<string, unknown>): Promise<void> {
  const dbId = String(payload.dbId ?? "");
  const ticks = Number(payload.ticks ?? 0);
  const db = await one<DatabaseRow>("SELECT * FROM databases WHERE id = $1", [dbId]);
  if (!db || db.status === "deleted" || !db.coolify_db_uuid) return;
  const { enqueue } = await import("./queue");
  try {
    const info = await getDatabase(db.coolify_db_uuid);
    if (info?.internal_db_url) {
      const conn = info.external_db_url || info.internal_db_url;
      await query("UPDATE databases SET status = 'running', connection_url = $2, public_url = $3, updated_at = now() WHERE id = $1", [
        db.id,
        conn,
        info.external_db_url ?? null,
      ]);
      return;
    }
  } catch (err) {
    console.warn("sync_database error", db.id, errMsg(err));
  }
  if (ticks < 40) {
    await enqueue("sync_database", { dbId: db.id, ticks: ticks + 1 }, new Date(Date.now() + 5000));
  } else {
    await query("UPDATE databases SET status = 'failed', updated_at = now() WHERE id = $1", [db.id]);
  }
}

async function handleDeleteDatabase(payload: Record<string, unknown>): Promise<void> {
  const dbId = String(payload.dbId ?? "");
  const db = await one<DatabaseRow>("SELECT * FROM databases WHERE id = $1", [dbId]);
  if (!db) return;
  if (db.coolify_db_uuid) await deleteDatabase(db.coolify_db_uuid).catch((e) => console.warn("deleteDatabase failed", errMsg(e)));
  await query("UPDATE databases SET status = 'deleted', updated_at = now() WHERE id = $1", [db.id]);
}

async function handleSendReceipt(payload: Record<string, unknown>): Promise<void> {
  const reference = String(payload.paymentReference ?? "");
  const payment = await one<PaymentRow>("SELECT * FROM payments WHERE reference = $1", [reference]);
  if (!payment) return;
  const ws = await one<WorkspaceRow>("SELECT * FROM workspaces WHERE id = $1", [payment.workspace_id]);
  if (!ws) return;
  const user = await one<UserRow>("SELECT * FROM users WHERE id = $1", [ws.owner_id]);
  if (!user) return;
  const base = await appUrl();
  const planName = PLANS[ws.plan_code]?.name ?? ws.plan_code;
  const amount = (payment.amount_pesewas / 100).toFixed(2);
  const end = ws.current_period_end ? new Date(ws.current_period_end).toDateString() : "";
  const subject = `Tattah Cloud receipt — ${planName} (GHS ${amount})`;
  const text = [
    `Hi ${user.name || user.email.split("@")[0]},`,
    "",
    `We received GHS ${amount} for Tattah Cloud ${planName} (${payment.billing_cycle}, ${payment.mode === "card" ? "auto-renewing card" : "manual monthly"}).`,
    `Your workspace "${ws.name}" is active${end ? ` until ${end}` : ""}.`,
    "",
    `Dashboard: ${base}/dashboard`,
    `Reference: ${reference}`,
    "",
    "Thank you for building with Tattah Cloud.",
  ].join("\n");
  await sendMail(user.email, subject, text);
}

async function handleBillingNotice(payload: Record<string, unknown>): Promise<void> {
  const workspaceId = String(payload.workspaceId ?? "");
  const kind = String(payload.kind ?? "");
  const ws = await one<WorkspaceRow>("SELECT * FROM workspaces WHERE id = $1", [workspaceId]);
  if (!ws) return;
  const user = await one<UserRow>("SELECT * FROM users WHERE id = $1", [ws.owner_id]);
  if (!user) return;
  const base = await appUrl();
  const planName = PLANS[ws.plan_code]?.name ?? ws.plan_code;
  const billingUrl = `${base}/dashboard/billing`;
  const dateStr = (v: string | null) => (v ? new Date(v).toDateString() : "");
  let subject = "Tattah Cloud update";
  let text = "";
  switch (kind) {
    case "trial_started":
      subject = "Your Tattah Cloud trial is live";
      text = `Hi ${user.name || "there"},\n\nYour 7-day Tattah Cloud trial for "${ws.name}" has started and ends on ${dateStr(ws.trial_ends_at)}.\n\nAdd a plan any time: ${billingUrl}`;
      break;
    case "trial_ended":
      subject = "Your Tattah Cloud trial has ended";
      text = `Hi ${user.name || "there"},\n\nYour trial for "${ws.name}" ended on ${dateStr(ws.trial_ends_at)}. You have a 5-day grace period (until ${dateStr(ws.grace_until)}) before apps are paused.\n\nPick a plan to keep everything running: ${billingUrl}`;
      break;
    case "renewal_reminder":
      subject = `Tattah Cloud ${planName} renews on ${dateStr(ws.current_period_end)}`;
      text = `Hi ${user.name || "there"},\n\nYour manual ${planName} subscription for "${ws.name}" is due on ${dateStr(ws.current_period_end)}.\n\nPay the monthly link here: ${billingUrl}`;
      break;
    case "payment_failed":
      subject = "Tattah Cloud payment due — 5 days grace";
      text = `Hi ${user.name || "there"},\n\nWe haven't received the renewal payment for "${ws.name}". Your apps stay online during a 5-day grace period until ${dateStr(ws.grace_until)}.\n\nPay here to avoid suspension: ${billingUrl}`;
      break;
    case "suspended":
      subject = "Tattah Cloud workspace suspended";
      text = `Hi ${user.name || "there"},\n\n"${ws.name}" has been suspended because payment wasn't received. Your data is kept for 30 days.\n\nPay to bring it back instantly: ${billingUrl}`;
      break;
    case "canceled":
      subject = "Tattah Cloud subscription ended";
      text = `Hi ${user.name || "there"},\n\nYour subscription for "${ws.name}" has ended. Your data is kept for 30 days — pick a plan any time to restore it: ${billingUrl}`;
      break;
    default:
      return;
  }
  await sendMail(user.email, subject, text);
}

export async function runJob(job: JobRow): Promise<void> {
  const payload = job.payload ?? {};
  switch (job.kind) {
    case "provision_app":
      return handleProvisionApp(payload);
    case "deploy_app":
      return handleDeployApp(payload);
    case "sync_deployment":
      return handleSyncDeployment(payload);
    case "apply_workspace_state":
      return handleApplyWorkspaceState(payload);
    case "delete_app":
      return handleDeleteApp(payload);
    case "provision_database":
      return handleProvisionDatabase(payload);
    case "sync_database":
      return handleSyncDatabase(payload);
    case "delete_database":
      return handleDeleteDatabase(payload);
    case "send_receipt":
      return handleSendReceipt(payload);
    case "send_billing_notice":
      return handleBillingNotice(payload);
    case "send_email":
      await sendMail(String(payload.to ?? ""), String(payload.subject ?? "Tattah Cloud"), String(payload.text ?? ""));
      return;
    default:
      console.warn(`unknown job kind: ${job.kind}`);
  }
}
