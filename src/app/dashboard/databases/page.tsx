import Link from "next/link";
import { AutoRefresh } from "@/components/AutoRefresh";
import { NewDatabaseForm } from "@/components/NewDatabaseForm";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import type { DatabaseRow } from "@/lib/types";
import { BUSY_STATUSES, statusBadge } from "@/lib/ui";
import { countDatabases, getActiveWorkspace, isUsableWorkspace, planFor, subscriptionBlocker } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

export default async function DatabasesPage() {
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) return null;
  const { workspace, role } = active;
  const plan = planFor(workspace);
  const canManage = role === "owner" || role === "admin";
  const usable = isUsableWorkspace(workspace);
  const dbs = await query<DatabaseRow>("SELECT * FROM databases WHERE workspace_id = $1 AND status <> 'deleted' ORDER BY created_at DESC", [workspace.id]);
  const count = await countDatabases(workspace.id);
  const busy = dbs.some((d) => BUSY_STATUSES.has(d.status));

  let disabledReason: string | undefined;
  if (!canManage) disabledReason = "Only workspace owners and admins can create databases.";
  else if (!usable) disabledReason = subscriptionBlocker(workspace) ?? undefined;
  else if (plan.databases === 0) disabledReason = "Managed databases start on the Starter plan. Upgrade to create one.";
  else if (count >= plan.databases) disabledReason = `Your ${plan.name} plan includes ${plan.databases} managed database${plan.databases === 1 ? "" : "s"}. Upgrade for more.`;

  return (
    <div className="space-y-6">
      {busy && <AutoRefresh intervalMs={4000} />}
      <div>
        <h2 className="font-display text-[26px] font-bold tracking-[-0.025em] text-[#07080c]">Databases</h2>
        <p className="mt-1 text-[14px] text-[#5d657a]">
          One-click PostgreSQL on the same private network as your apps. {plan.name} plan: {count}/{plan.databases} used.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_0.9fr]">
        <div className="space-y-3">
          {dbs.length === 0 ? (
            <div className="card text-center">
              <div className="font-display text-[18px] font-bold text-[#07080c]">No databases yet</div>
              <p className="mx-auto mt-2 max-w-md text-[13.5px] text-[#5d657a]">
                Create a managed Postgres database and copy its internal connection string into your app&apos;s environment variables.
              </p>
            </div>
          ) : (
            dbs.map((db) => {
              const badge = statusBadge(db.status);
              return (
                <Link key={db.id} href={`/dashboard/databases/${db.id}`} className="card hover-card block">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="font-display text-[16px] font-bold text-[#07080c]">{db.name}</div>
                      <div className="mt-0.5 text-[12.5px] text-[#5d657a]">PostgreSQL · created {new Date(db.created_at).toLocaleDateString()}</div>
                    </div>
                    <span className={badge.cls}>{badge.label}</span>
                  </div>
                </Link>
              );
            })
          )}
        </div>
        <div>
          <NewDatabaseForm disabled={Boolean(disabledReason)} disabledReason={disabledReason} />
        </div>
      </div>
    </div>
  );
}
