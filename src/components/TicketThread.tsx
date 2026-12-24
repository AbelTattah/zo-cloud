"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/Spinner";
import { TICKET_STATUSES, statusLabel } from "@/lib/support";

export interface ThreadMessage {
  id: string;
  role: "user" | "admin" | "system";
  author: string;
  body: string;
  when: string;
}

export function TicketThread({
  ticketId,
  messages,
  staff,
  status,
}: {
  ticketId: string;
  messages: ThreadMessage[];
  staff: boolean;
  status: string;
}) {
  const router = useRouter();
  const [reply, setReply] = useState("");
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [currentStatus, setCurrentStatus] = useState(status);
  const [statusPending, setStatusPending] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    setCurrentStatus(status);
  }, [status]);

  async function sendReply(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!reply.trim()) return;
    setPending(true);
    setErr(null);
    try {
      const res = await fetch(`/api/support/tickets/${ticketId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: reply }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; status?: string };
      if (!res.ok) {
        setErr(data.error || "Could not send the reply. Try again.");
        setPending(false);
        return;
      }
      setReply("");
      if (data.status) setCurrentStatus(data.status);
      router.refresh();
    } catch {
      setErr("Network error. Check your connection and try again.");
    }
    setPending(false);
  }

  async function saveStatus() {
    setStatusPending(true);
    setStatusMsg(null);
    setErr(null);
    try {
      const res = await fetch(`/api/support/tickets/${ticketId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: currentStatus }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setErr(data.error || "Could not update the status.");
        setStatusPending(false);
        return;
      }
      setStatusMsg("Status updated.");
      router.refresh();
    } catch {
      setErr("Network error. Check your connection and try again.");
    }
    setStatusPending(false);
  }

  const closed = currentStatus === "closed";

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`px-4 py-3.5 ${m.role === "admin" ? "border border-[#dfe2ea] border-l-2 border-l-[#ff6922] bg-[#fff1e8]" : "border border-[#dfe2ea] bg-white"}`}
          >
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-semibold text-[#07080c]">{m.role === "admin" ? "Tattah Cloud Support" : m.author}</span>
                {m.role === "admin" && <span className="badge badge-orange">Support</span>}
              </div>
              <span className="text-[11.5px] text-[#5d657a]">{m.when}</span>
            </div>
            <div className="whitespace-pre-wrap break-words text-[13.5px] leading-relaxed text-[#3f4760]">{m.body}</div>
          </div>
        ))}
        {messages.length === 0 && <div className="text-[13px] text-[#5d657a]">No messages yet.</div>}
      </div>

      {err && <div className="error-box" role="alert">{err}</div>}
      {statusMsg && <div className="ok-box" role="status">{statusMsg}</div>}

      {(!closed || staff) ? (
        <form onSubmit={sendReply} className="card space-y-3">
          <label className="label" htmlFor="ticket-reply">{staff ? "Reply to customer" : "Add a reply"}</label>
          <textarea
            id="ticket-reply"
            className="textarea font-sans text-[13.5px] leading-relaxed"
            rows={4}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder={staff ? "Your reply is emailed to the customer and sets the ticket to waiting on them." : "Add more details or answer support's questions."}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[12px] text-[#5d657a]">Plain text. Never paste secrets or passwords.</span>
            <button type="submit" disabled={pending || !reply.trim()} className="btn btn-primary btn-sm">
              {pending ? (<><Spinner /> Sending…</>) : "Send reply"}
            </button>
          </div>
        </form>
      ) : (
        <div className="info-box text-[13px]">This ticket is closed. Open a new ticket if you need more help.</div>
      )}

      {staff && (
        <div className="card space-y-3">
          <div className="label">Ticket status</div>
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Ticket status" className="select max-w-[220px]" value={currentStatus} onChange={(e) => setCurrentStatus(e.target.value)}>
              {TICKET_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>{statusLabel(s.value, staff)}</option>
              ))}
            </select>
            <button type="button" disabled={statusPending || currentStatus === status} onClick={saveStatus} className="btn btn-sm">
              {statusPending ? (<><Spinner /> Saving…</>) : "Update status"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
