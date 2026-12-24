"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/Spinner";
import { TICKET_CATEGORIES, TICKET_PRIORITIES } from "@/lib/support";

export function NewTicketForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setPending(true);
    setErr(null);
    try {
      const res = await fetch("/api/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: fd.get("subject"),
          category: fd.get("category"),
          priority: fd.get("priority"),
          message: fd.get("message"),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; redirect?: string };
      if (!res.ok || !data.redirect) {
        setErr(data.error || "Could not open the ticket. Try again.");
        setPending(false);
        return;
      }
      router.replace(data.redirect);
      router.refresh();
    } catch {
      setErr("Network error. Check your connection and try again.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3.5">
      {err && <div className="error-box" role="alert">{err}</div>}
      <div>
        <label className="label" htmlFor="ticket-subject">Subject</label>
        <input id="ticket-subject" name="subject" required minLength={3} maxLength={160} className="input" placeholder="e.g. Build failing on my Next.js app" />
      </div>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="ticket-category">Topic</label>
          <select id="ticket-category" name="category" className="select" defaultValue="general">
            {TICKET_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="ticket-priority">Priority</label>
          <select id="ticket-priority" name="priority" className="select" defaultValue="normal">
            {TICKET_PRIORITIES.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="ticket-message">How can we help?</label>
        <textarea id="ticket-message" name="message" required rows={5} maxLength={8000} className="textarea font-sans text-[13.5px] leading-relaxed" placeholder="Describe the problem, what you expected and what happened instead. Include app names and any error messages." />
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? (<><Spinner /> Opening ticket…</>) : "Open ticket"}
      </button>
      <p className="text-[12px] text-[#5d657a]">We usually reply within one business day. For urgent outages call 024 825 2770.</p>
    </form>
  );
}
