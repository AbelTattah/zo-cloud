import Link from "next/link";
import { NewTicketForm } from "@/components/NewTicketForm";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { categoryLabel, priorityBadge, priorityLabel, statusBadge, statusLabel } from "@/lib/support";
import type { SupportTicketRow } from "@/lib/types";
import { fmtDateTime } from "@/lib/ui";
import { getActiveWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

export default async function SupportPage() {
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) return null;
  const { workspace } = active;

  const tickets = await query<SupportTicketRow & { message_count: string }>(
    `SELECT t.*, (SELECT count(*)::text FROM support_messages m WHERE m.ticket_id = t.id) AS message_count
       FROM support_tickets t
      WHERE t.workspace_id = $1
      ORDER BY (t.status IN ('resolved', 'closed')) ASC, t.updated_at DESC
      LIMIT 100`,
    [workspace.id],
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-[26px] font-bold tracking-[-0.025em] text-[#07080c]">Support</h2>
        <p className="mt-1 text-[14px] text-[#5d657a]">Open a ticket and talk to the Tattah Cloud team. Replies show up here and by email.</p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="card p-0">
          <div className="flex items-center justify-between border-b border-[#dfe2ea] px-5 py-4">
            <h3 className="font-display text-[17px] font-bold text-[#07080c]">Your tickets</h3>
            <span className="text-[12.5px] text-[#5d657a]">{tickets.length} total</span>
          </div>
          {tickets.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <div className="font-semibold text-[#07080c]">No tickets yet</div>
              <p className="mt-1 text-[13.5px] text-[#5d657a]">Stuck on a deploy, domain or bill? Open a ticket and we&apos;ll get back to you.</p>
            </div>
          ) : (
            <div>
              {tickets.map((t) => (
                <Link
                  key={t.id}
                  href={`/dashboard/support/${t.id}`}
                  className="block border-b border-[#dfe2ea] px-5 py-3.5 transition-colors last:border-0 hover:bg-[#f8f9fb]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#07080c]">{t.subject}</span>
                    <div className="flex items-center gap-1.5">
                      <span className={priorityBadge(t.priority)}>{priorityLabel(t.priority)}</span>
                      <span className={statusBadge(t.status)}>{statusLabel(t.status)}</span>
                    </div>
                  </div>
                  <div className="mt-1.5 text-[12.5px] text-[#5d657a]">
                    {categoryLabel(t.category)} · {t.message_count} message{Number(t.message_count) === 1 ? "" : "s"} · updated {fmtDateTime(t.updated_at)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="card space-y-4">
          <div>
            <h3 className="font-display text-[17px] font-bold text-[#07080c]">Open a new ticket</h3>
            <p className="mt-1 text-[13px] text-[#5d657a]">Share as much detail as you can so we can help faster.</p>
          </div>
          <NewTicketForm />
        </section>
      </div>
    </div>
  );
}
