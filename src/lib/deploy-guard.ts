import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { getPool, one, query } from "./db";
import { enqueue } from "./queue";
import { smtpConfigured } from "./mail";
import { appUrl, getConfig, getGithubOAuth, getSetting, paystackSecret, setSetting } from "./settings";
import type { GuardCheck, GuardReport } from "./deploy-guard.types";

const SCHEMA_SQL = path.join(process.cwd(), "src", "lib", "schema.sql");
const SCHEMA_QUERY = `
  SELECT
    to_regclass('public.passkeys') IS NOT NULL AS passkeys,
    to_regclass('public.password_reset_tokens') IS NOT NULL AS password_reset_tokens,
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='login_notifications') AS users_login_notifications,
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sessions' AND column_name='id') AS sessions_id,
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sessions' AND column_name='last_seen_at') AS sessions_last_seen_at,
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='apps' AND column_name='repo_private') AS apps_repo_private,
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='apps' AND column_name='coolify_private_key_uuid') AS apps_coolify_private_key_uuid,
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='apps' AND column_name='github_deploy_key_id') AS apps_github_deploy_key_id,
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='apps' AND column_name='github_deploy_key_user_id') AS apps_github_deploy_key_user_id,
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='apps' AND column_name='auto_deploy') AS apps_auto_deploy,
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='apps' AND column_name='webhook_secret') AS apps_webhook_secret,
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='apps' AND column_name='github_webhook_id') AS apps_github_webhook_id
`;

const SCHEMA_LABELS: Record<string, string> = {
  passkeys: "passkeys table",
  password_reset_tokens: "password reset tokens table",
  users_login_notifications: "users.login_notifications",
  sessions_id: "sessions.id",
  sessions_last_seen_at: "sessions.last_seen_at",
  apps_repo_private: "apps.repo_private",
  apps_coolify_private_key_uuid: "apps.coolify_private_key_uuid",
  apps_github_deploy_key_id: "apps.github_deploy_key_id",
  apps_github_deploy_key_user_id: "apps.github_deploy_key_user_id",
  apps_auto_deploy: "apps.auto_deploy",
  apps_webhook_secret: "apps.webhook_secret",
  apps_github_webhook_id: "apps.github_webhook_id",
};

const PLAN_KEYS = [
  "PAYSTACK_PLAN_STARTER_MONTHLY",
  "PAYSTACK_PLAN_STARTER_ANNUAL",
  "PAYSTACK_PLAN_PRO_MONTHLY",
  "PAYSTACK_PLAN_PRO_ANNUAL",
  "PAYSTACK_PLAN_TEAM_MONTHLY",
  "PAYSTACK_PLAN_TEAM_ANNUAL",
];

const ALERT_SETTING = "DEPLOY_GUARD_LAST_ALERT";

async function missingSchema(): Promise<string[]> {
  const row = await one<Record<string, boolean>>(SCHEMA_QUERY);
  if (!row) return Object.values(SCHEMA_LABELS);
  return Object.entries(SCHEMA_LABELS)
    .filter(([key]) => !row[key])
    .map(([, label]) => label);
}

export async function ensureSchema(): Promise<{ applied: boolean; ok: boolean; missing: string[] }> {
  const before = await missingSchema();
  if (before.length === 0) return { applied: false, ok: true, missing: [] };
  const sql = readFileSync(SCHEMA_SQL, "utf8");
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL statement_timeout = '45s'");
    await client.query(sql);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  const after = await missingSchema();
  console.log(`[deploy-guard] auto-applied schema migration (missing before: ${before.join(", ") || "none"})`);
  return { applied: true, ok: after.length === 0, missing: after };
}

async function probeSite(base: string): Promise<{ ok: boolean; status?: number; detail: string }> {
  try {
    const res = await fetch(`${base}/login`, {
      signal: AbortSignal.timeout(7000),
      cache: "no-store",
      headers: { "user-agent": "TattahCloud-DeployGuard/1.0", accept: "text/html" },
    });
    const body = await res.text();
    if (res.status !== 200) return { ok: false, status: res.status, detail: `Responded HTTP ${res.status}` };
    if (!body.includes("Welcome back")) return { ok: false, status: res.status, detail: "Login page rendered without expected content" };
    return { ok: true, status: res.status, detail: "Login page responding" };
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    return { ok: false, detail: name === "TimeoutError" ? "Timed out after 7s" : "Could not reach the public URL" };
  }
}

