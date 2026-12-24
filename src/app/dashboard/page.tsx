import Link from "next/link";
import { AutoRefresh } from "@/components/AutoRefresh";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { PLANS } from "@/lib/plans";
import type { AppRow, DatabaseRow } from "@/lib/types";
import { BUSY_STATUSES as BUSY, statusBadge } from "@/lib/ui";
import { countApps, countDatabases, countSeats, getActiveWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

export default async function DashboardHome() {
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) return null;
  const { workspace } = active;
  const plan = PLANS[workspace.plan_code] ?? PLANS.trial;

  const [apps, dbs, appCount, dbCount, seats] = await Promise.all([
    query<AppRow>("SELECT * FROM apps WHERE workspace_id = $1 AND status <> 'deleted' ORDER BY created_at DESC", [workspace.id]),
    query<DatabaseRow>("SELECT * FROM databases WHERE workspace_id = $1 AND status <> 'deleted' ORDER BY created_at DESC LIMIT 3", [workspace.id]),
    countApps(workspace.id),
    countDatabases(workspace.id),
    countSeats(workspace.id),
  ]);
  const busy = apps.some((a) => BUSY.has(a.status)) || dbs.some((d) => BUSY.has(d.status));

  const stats = [
    { label: "Apps", value: `${appCount} / ${plan.apps}`, href: "/dashboard/apps/new", cta: "New app" },
    { label: "Databases", value: `${dbCount} / ${plan.databases}`, href: "/dashboard/databases", cta: "Databases" },
    { label: "Team seats", value: `${seats} / ${plan.seats}`, href: "/dashboard/team", cta: "Team" },
    { label: "Plan", value: plan.name, href: "/dashboard/billing", cta: "Billing" },
  ];

  return (
    <div className="space-y-8">
      {busy && <AutoRefresh intervalMs={4000} />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="card card-tight hover-card">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">{s.label}</div>
            <div className="mt-1.5 font-display text-[24px] font-bold leading-none tracking-tight text-[#07080c]">{s.value}</div>
            <Link href={s.href} className="link mt-3 inline-block text-[12.5px]">
              {s.cta}
            </Link>
          </div>
        ))}
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-[19px] font-bold tracking-tight text-[#07080c]">Your apps</h2>
          <Link href="/dashboard/apps/new" className="btn btn-primary btn-sm">
            + New app
          </Link>
        </div>

        {apps.length === 0 ? (
          <div className="card py-10 text-center">
            <div className="font-display text-[18px] font-bold text-[#07080c]">Deploy your first app</div>
            <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-[#5d657a]">
              Connect a GitHub repo, pick a branch, and Tattah Cloud builds it, deploys it and gives you a live HTTPS URL on{" "}
              <span className="mono text-[#c2410c]">*.apps</span>.
            </p>
            <Link href="/dashboard/apps/new" className="btn btn-primary mt-5">
              Create your first app
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {apps.map((app) => {
              const badge = statusBadge(app.status);
              return (
                <Link key={app.id} href={`/dashboard/apps/${app.id}`} className="card hover-card block">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate font-display text-[16px] font-bold text-[#07080c]">{app.name}</div>
                      <div className="mt-0.5 truncate text-[12.5px] text-[#5d657a]">
                        {app.repo_url.replace(/^https?:\/\/(www\.)?github\.com\//, "").replace(/\.git$/, "")} · {app.branch}
                      </div>
                    </div>
                    <span className={badge.cls}>{badge.label}</span>
                  </div>
                  {app.url && <div className="mono mt-3 truncate text-[12.5px] text-[#c2410c]">{app.url}</div>}
                  {app.status === "failed" && app.last_error && <div className="mt-2 line-clamp-2 text-[12px] text-[#b91c1c]">{app.last_error}</div>}
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {dbs.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-[19px] font-bold tracking-tight text-[#07080c]">Databases</h2>
            <Link href="/dashboard/databases" className="link text-[13px]">
              View all
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {dbs.map((db) => {
              const badge = statusBadge(db.status);
              return (
                <Link key={db.id} href={`/dashboard/databases/${db.id}`} className="card card-tight hover-card block">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-display text-[14.5px] font-bold text-[#07080c]">{db.name}</span>
                    <span className={badge.cls}>{badge.label}</span>
                  </div>
                  <div className="mt-1 text-[12px] text-[#5d657a]">PostgreSQL</div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
