import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminNav } from "@/components/AdminNav";
import { Logo } from "@/components/Logo";
import { TicketThread, type ThreadMessage } from "@/components/TicketThread";
import { requireAdmin } from "@/lib/auth";
import { one, query } from "@/lib/db";
import { categoryLabel, priorityBadge, priorityLabel, statusBadge, statusLabel } from "@/lib/support";
import type { SupportMessageRow, SupportTicketRow } from "@/lib/types";
import { fmtDateTime } from "@/lib/ui";

export const dynamic = "force-dynamic";

export default async function AdminTicketPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const ticket = await one<SupportTicketRow & { workspace_name: string; requester_email: string | null; requester_name: string | null }>(
    `SELECT t.*, w.name AS workspace_name, u.email AS requester_email, u.name AS requester_name
       FROM support_tickets t
       JOIN workspaces w ON w.id = t.workspace_id
       LEFT JOIN users u ON u.id = t.user_id
      WHERE t.id = $1`,
    [id],
  ).catch(() => null);
  if (!ticket) notFound();

  const rows = await query<SupportMessageRow>("SELECT * FROM support_messages WHERE ticket_id = $1 ORDER BY created_at ASC, id ASC", [ticket.id]);
  const messages: ThreadMessage[] = rows.map((m) => ({
    id: m.id,
    role: m.author_role,
    author: m.author_name || (m.author_role === "admin" ? "Tattah Cloud Support" : "Customer"),
    body: m.body,
    when: fmtDateTime(m.created_at),
  }));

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
      <main className="container-x max-w-[900px] space-y-6 py-8">
        <div>
          <Link href="/admin/support" className="link text-[13px]">← All tickets</Link>
          <h1 className="mt-2 font-display text-[26px] font-bold leading-tight tracking-[-0.025em] text-[#07080c]">{ticket.subject}</h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[12.5px] text-[#5d657a]">
            <span className={statusBadge(ticket.status)}>{statusLabel(ticket.status, true)}</span>
            <span className={priorityBadge(ticket.priority)}>{priorityLabel(ticket.priority)} priority</span>
            <span>{categoryLabel(ticket.category)}</span>
          </div>
        </div>

        <section className="card grid gap-3 text-[13px] sm:grid-cols-2 lg:grid-cols-4">
          <div className="subcard p-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Workspace</div>
            <div className="mt-1 font-medium text-[#07080c]">{ticket.workspace_name}</div>
          </div>
          <div className="subcard p-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Requester</div>
            {ticket.user_id ? (
              <Link href={`/admin/users/${ticket.user_id}`} className="mt-1 block truncate font-medium text-[#07080c] underline-offset-2 hover:text-[#c2410c] hover:underline">
                {ticket.requester_name || ticket.requester_email || "View user"}
              </Link>
            ) : (
              <div className="mt-1 truncate font-medium text-[#07080c]">{ticket.requester_name || "—"}</div>
            )}
            <div className="truncate text-[12px] text-[#5d657a]">{ticket.requester_email || "—"}</div>
          </div>
          <div className="subcard p-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Opened</div>
            <div className="mt-1 font-medium text-[#07080c]">{fmtDateTime(ticket.created_at)}</div>
          </div>
          <div className="subcard p-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Last update</div>
            <div className="mt-1 font-medium text-[#07080c]">{fmtDateTime(ticket.updated_at)}</div>
          </div>
        </section>

        <TicketThread ticketId={ticket.id} messages={messages} staff status={ticket.status} />
      </main>
    </div>
  );
}
