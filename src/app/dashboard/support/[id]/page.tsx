import Link from "next/link";
import { notFound } from "next/navigation";
import { TicketThread, type ThreadMessage } from "@/components/TicketThread";
import { requireUser } from "@/lib/auth";
import { one, query } from "@/lib/db";
import { categoryLabel, priorityBadge, priorityLabel, statusBadge, statusLabel } from "@/lib/support";
import type { SupportMessageRow, SupportTicketRow } from "@/lib/types";
import { fmtDateTime } from "@/lib/ui";
import { getActiveWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

export default async function SupportTicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) return null;
  const { workspace } = active;

  const ticket = await one<SupportTicketRow>("SELECT * FROM support_tickets WHERE id = $1 AND workspace_id = $2", [id, workspace.id]).catch(() => null);
  if (!ticket) notFound();

  const rows = await query<SupportMessageRow>("SELECT * FROM support_messages WHERE ticket_id = $1 ORDER BY created_at ASC, id ASC", [ticket.id]);
  const messages: ThreadMessage[] = rows.map((m) => ({
    id: m.id,
    role: m.author_role,
    author: m.author_name || (m.author_role === "admin" ? "Tattah Cloud Support" : "You"),
    body: m.body,
    when: fmtDateTime(m.created_at),
  }));

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href="/dashboard/support" className="link text-[13px]">
          ← All tickets
        </Link>
        <h2 className="mt-2 font-display text-[24px] font-bold leading-tight tracking-[-0.025em] text-[#07080c]">{ticket.subject}</h2>
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[12.5px] text-[#5d657a]">
          <span className={statusBadge(ticket.status)}>{statusLabel(ticket.status)}</span>
          <span className={priorityBadge(ticket.priority)}>{priorityLabel(ticket.priority)} priority</span>
          <span>{categoryLabel(ticket.category)}</span>
          <span>·</span>
          <span>Opened {fmtDateTime(ticket.created_at)}</span>
        </div>
      </div>

      <TicketThread ticketId={ticket.id} messages={messages} staff={Boolean(user.is_admin)} status={ticket.status} />

      <p className="text-[12.5px] text-[#5d657a]">
        Urgent outage? Email{" "}
        <a href="mailto:info@tattahtech.com" className="link">info@tattahtech.com</a>{" "}
        or call 024 825 2770.
      </p>
    </div>
  );
}
