"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ActionButton({
  href,
  method = "POST",
  body,
  label,
  pendingLabel,
  className = "btn",
  confirm,
  title,
  redirectTo,
}: {
  href: string;
  method?: "POST" | "DELETE" | "PUT" | "PATCH";
  body?: Record<string, unknown>;
  label: string;
  pendingLabel?: string;
  className?: string;
  confirm?: string;
  title?: string;
  redirectTo?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (confirm && !window.confirm(confirm)) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch(href, {
        method,
        headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; url?: string; redirect?: string; note?: string };
      if (!res.ok) {
        setError(data.error || "Something went wrong");
        setPending(false);
        return;
      }
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      const target = data.redirect || redirectTo;
      if (target) {
        router.push(target);
        router.refresh();
      } else {
        router.refresh();
      }
    } catch {
      setError("Network error — try again");
    }
    setPending(false);
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" title={title} onClick={run} disabled={pending} className={className}>
        {pending ? pendingLabel || "Working…" : label}
      </button>
      {error && <span className="text-[12px] text-[#fca5a5]">{error}</span>}
    </span>
  );
}