let cache: { at: number; report: GuardReport } | null = null;
let inFlight: Promise<GuardReport> | null = null;

export async function runDeployChecks(opts: { fresh?: boolean } = {}): Promise<GuardReport> {
  if (!opts.fresh && cache && Date.now() - cache.at < 30_000) return cache.report;
  if (!opts.fresh && inFlight) return inFlight;
  inFlight = collect().finally(() => {
    inFlight = null;
  });
  const report = await inFlight;
  cache = { at: Date.now(), report };
  return report;
}

async function collect(): Promise<GuardReport> {
  const checks: GuardCheck[] = [];
  const base = (await appUrl().catch(() => "http://localhost:3000")).replace(/\/$/, "");

  try {
    await one("SELECT 1 AS ok");
    checks.push({ id: "db", label: "Platform database", level: "ok", detail: "Reachable" });
    try {
      const missing = await missingSchema();
      if (missing.length === 0) {
        checks.push({ id: "schema", label: "Database schema", level: "ok", detail: "All migrations present" });
      } else {
        checks.push({
          id: "schema",
          label: "Database schema",
          level: "blocker",
          detail: `Missing: ${missing.join(", ")}`,
          directive: `Apply the latest schema: run "node scripts/migrate.mjs" against the production DATABASE_URL, or redeploy (the app auto-applies src/lib/schema.sql at boot).`,
        });
      }
    } catch {
      checks.push({ id: "schema", label: "Database schema", level: "blocker", detail: "Could not inspect schema", directive: "Apply src/lib/schema.sql to the production database and redeploy." });
    }
  } catch {
    checks.push({ id: "db", label: "Platform database", level: "blocker", detail: "Unreachable", directive: "Check the platform database container and DATABASE_URL, then restart the app." });
  }

  const site = await probeSite(base);
  if (site.ok) {
    checks.push({ id: "site", label: "Public site", level: "ok", detail: `${base} — ${site.detail}` });
  } else {
    checks.push({
      id: "site",
      label: "Public site",
      level: "blocker",
      detail: `${base} — ${site.detail}`,
      directive: `Open the site at ${base}. If it fails, check Traefik/Coolify logs and that APP_URL points at the live https domain.`,
    });
  }
  if (!base.startsWith("https://") && process.env.NODE_ENV === "production") {
    checks.push({
      id: "site-https",
      label: "Site URL scheme",
      level: "action",
      detail: `APP_URL is ${base}`,
      directive: "Set APP_URL to the https:// domain in Admin → Settings (passkeys and secure cookies need HTTPS).",
    });
  }

  try {
    let heartbeatOk = true;
    let detail = "Idle (no active workspaces)";
    const active = await one<{ n: string }>("SELECT count(*)::text AS n FROM workspaces WHERE subscription_status IN ('active','trialing','past_due')");
    if (Number(active?.n ?? 0) > 0) {
      const snap = await one<{ last: string | null }>("SELECT max(captured_at)::text AS last FROM usage_snapshots");
      heartbeatOk = Boolean(snap?.last && Date.now() - new Date(snap.last).getTime() < 12 * 60_000);
      detail = heartbeatOk ? "Running" : "No heartbeat in the last 12 minutes";
    }
    checks.push(
      heartbeatOk
        ? { id: "worker", label: "Background worker", level: "ok", detail }
        : {
            id: "worker",
            label: "Background worker",
            level: "action",
            detail,
            directive: "Restart the app container so the in-process worker starts, then check Admin → Monitoring.",
          },
    );
  } catch {
    checks.push({ id: "worker", label: "Background worker", level: "action", detail: "Status unknown", directive: "Check Admin → Monitoring for worker heartbeats and failed jobs." });
  }

  try {
    const admins = await one<{ n: string }>("SELECT count(*)::text AS n FROM users WHERE is_admin = true");
    const count = Number(admins?.n ?? 0);
    checks.push(
      count > 0
        ? { id: "admins", label: "Admin account", level: "ok", detail: `${count} admin${count === 1 ? "" : "s"}` }
        : { id: "admins", label: "Admin account", level: "blocker", detail: "No admin user", directive: "Promote a user to admin (UPDATE users SET is_admin = true) so the platform stays manageable." },
    );
  } catch {
    /* covered by db check */
  }

  try {
    const failed = await one<{ n: string }>("SELECT count(*)::text AS n FROM jobs WHERE status = 'failed' AND updated_at > now() - interval '6 hours'");
    const n = Number(failed?.n ?? 0);
    checks.push(
      n === 0
        ? { id: "jobs", label: "Background jobs", level: "ok", detail: "No recent failed jobs" }
        : { id: "jobs", label: "Background jobs", level: "action", detail: `${n} failed in the last 6h`, directive: "Open Admin → Monitoring and retry or inspect the failed jobs." },
    );
  } catch {
    /* covered by db check */
  }

  const smtpReady = await smtpConfigured().catch(() => false);
  checks.push(
    smtpReady
      ? { id: "smtp", label: "Email (SMTP)", level: "ok", detail: "Configured" }
      : {
          id: "smtp",
          label: "Email (SMTP)",
          level: "action",
          detail: "Not configured — login alerts, password resets, receipts and support emails are not sent",
          directive: "Admin → Settings → SMTP: host smtp.hostinger.com, port 465, SSL on, user info@tattahtech.com, your mailbox password, From “Tattah Cloud <info@tattahtech.com>”, then Send test email.",
        },
  );

  const github = await getGithubOAuth().catch(() => null);
  checks.push(
    github
      ? { id: "github", label: "GitHub OAuth", level: "ok", detail: "Client ID and secret saved" }
      : {
          id: "github",
          label: "GitHub OAuth",
          level: "action",
          detail: "Not configured — “Sign in with GitHub” and private repo detection are off",
          directive: `Create a GitHub OAuth app with callback ${base}/api/auth/github/callback, then save its Client ID and secret in Admin → Settings.`,
        },
  );

  const paystack = await paystackSecret().catch(() => null);
  if (!paystack) {
    checks.push({
      id: "paystack",
      label: "Payments (Paystack)",
      level: "action",
      detail: "Secret key not configured",
      directive: "Save your Paystack secret key in Admin → Settings.",
    });
  } else {
    const missingPlans: string[] = [];
    for (const key of PLAN_KEYS) if (!(await getConfig(key))) missingPlans.push(key.replace("PAYSTACK_PLAN_", "").toLowerCase());
    checks.push(
      missingPlans.length === 0
        ? { id: "paystack", label: "Payments (Paystack)", level: "ok", detail: "Secret key and all plan codes present" }
        : {
            id: "paystack",
            label: "Payments (Paystack)",
            level: "action",
            detail: `Missing plan codes: ${missingPlans.join(", ")}`,
            directive: "Create the missing subscription plans in Paystack and save their plan codes in Admin → Settings.",
          },
    );
  }

  const directives = checks.filter((c) => c.level !== "ok" && c.directive).map((c) => c.directive as string);
  const blockers = checks.filter((c) => c.level === "blocker").length;
  const actions = checks.filter((c) => c.level === "action").length;
  return {
    checkedAt: new Date().toISOString(),
    ok: blockers === 0 && actions === 0,
    blockers,
    actions,
    checks,
    directives,
  };
}

