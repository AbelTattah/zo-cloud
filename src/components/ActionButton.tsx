"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { Spinner } from "@/components/Spinner";

export function ActionButton({
  href,
  method = "POST",
  body,
  label,
  pendingLabel,
  className = "btn",
  confirm,
  confirmTitle,
  confirmLabel,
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
  confirmTitle?: string;
  confirmLabel?: string;
  title?: string;
  redirectTo?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  async function run() {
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
        setError(data.error || "Something went wrong. Try again.");
        setPending(false);
        setAsking(false);
        return;
      }
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      const target = data.redirect || redirectTo;
      if (target) {
        if (method === "DELETE") router.replace(target);
        else router.push(target);
      }
      router.refresh();
      setAsking(false);
    } catch {
      setError("Network error. Check your connection and try again.");
      setAsking(false);
    }
    setPending(false);
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" title={title} onClick={() => (confirm ? setAsking(true) : run())} disabled={pending} className={className}>
        {pending ? (
          <>
            <Spinner /> {pendingLabel || "Working…"}
          </>
        ) : (
          label
        )}
      </button>
      {error && (
        <span role="alert" className="text-[12px] text-[#b91c1c]">
          {error}
        </span>
      )}
      {confirm ? (
        <ConfirmModal
          open={asking}
          title={confirmTitle || "Please confirm"}
          description={confirm}
          confirmLabel={confirmLabel || label}
          pendingLabel={pendingLabel}
          danger={method === "DELETE"}
          pending={pending}
          onCancel={() => setAsking(false)}
          onConfirm={run}
        />
      ) : null}
    </span>
  );
}
