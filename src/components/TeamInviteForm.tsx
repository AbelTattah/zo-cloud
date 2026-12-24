"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/Spinner";

export function TeamInviteForm({ disabled, disabledReason }: { disabled?: boolean; disabledReason?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setPending(true);
    setErr(null);
    setInviteUrl(null);
    try {
      const res = await fetch("/api/team/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: fd.get("email") }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; inviteUrl?: string };
      if (!res.ok) {
        setErr(data.error || "Could not send invite");
        setPending(false);
        return;
      }
      form.reset();
      setInviteUrl(data.inviteUrl || null);
      router.refresh();
    } catch {
      setErr("Network error. Check your connection and try again.");
    }
    setPending(false);
  }

  async function copyInvite() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-3">
      {err && <div className="error-box" role="alert">{err}</div>}
      {disabled ? (
        <div className="warn-box text-[13px]">{disabledReason || "Upgrade your plan to invite teammates."}</div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
          <input name="email" type="email" required className="input" placeholder="teammate@example.com" />
          <button type="submit" disabled={pending} className="btn btn-primary shrink-0">
            {pending ? (<><Spinner /> Inviting…</>) : "Send invite"}
          </button>
        </form>
      )}
      {inviteUrl && (
        <div className="ok-box space-y-2 text-[13px]">
          <div>Invite created. We&apos;ll email it when mail is configured — or share this link directly (valid 7 days):</div>
          <div className="flex items-stretch gap-2">
            <div className="mono min-w-0 flex-1 overflow-x-auto whitespace-nowrap border border-[#cfd4e0] bg-white px-3 py-2 text-[12.5px] text-[#0c1530]">{inviteUrl}</div>
            <button type="button" onClick={copyInvite} className="btn btn-sm shrink-0">
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