export async function notifyDeployHealth(): Promise<void> {
  if (process.env.NODE_ENV !== "production") return;
  const report = await runDeployChecks().catch(() => null);
  if (!report || report.directives.length === 0) return;
  if (!(await smtpConfigured().catch(() => false))) return;
  const last = await getSetting(ALERT_SETTING).catch(() => null);
  if (last && Date.now() - new Date(last).getTime() < 24 * 3600_000) return;
  await setSetting(ALERT_SETTING, new Date().toISOString()).catch(() => {});
  const admins = await query<{ email: string }>("SELECT email FROM users WHERE is_admin = true").catch(() => []);
  if (admins.length === 0) return;
  const base = (await appUrl().catch(() => "")).replace(/\/$/, "");
  const lines = [
    `The deployment helper found ${report.directives.length} thing${report.directives.length === 1 ? "" : "s"} that still need you:`,
    "",
    ...report.directives.map((d, i) => `${i + 1}. ${d}`),
    "",
    base ? `Open ${base}/admin to review and re-run the checks.` : "Open /admin to review and re-run the checks.",
  ];
  const subject = `Tattah Cloud: ${report.blockers > 0 ? `${report.blockers} blocker(s)` : `${report.actions} action(s)`} need attention`;
  for (const admin of admins) {
    await enqueue("send_email", { to: admin.email, subject, text: lines.join("\n") }).catch(() => {});
  }
}
