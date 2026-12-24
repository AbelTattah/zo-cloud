"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function DomainManager({ appId, domains, baseDomain }: { appId: string; domains: string[]; baseDomain: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setPending(true);
    setError(null);
    const res = await fetch(`/api/apps/${appId}/domains`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domain: fd.get("domain") }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setPending(false);
    if (!res.ok) {
      setError(data.error || "Could not add domain");
      return;
    }
    form.reset();
    router.refresh();
  }

  async function remove(domain: string) {
    if (!window.confirm(`Remove ${domain}?`)) return;
    setError(null);
    const res = await fetch(`/api/apps/${appId}/domains?domain=${encodeURIComponent(domain)}`, { method: "DELETE" });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(data.error || "Could not remove domain");
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-[13px] leading-relaxed text-[#a9b6d0]">
        To point your own domain here, add a <span className="font-semibold text-white">CNAME</span> record to{" "}
        <span className="mono text-[#dbe6fb]">{domains[0] ? `${domains[0]}.${baseDomain}` : `your-app.${baseDomain}`}</span> (or an A record to{" "}
        <span className="mono text-[#dbe6fb]">184.196.254.1</span>). HTTPS is issued automatically once DNS resolves. Then add the domain below.
      </div>
      {error && <div className="error-box">{error}</div>}
      {domains.length ? (
        <ul className="space-y-2">
          {domains.map((d) => (
            <li key={d} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 px-3 py-2.5">
              <span className="mono text-[13px] text-[#dbe6fb]">{d}</span>
              <button type="button" onClick={() => remove(d)} className="btn btn-ghost btn-sm text-[#fca5a5]">
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13.5px] text-[#94a3bd]">No custom domains yet.</p>
      )}
      <form onSubmit={add} className="flex flex-col gap-2 sm:flex-row">
        <input name="domain" required className="input mono text-[13px]" placeholder="www.myshop.com" />
        <button type="submit" disabled={pending} className="btn btn-primary shrink-0">
          {pending ? "Adding…" : "Add domain"}
        </button>
      </form>
    </div>
  );
}
