import Link from "next/link";
import { AdminNav } from "@/components/AdminNav";
import { Logo } from "@/components/Logo";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { TICKET_STATUSES, categoryLabel, priorityBadge, priorityLabel, statusBadge, statusLabel } from "@/lib/support";
import type { SupportTicketRow } from "@/lib/types";
import { fmtDateTime } from "@/lib/ui";

export const dynamic = "force-dynamic";

type AdminTicketRow = SupportTicketRow & {
  workspace_name: string;
  requester_email: string | null;
  requester_name: string | null;
  message_count: string;
};

export default async function AdminSupportPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = TICKET_STATUSES.some((s) => s.value === sp.status) ? (sp.status as string) : "";

  const [counts, tickets] = await Promise.all([
    query<{ status: string; n: number }>("SELECT status, count(*)::int AS n FROM support_tickets GROUP BY status"),
    query<AdminTicketRow>(
      `SELECT t.*, w.name AS workspace_name, u.email AS requester_email, u.name AS requester_name,
              (SELECT count(*)::text FROM support_messages m WHERE m.ticket_id = t.id) AS message_count
         FROM support_tickets t
         JOIN workspaces w ON w.id = t.workspace_id
         LEFT JOIN users u ON u.id = t.user_id
        ${status ? "WHERE t.status = $1" : ""}
        ORDER BY CASE t.status WHEN 'open' THEN 0 WHEN 'pending' THEN 1 WHEN 'resolved' THEN 2 ELSE 3 END, t.updated_at DESC
        LIMIT 200`,
      status ? [status] : [],
    ),
  ]);
  const countFor = (s: string) => counts.find((c) => c.status === s)?.n ?? 0;
  const total = counts.reduce((sum, c) => sum + c.n, 0);

  return (
    <div className="min-h-screen bg-[#f4f5f8] text-[#0c1530]">
      <header className="border-b border-[#dfe2ea] bg-white">
        <div className="container-x flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link href="/"><Logo className="h-10 w-auto" /></Link>
            <AdminNav />
          </div>
          <div className="flex items-center gap-2">
            <span className="badge badge-orange">Admin</span>
            <Link href="/dashboard" className="btn btn-sm">Dashboard</Link>
          </div>
        </div>
      </header>
      <main className="container-x max-w-[1150px] space-y-6 py-8">
        <div>
          <h1 className="font-display text-[28px] font-bold tracking-[-0.025em] text-[#07080c]">Support tickets</h1>
          <p className="mt-1 text-[13.5px] text-[#5d657a]">Tickets opened from customer workspaces. Replies notify the customer by email when mail is configured.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/support" className={`btn btn-sm ${status === "" ? "btn-primary" : ""}`}>
            All ({total})
          </Link>
          {TICKET_STATUSES.map((s) => (
            <Link key={s.value} href={`/admin/support?status=${s.value}`} className={`btn btn-sm ${status === s.value ? "btn-primary" : ""}`}>
              {statusLabel(s.value, true)} ({countFor(s.value)})
            </Link>
          ))}
        </div>

        <section className="card p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="table-head">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Subject</th>
                  <th className="px-3 py-2.5 font-semibold">Workspace</th>
                  <th className="px-3 py-2.5 font-semibold">Requester</th>
                  <th className="px-3 py-2.5 font-semibold">Priority</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 font-semibold">Msgs</th>
                  <th className="px-3 py-2.5 font-semibold">Updated</th>
                  <th className="px-3 py-2.5 font-semibold"></th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t.id} className="table-row">
                    <td className="px-3 py-2.5">
                      <Link href={`/admin/support/${t.id}`} className="font-semibold text-[#07080c] underline-offset-2 hover:text-[#c2410c] hover:underline">
                        {t.subject}
                      </Link>
                      <div className="text-[12px] text-[#5d657a]">{categoryLabel(t.category)}</div>
                    </td>
                    <td className="px-3 py-2.5 text-[#5d657a]">{t.workspace_name}</td>
                    <td className="px-3 py-2.5 text-[#5d657a]">
                      {t.user_id ? (
                        <Link href={`/admin/users/${t.user_id}`} className="block text-[#0c1530] underline-offset-2 hover:text-[#c2410c] hover:underline">
                          {t.requester_name || t.requester_email || "View user"}
                        </Link>
                      ) : (
                        <div className="text-[#0c1530]">{t.requester_name || "—"}</div>
                      )}
                      <div className="text-[12px]">{t.requester_email || "—"}</div>
                    </td>
                    <td className="px-3 py-2.5"><span className={priorityBadge(t.priority)}>{priorityLabel(t.priority)}</span></td>
                    <td className="px-3 py-2.5"><span className={statusBadge(t.status)}>{statusLabel(t.status, true)}</span></td>
                    <td className="px-3 py-2.5 text-[#5d657a]">{t.message_count}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[#5d657a]">{fmtDateTime(t.updated_at)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <Link href={`/admin/support/${t.id}`} className="btn btn-sm">Open</Link>
                    </td>
                  </tr>
                ))}
                {tickets.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-3 py-6 text-[#5d657a]">No tickets{status ? ` with status "${statusLabel(status, true)}"` : ""} yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
