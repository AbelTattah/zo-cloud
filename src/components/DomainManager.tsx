"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmModal } from "@/components/ConfirmModal";
import { Spinner } from "@/components/Spinner";

export function DomainManager({ appId, domains, baseDomain }: { appId: string; domains: string[]; baseDomain: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmDomain, setConfirmDomain] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const domain = String(fd.get("domain") ?? "").trim().toLowerCase();
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/apps/${appId}/domains`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not add domain. Try again.");
        setPending(false);
        return;
      }
      form.reset();
      setNotice(`${domain} added. HTTPS is issued automatically once DNS points here.`);
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
    }
    setPending(false);
  }

  async function remove() {
    if (!confirmDomain) return;
    const domain = confirmDomain;
    setRemoving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/apps/${appId}/domains?domain=${encodeURIComponent(domain)}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not remove domain. Try again.");
        setRemoving(false);
        setConfirmDomain(null);
        return;
      }
      setNotice(`${domain} removed.`);
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
    }
    setRemoving(false);
    setConfirmDomain(null);
  }

  return (
    <div className="space-y-4">
      <div className="info-box">
        To point your own domain here, add a <span className="font-semibold text-[#07080c]">CNAME</span> record to{" "}
        <span className="mono text-[#0c1530]">{domains[0] ? `${domains[0]}.${baseDomain}` : `your-app.${baseDomain}`}</span> (or an A record to{" "}
        <span className="mono text-[#0c1530]">184.196.254.1</span>). HTTPS is issued automatically once DNS resolves. Then add the domain below.
      </div>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="ok-box" role="status">
          {notice}
        </div>
      )}
      {domains.length ? (
        <ul className="space-y-2">
          {domains.map((d) => (
            <li key={d} className="flex items-center justify-between gap-3 border border-[#dfe2ea] bg-white px-3 py-2.5">
              <span className="mono min-w-0 break-all text-[13px] text-[#0c1530]">{d}</span>
              <button type="button" onClick={() => setConfirmDomain(d)} className="btn btn-ghost btn-sm shrink-0 text-[#b91c1c]">
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13.5px] text-[#5d657a]">No custom domains yet.</p>
      )}
      <form onSubmit={add} className="flex flex-col gap-2 sm:flex-row">
        <input name="domain" required className="input mono text-[13px]" placeholder="www.myshop.com" aria-label="Custom domain" autoCapitalize="none" spellCheck={false} />
        <button type="submit" disabled={pending} className="btn btn-primary shrink-0">
          {pending ? (
            <>
              <Spinner /> Adding…
            </>
          ) : (
            "Add domain"
          )}
        </button>
      </form>

      <ConfirmModal
        open={Boolean(confirmDomain)}
        title="Remove custom domain?"
        description={confirmDomain ? `Remove ${confirmDomain} from this app? Visitors will no longer reach the app on that domain.` : undefined}
        confirmLabel="Remove domain"
        pendingLabel="Removing…"
        danger
        pending={removing}
        onCancel={() => !removing && setConfirmDomain(null)}
        onConfirm={remove}
      />
    </div>
  );
}
