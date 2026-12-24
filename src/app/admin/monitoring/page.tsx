import Link from "next/link";
import { AdminNav } from "@/components/AdminNav";
import { Logo } from "@/components/Logo";
import { RefreshButton } from "@/components/RefreshButton";
import { requireAdmin } from "@/lib/auth";
import { one, query } from "@/lib/db";
import { getPlatformStatus } from "@/lib/status";
import { fmtDateTime } from "@/lib/ui";

export const dynamic = "force-dynamic";

function ageText(iso: string | null): string {
  if (!iso) return "—";
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 60_000) return `${Math.max(0, Math.round(ms / 1000))}s ago`;
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)}m ago`;
  if (ms < 86_400_000) return `${Math.round(ms / 3_600_000)}h ago`;
  return `${Math.round(ms / 86_400_000)}d ago`;
}

function CountChips({ rows, empty }: { rows: { label: string; n: number }[]; empty: string }) {
  if (rows.length === 0) return <span className="text-[12.5px] text-[#5d657a]">{empty}</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {rows.map((r) => (
        <span key={r.label} className="badge">
          {r.label} · {r.n}
        </span>
      ))}
    </div>
  );
}

export default async function AdminMonitoringPage() {
  await requireAdmin();
  const [status, jobCounts, oldestPending, failedJobs, processingJobs, appsBy, dbsBy, wsBy, tickets, failedPayments] = await Promise.all([
    getPlatformStatus(),
    query<{ status: string; n: number }>("SELECT status, count(*)::int AS n FROM jobs GROUP BY status"),
    one<{ oldest: string | null }>("SELECT min(run_at)::text AS oldest FROM jobs WHERE status = 'pending'"),
    query<{ kind: string; attempts: number; max_attempts: number; last_error: string | null; updated_at: string }>(
      "SELECT kind, attempts, max_attempts, last_error, updated_at FROM jobs WHERE status = 'failed' ORDER BY updated_at DESC LIMIT 8",
    ),
    query<{ kind: string; attempts: number; locked_at: string | null }>(
      "SELECT kind, attempts, locked_at FROM jobs WHERE status = 'processing' ORDER BY locked_at ASC LIMIT 10",
    ),
    query<{ status: string; n: number }>("SELECT status, count(*)::int AS n FROM apps WHERE status <> 'deleted' GROUP BY status ORDER BY n DESC"),
    query<{ status: string; n: number }>("SELECT status, count(*)::int AS n FROM databases GROUP BY status ORDER BY n DESC"),
    query<{ subscription_status: string; n: number }>("SELECT subscription_status, count(*)::int AS n FROM workspaces GROUP BY subscription_status ORDER BY n DESC"),
    one<{ open_tickets: number; total_tickets: number }>(
      "SELECT count(*) FILTER (WHERE status IN ('open','pending'))::int AS open_tickets, count(*)::int AS total_tickets FROM support_tickets",
    ),
    one<{ n: number }>("SELECT count(*)::int AS n FROM payments WHERE status <> 'success' AND created_at > now() - interval '7 days'"),
  ]);

  const jobCount = (s: string) => jobCounts.find((j) => j.status === s)?.n ?? 0;
  const db = await one<{ size: string }>("SELECT pg_size_pretty(pg_database_size(current_database())) AS size").catch(() => null);
  const openTickets = tickets?.open_tickets ?? 0;
  const totalTickets = tickets?.total_tickets ?? 0;

  return (
    <div className="min-h-screen bg-[#f4f5f8] text-[#0c1530]">
      <header className="border-b border-[#dfe2ea] bg-white">
        <div className="container-x flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link href="/" aria-label="Tattah Cloud home"><Logo className="h-10 w-auto" /></Link>
            <AdminNav />
          </div>
          <div className="flex items-center gap-2">
            <span className="badge badge-orange">Admin</span>
            <Link href="/dashboard" className="btn btn-sm">Dashboard</Link>
          </div>
        </div>
      </header>
      <main className="container-x max-w-[1150px] space-y-6 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-[28px] font-bold tracking-[-0.025em] text-[#07080c]">Monitoring</h1>
            <p className="mt-1 text-[13.5px] text-[#5d657a]">Live health of the platform, queue, and hosted resources. Refreshing reloads these checks.</p>
          </div>
          <div className="flex items-center gap-2">
            <RefreshButton />
            <Link href="/status" className="btn btn-sm">Public status page</Link>
          </div>
        </div>

        <section className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[18px] font-bold text-[#07080c]">Service health</h2>
            <span className={`badge ${status.ok ? "badge-green" : "badge-red"}`}>{status.ok ? "All systems operational" : "Degraded"}</span>
          </div>
          <div className="divide-y divide-[#dfe2ea] border border-[#dfe2ea]">
            {status.components.map((c) => (
              <div key={c.name} className="flex items-center justify-between gap-3 bg-white px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className={`h-2 w-2 shrink-0 ${c.ok ? "bg-[#0f9d6e]" : "bg-[#dc2626]"}`} />
                  <span className="text-[13.5px] font-semibold text-[#07080c]">{c.name}</span>
                </div>
                <span className={`text-[12.5px] ${c.ok ? "text-[#0b6b4f]" : "text-[#b91c1c]"}`}>{c.detail}</span>
              </div>
            ))}
          </div>
          <p className="text-[12px] text-[#5d657a]">
            Checked {fmtDateTime(status.checkedAt)}{db ? ` · Platform database ${db.size}` : ""}
          </p>
        </section>

        <div className="grid gap-5 lg:grid-cols-2">
          <section className="card space-y-4">
            <h2 className="font-display text-[18px] font-bold text-[#07080c]">Background queue</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Pending", value: jobCount("pending"), tone: jobCount("pending") > 0 ? "text-[#b45309]" : "text-[#07080c]" },
                { label: "Processing", value: jobCount("processing"), tone: "text-[#07080c]" },
                { label: "Failed", value: jobCount("failed"), tone: jobCount("failed") > 0 ? "text-[#b91c1c]" : "text-[#07080c]" },
                { label: "Done", value: jobCount("done"), tone: "text-[#0b6b4f]" },
              ].map((s) => (
                <div key={s.label} className="subcard p-3">
                  <div className="text-[11px] font-semibold text-[#5d657a]">{s.label}</div>
                  <div className={`mt-1 font-display text-[24px] font-bold ${s.tone}`}>{s.value}</div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#5d657a]">
              <span>Oldest pending job: {oldestPending?.oldest ? `${ageText(oldestPending.oldest)} (${fmtDateTime(oldestPending.oldest)})` : "none"}</span>
              <span>Worker runs jobs every few seconds.</span>
            </div>
            {processingJobs.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Processing now</div>
                {processingJobs.map((j, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 border border-[#dfe2ea] bg-[#f8f9fb] px-3 py-2 text-[12.5px]">
                    <span className="mono text-[#0c1530]">{j.kind}</span>
                    <span className="text-[#5d657a]">attempt {j.attempts} · locked {ageText(j.locked_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card space-y-4">
            <h2 className="font-display text-[18px] font-bold text-[#07080c]">Failed jobs</h2>
            {failedJobs.length === 0 ? (
              <p className="text-[13px] text-[#5d657a]">No failed jobs. Anything that exhausts its retries will show up here with the last error.</p>
            ) : (
              <div className="space-y-2">
                {failedJobs.map((j, i) => (
                  <div key={i} className="border border-[#dfe2ea] border-l-2 border-l-[#dc2626] bg-[#f8f9fb] px-3 py-2 text-[12.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="mono text-[#0c1530]">{j.kind}</span>
                      <span className="text-[11.5px] text-[#5d657a]">{j.attempts}/{j.max_attempts} attempts · {fmtDateTime(j.updated_at)}</span>
                    </div>
                    {j.last_error && <div className="mt-1 line-clamp-2 break-words text-[11.5px] text-[#b91c1c]">{j.last_error}</div>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="card space-y-4">
          <h2 className="font-display text-[18px] font-bold text-[#07080c]">Platform resources</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="subcard space-y-2">
              <div className="text-[12px] font-semibold text-[#5d657a]">Apps</div>
              <CountChips rows={appsBy.map((a) => ({ label: a.status, n: a.n }))} empty="No apps yet" />
            </div>
            <div className="subcard space-y-2">
              <div className="text-[12px] font-semibold text-[#5d657a]">Databases</div>
              <CountChips rows={dbsBy.map((d) => ({ label: d.status, n: d.n }))} empty="No databases yet" />
            </div>
            <div className="subcard space-y-2">
              <div className="text-[12px] font-semibold text-[#5d657a]">Workspaces</div>
              <CountChips rows={wsBy.map((w) => ({ label: w.subscription_status, n: w.n }))} empty="No workspaces yet" />
            </div>
            <div className="subcard space-y-2">
              <div className="text-[12px] font-semibold text-[#5d657a]">Support</div>
              <div className="text-[13px] text-[#0c1530]">
                <span className="font-semibold">{openTickets}</span> open · <span className="font-semibold">{totalTickets}</span> total
              </div>
              <Link href="/admin/support" className="text-[12.5px] font-semibold text-[#c2410c] underline-offset-2 hover:underline">Open support queue →</Link>
            </div>
            <div className="subcard space-y-2">
              <div className="text-[12px] font-semibold text-[#5d657a]">Payments (last 7 days)</div>
              <div className="text-[13px] text-[#0c1530]">
                <span className={`font-semibold ${(failedPayments?.n ?? 0) > 0 ? "text-[#b91c1c]" : ""}`}>{failedPayments?.n ?? 0}</span> unsuccessful payment attempts
              </div>
            </div>
            <div className="subcard space-y-2">
              <div className="text-[12px] font-semibold text-[#5d657a]">Automation</div>
              <div className="text-[13px] text-[#0c1530]">Reconciler every minute · usage snapshots every 5 minutes</div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
