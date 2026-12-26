import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { AutoRefresh } from "@/components/AutoRefresh";
import { RefreshButton } from "@/components/RefreshButton";
import { CopyField } from "@/components/CopyField";
import { DeploySettingsForm } from "@/components/DeploySettingsForm";
import { DomainManager } from "@/components/DomainManager";
import { EnvManager } from "@/components/EnvManager";
import { type DeployConfig, presetLabel } from "@/lib/app-presets";
import { requireUser } from "@/lib/auth";
import { githubWebhookUrl } from "@/lib/autodeploy";
import { getAppLogs, getDeployment } from "@/lib/coolify";
import { query } from "@/lib/db";
import { githubRepoFullName } from "@/lib/github";
import { appBaseDomain } from "@/lib/settings";
import { BUSY_STATUSES, statusBadge } from "@/lib/ui";
import { getActiveWorkspace, getAppForWorkspace, planFor } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

export default async function AppDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) return null;
  const { workspace, role } = active;
  const app = await getAppForWorkspace(id, workspace.id);
  if (!app) notFound();

  const canManage = role === "owner" || role === "admin";
  const plan = planFor(workspace);
  const baseDomain = await appBaseDomain();
  const webhookUrl = await githubWebhookUrl();
  const repoFullName = githubRepoFullName(app.repo_url);
  const repoSettingsUrl = repoFullName ? `https://github.com/${repoFullName}/settings/hooks` : null;
  const envs = await query<{ key: string; value: string; is_build: boolean }>("SELECT key, value, is_build FROM app_envs WHERE app_id = $1 ORDER BY key ASC", [app.id]);
  const busy = BUSY_STATUSES.has(app.status);

  let deployLogs = "";
  if (app.last_deployment_uuid) {
    try {
      const dep = await getDeployment(app.last_deployment_uuid);
      deployLogs = dep.logText || "";
    } catch {
      deployLogs = "";
    }
  }
  let liveLogs = "";
  if (app.coolify_app_uuid && app.status === "running") {
    try {
      const res = await getAppLogs(app.coolify_app_uuid, 200);
      if (res.ok) liveLogs = res.logs || "";
    } catch {
      liveLogs = "";
    }
  }
  const logs = [deployLogs, liveLogs].filter(Boolean).join("\n\n").trim();
  const badge = statusBadge(app.status);
  const initialConfig: DeployConfig = {
    framework: app.framework ?? "other",
    buildPack: app.build_pack === "dockercompose" ? "dockerfile" : app.build_pack,
    port: String(app.port),
    rootDirectory: app.root_directory ?? "",
    publishDirectory: app.publish_directory ?? "",
    isSpa: app.is_spa,
    dockerfileLocation: app.dockerfile_location ?? "",
    installCommand: app.install_command ?? "",
    buildCommand: app.build_command ?? "",
    startCommand: app.start_command ?? "",
    healthCheckPath: app.health_check_path ?? "",
  };

  return (
    <div className="space-y-6">
      {busy && <AutoRefresh intervalMs={4000} />}

      <div>
        <Link href="/dashboard" className="link text-[13px]">
          ← Back to apps
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-[26px] font-bold tracking-[-0.025em] text-[#07080c]">{app.name}</h2>
            <span className={badge.cls}>{badge.label}</span>
          </div>
          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <ActionButton href={`/api/apps/${app.id}/deploy`} label={app.status === "failed" ? "Retry deploy" : "Redeploy"} pendingLabel="Queuing…" className="btn btn-primary btn-sm" />
              {app.coolify_app_uuid && app.status === "running" && (
                <ActionButton href={`/api/apps/${app.id}/action`} body={{ action: "stop" }} label="Stop" pendingLabel="Stopping…" className="btn btn-sm" />
              )}
              {app.coolify_app_uuid && (app.status === "stopped" || app.status === "suspended") && (
                <ActionButton href={`/api/apps/${app.id}/action`} body={{ action: "start" }} label="Start" pendingLabel="Starting…" className="btn btn-sm" />
              )}
              <ActionButton
                href={`/api/apps/${app.id}`}
                method="DELETE"
                label="Delete"
                pendingLabel="Deleting…"
                className="btn btn-danger btn-sm"
                confirm={`Delete ${app.name}? This stops the app and removes its configuration. This cannot be undone.`}
                confirmTitle="Delete app"
                confirmLabel="Delete app"
                redirectTo="/dashboard"
              />
            </div>
          )}
        </div>
        <p className="mt-1 text-[13px] text-[#5d657a]">
          {app.framework ? `${presetLabel(app.framework)} · ` : ""}
          {app.repo_url.replace(/^https?:\/\/(www\.)?github\.com\//, "").replace(/\.git$/, "")} · branch {app.branch} · {app.build_pack} · port {app.port}
          · auto-deploy {app.auto_deploy ? "on" : "off"}
          {app.repo_private && " · private repo (deploy key)"}
        </p>
      </div>

      {app.status === "failed" && app.last_error && (
        <div className="error-box">
          <div className="font-semibold">Last error</div>
          <pre className="mono mt-2 max-h-48 overflow-auto whitespace-pre-wrap text-[12px]">{app.last_error}</pre>
        </div>
      )}
      {app.status === "suspended" && (
        <div className="warn-box text-[13.5px]">
          This app was suspended because the workspace is suspended.{" "}
          <Link href="/dashboard/billing" className="link">
            Pay your balance
          </Link>{" "}
          to bring it back online.
        </div>
      )}

      {app.url && (
        <div className="card card-tight space-y-2">
          <CopyField label="Live URL" value={app.url} />
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card card-tight">
          <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Resources</div>
          <div className="mt-1 font-display text-[15px] font-bold text-[#07080c]">{plan.memoryMb} MB RAM · {plan.cpus} vCPU</div>
          <div className="mt-1 text-[12px] text-[#5d657a]">Limits from your {plan.name} plan</div>
        </div>
        <div className="card card-tight">
          <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Repository</div>
          <div className="mono mt-1 truncate text-[13px] text-[#0c1530]">{app.repo_url.replace(/^https?:\/\//, "")}</div>
          <div className="mt-1 text-[12px] text-[#5d657a]">branch {app.branch}</div>
        </div>
        <div className="card card-tight">
          <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Deployment</div>
          <div className="mt-1 text-[13px] font-semibold text-[#07080c]">{app.last_deployment_status || "—"}</div>
          <div className="mt-1 text-[12px] text-[#5d657a]">Auto-deploy {app.auto_deploy ? `on · pushes to ${app.branch}` : "off"}</div>
          <div className="mt-1 text-[12px] text-[#5d657a]">Updated {new Date(app.updated_at).toLocaleString()}</div>
        </div>
      </div>

      <section className="card space-y-4">
        <div>
          <h3 className="font-display text-[17px] font-bold text-[#07080c]">Deployment settings</h3>
          <p className="mt-1 text-[13px] text-[#5d657a]">
            App type, build method, port, directories, commands, health check and auto-deploy. Saving build changes redeploys the app.
          </p>
        </div>
        {canManage ? (
          <DeploySettingsForm
            appId={app.id}
            initial={initialConfig}
            branch={app.branch}
            initialAutoDeploy={app.auto_deploy}
            webhookUrl={webhookUrl}
            webhookSecret={app.webhook_secret}
            webhookInstalled={Boolean(app.github_webhook_id)}
            repoSettingsUrl={repoSettingsUrl}
          />
        ) : (
          <p className="text-[13px] text-[#5d657a]">Only owners and admins can edit deployment settings.</p>
        )}
      </section>

      <section className="card space-y-4">
        <div>
          <h3 className="font-display text-[17px] font-bold text-[#07080c]">Environment variables</h3>
          <p className="mt-1 text-[13px] text-[#5d657a]">Secrets are injected into the container at build or runtime.</p>
        </div>
        {canManage ? (
          <EnvManager appId={app.id} envs={envs.map((e) => ({ key: e.key, value: e.value, buildTime: e.is_build }))} />
        ) : (
          <p className="text-[13px] text-[#5d657a]">Only owners and admins can view or edit environment variables.</p>
        )}
      </section>

      <section className="card space-y-4">
        <div>
          <h3 className="font-display text-[17px] font-bold text-[#07080c]">Custom domains</h3>
          <p className="mt-1 text-[13px] text-[#5d657a]">
            {plan.customDomains === 0 ? "Custom domains start on the Starter plan." : `${app.custom_domains.length} of ${plan.customDomains} custom domain${plan.customDomains === 1 ? "" : "s"} used on ${plan.name}.`}
          </p>
        </div>
        {canManage ? (
          plan.customDomains === 0 ? (
            <div className="warn-box text-[13px]">
              Your {plan.name} plan doesn&apos;t include custom domains.{" "}
              <Link href="/dashboard/billing" className="link">
                Upgrade to Starter or higher
              </Link>{" "}
              to attach your own domain.
            </div>
          ) : (
            <DomainManager appId={app.id} domains={app.custom_domains} baseDomain={baseDomain} />
          )
        ) : (
          <p className="text-[13px] text-[#5d657a]">{app.custom_domains.length ? app.custom_domains.join(", ") : "No custom domains."}</p>
        )}
      </section>

      <section className="card space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-[17px] font-bold text-[#07080c]">Build &amp; runtime logs</h3>
            <p className="mt-1 text-[13px] text-[#5d657a]">Latest build output followed by recent container logs.</p>
          </div>
          <RefreshButton />
        </div>
        {logs ? (
          <pre className="codeblock max-h-[420px] overflow-auto whitespace-pre-wrap text-[12px] leading-relaxed">{logs}</pre>
        ) : (
          <p className="text-[13px] text-[#5d657a]">No logs yet. Logs appear once a build has run or the app is running.</p>
        )}
      </section>
    </div>
  );
}
