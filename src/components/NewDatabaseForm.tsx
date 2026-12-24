"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/Spinner";

export function NewDatabaseForm({ disabled, disabledReason }: { disabled?: boolean; disabledReason?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setErr(null);
    const fd = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/databases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: fd.get("name") }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; redirect?: string };
      if (!res.ok) {
        setErr(data.error || "Could not create database");
        setPending(false);
        return;
      }
      router.replace(data.redirect || "/dashboard/databases");
      router.refresh();
    } catch {
      setErr("Network error. Check your connection and try again.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-4">
      <div>
        <h2 className="font-display text-[17px] font-bold text-[#07080c]">New PostgreSQL database</h2>
        <p className="mt-1 text-[13px] text-[#5d657a]">A managed Postgres instance on the same private network as your apps. Connection string appears once it is ready.</p>
      </div>
      {err && <div className="error-box" role="alert">{err}</div>}
      {disabled ? (
        <div className="warn-box text-[13px]">{disabledReason || "Managed databases are not available on your current plan."}</div>
      ) : (
        <>
          <div>
            <label className="label" htmlFor="db-name">Database name</label>
            <input id="db-name" name="name" required className="input" placeholder="shop-prod" />
          </div>
          <button type="submit" disabled={pending} className="btn btn-primary">
            {pending ? (<><Spinner /> Creating…</>) : "Create database"}
          </button>
        </>
      )}
    </form>
  );
}
