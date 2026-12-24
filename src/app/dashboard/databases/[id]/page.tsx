import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { AutoRefresh } from "@/components/AutoRefresh";
import { RefreshButton } from "@/components/RefreshButton";
import { CopyField } from "@/components/CopyField";
import { requireUser } from "@/lib/auth";
import { listDatabaseBackups } from "@/lib/coolify";
import { one } from "@/lib/db";
import type { DatabaseRow } from "@/lib/types";
import { BUSY_STATUSES, fmtDateTime, statusBadge } from "@/lib/ui";
import { getActiveWorkspace, planFor } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

type BackupSchedule = {
  uuid?: string;
  frequency?: string;
  enabled?: boolean;
  executions?: { uuid?: string; filename?: string; size?: number | string; created_at?: string; message?: string; status?: string }[];
};

export default async function DatabaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) return null;
  const { workspace, role } = active;
  const db = await one<DatabaseRow>("SELECT * FROM databases WHERE id = $1 AND workspace_id = $2 AND status <> 'deleted'", [id, workspace.id]);
  if (!db) notFound();

  const plan = planFor(workspace);
  const canManage = role === "owner" || role === "admin";
  const busy = BUSY_STATUSES.has(db.status);
  let backups: BackupSchedule[] = [];
  if (db.coolify_db_uuid && db.status === "running") {
    try {
      backups = (await listDatabaseBackups(db.coolify_db_uuid)) as BackupSchedule[];
    } catch {
      backups = [];
    }
  }
  const badge = statusBadge(db.status);
  const schedule = backups[0];
  const executions = (schedule?.executions ?? []).slice().sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());

  return (
    <div className="space-y-6">
      {busy && <AutoRefresh intervalMs={4000} />}
      <div>
        <Link href="/dashboard/databases" className="link text-[13px]">
          ← Back to databases
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-[26px] font-bold tracking-[-0.025em] text-[#07080c]">{db.name}</h2>
            <span className={badge.cls}>{badge.label}</span>
          </div>
          {canManage && (
            <div className="flex items-center gap-2">
              <RefreshButton />
              <ActionButton
                href={`/api/databases/${db.id}`}
                method="DELETE"
                label="Delete"
                pendingLabel="Deleting…"
                className="btn btn-danger btn-sm"
                confirm={`Delete database ${db.name}? All data in it will be lost. This cannot be undone.`}
                confirmTitle="Delete database"
                confirmLabel="Delete database"
                redirectTo="/dashboard/databases"
              />
            </div>
          )}
        </div>
        <p className="mt-1 text-[13px] text-[#5d657a]">PostgreSQL · created {fmtDateTime(db.created_at)}</p>
      </div>

      {db.status === "provisioning" && <div className="ok-box text-[13.5px]">Your database is being provisioned. This page refreshes automatically.</div>}
      {db.status === "failed" && <div className="error-box text-[13.5px]">Provisioning failed. Try deleting and creating the database again, or contact support.</div>}
      {db.status === "suspended" && <div className="warn-box text-[13.5px]">This database is stopped because the workspace is suspended.</div>}

      <section className="card space-y-4">
        <div>
          <h3 className="font-display text-[17px] font-bold text-[#07080c]">Connection</h3>
          <p className="mt-1 text-[13px] text-[#5d657a]">Use the internal URL from apps in the same workspace. Credentials are stored with the database.</p>
        </div>
        {db.connection_url ? (
          <>
            <CopyField label="Internal connection URL" value={db.connection_url} />
            {db.public_url && <CopyField label="Public URL" value={db.public_url} />}
          </>
        ) : (
          <p className="text-[13px] text-[#5d657a]">{db.status === "running" ? "Connection string is being fetched — refresh in a moment." : "Available once the database is running."}</p>
        )}
        {db.password && <CopyField label="Password" value={db.password} />}
      </section>

      <section className="card space-y-4">
        <div>
          <h3 className="font-display text-[17px] font-bold text-[#07080c]">Backups</h3>
          <p className="mt-1 text-[13px] text-[#5d657a]">
            {plan.backups ? "Daily backups at 02:00 UTC are included on your plan. You can also trigger a backup any time." : "Backups are included on Pro and Team plans."}
          </p>
        </div>
        {!plan.backups ? (
          <div className="warn-box text-[13px]">
            Upgrade to{" "}
            <Link href="/dashboard/billing" className="link">
              Pro or Team
            </Link>{" "}
            to turn on daily backups and on-demand backups.
          </div>
        ) : !canManage ? (
          <p className="text-[13px] text-[#5d657a]">Only owners and admins can manage backups.</p>
        ) : db.status !== "running" ? (
          <p className="text-[13px] text-[#5d657a]">Backups become available once the database is running.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {schedule ? (
                <>
                  <span className="badge badge-green">Scheduled · {schedule.frequency || "daily"}</span>
                  <ActionButton href={`/api/databases/${db.id}/backups`} body={{ action: "run" }} label="Backup now" pendingLabel="Starting…" className="btn btn-primary btn-sm" />
                  <ActionButton
                    href={`/api/databases/${db.id}/backups`}
                    body={{ action: "delete", backupUuid: schedule.uuid }}
                    label="Turn off schedule"
                    className="btn btn-ghost btn-sm"
                    confirm="Turn off scheduled backups for this database? Existing backups are kept."
                    confirmTitle="Turn off scheduled backups"
                    confirmLabel="Turn off schedule"
                  />
                </>
              ) : (
                <ActionButton href={`/api/databases/${db.id}/backups`} body={{ action: "schedule" }} label="Turn on daily backups" className="btn btn-primary btn-sm" />
              )}
            </div>
            <div>
              <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Recent backups</div>
              {executions.length === 0 ? (
                <p className="text-[13px] text-[#5d657a]">No backups yet. Click &ldquo;Backup now&rdquo; to create the first one.</p>
              ) : (
                <div className="overflow-x-auto border border-[#dfe2ea]">
                  <table className="w-full text-left text-[13px]">
                    <thead className="table-head">
                      <tr>
                        <th className="px-3 py-2.5 font-semibold">File</th>
                        <th className="px-3 py-2.5 font-semibold">Size</th>
                        <th className="px-3 py-2.5 font-semibold">Created</th>
                        <th className="px-3 py-2.5 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {executions.map((ex, i) => (
                        <tr key={ex.uuid || i} className="table-row">
                          <td className="mono max-w-[260px] truncate px-3 py-2.5 text-[#0c1530]">{ex.filename || "backup"}</td>
                          <td className="px-3 py-2.5 text-[#5d657a]">{ex.size ? `${Math.round(Number(ex.size) / 1024)} KB` : "—"}</td>
                          <td className="px-3 py-2.5 text-[#5d657a]">{fmtDateTime(ex.created_at)}</td>
                          <td className="px-3 py-2.5">
                            <span className={ex.status === "success" || ex.status === "finished" ? "badge badge-green" : ex.status === "failed" ? "badge badge-red" : "badge badge-amber"}>{ex.status || "pending"}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
        <p className="text-[12.5px] leading-relaxed text-[#5d657a]">
          Restore is handled by our team during the market test so we can verify your data carefully. Email{" "}
          <a href="mailto:info@tattahtech.com" className="link">
            info@tattahtech.com
          </a>{" "}
          with the database name and backup time within 24 hours of needing a restore.
        </p>
      </section>
    </div>
  );
}
