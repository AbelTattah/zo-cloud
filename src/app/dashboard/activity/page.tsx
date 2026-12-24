import { AuditTable } from "@/components/AuditTable";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import type { AuditLogRow } from "@/lib/types";
import { getActiveWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) return null;
  const { workspace } = active;

  const entries = await query<AuditLogRow>(
    "SELECT * FROM audit_logs WHERE workspace_id = $1 ORDER BY created_at DESC, id DESC LIMIT 100",
    [workspace.id],
  );

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h2 className="font-display text-[26px] font-bold tracking-[-0.025em] text-[#07080c]">Activity</h2>
        <p className="mt-1 text-[14px] text-[#5d657a]">Audit trail for this workspace: deploys, env changes, domains, team, billing and support. Showing the latest 100 events.</p>
      </div>
      <section className="card p-0">
        <AuditTable entries={entries} />
      </section>
    </div>
  );
}
