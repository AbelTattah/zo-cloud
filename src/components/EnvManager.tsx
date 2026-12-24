"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function EnvManager({ appId, envs }: { appId: string; envs: { key: string; value: string; buildTime: boolean }[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setPending(true);
    setError(null);
    const res = await fetch(`/api/apps/${appId}/envs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: fd.get("key"), value: fd.get("value"), isBuildTime: fd.get("buildTime") === "on" }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setPending(false);
    if (!res.ok) {
      setError(data.error || "Could not save variable");
      return;
    }
    form.reset();
    router.refresh();
  }

  async function remove(key: string) {
    if (!window.confirm(`Remove ${key}?`)) return;
    setError(null);
    const res = await fetch(`/api/apps/${appId}/envs?key=${encodeURIComponent(key)}`, { method: "DELETE" });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(data.error || "Could not remove variable");
      return;
    }
    router.refresh();
  }

  async function reveal(key: string) {
    // values are rendered masked; toggle is handled by browser title
    const el = document.getElementById(`env-${key}`);
    if (el) el.textContent = el.textContent === "••••••••" ? el.dataset.value || "" : "••••••••";
  }

  return (
    <div className="space-y-4">
      {error && <div className="error-box">{error}</div>}
      {envs.length ? (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-white/[0.03] text-[12px] uppercase tracking-wider text-[#7f90ae]">
              <tr>
                <th className="px-3 py-2.5 font-medium">Key</th>
                <th className="px-3 py-2.5 font-medium">Value</th>
                <th className="px-3 py-2.5 font-medium">Scope</th>
                <th className="px-3 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {envs.map((env) => (
                <tr key={env.key} className="border-t border-white/10">
                  <td className="px-3 py-2.5 mono font-medium text-[#dbe6fb]">{env.key}</td>
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => reveal(env.key)}
                      title="Click to show/hide"
                      className="mono max-w-[320px] truncate text-[#a9b6d0] hover:text-white"
                    >
                      <span id={`env-${env.key}`} data-value={env.value}>
                        ••••••••
                      </span>
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-[12px] text-[#94a3bd]">{env.buildTime ? "Build + runtime" : "Runtime"}</td>
                  <td className="px-3 py-2.5 text-right">
                    <button type="button" onClick={() => remove(env.key)} className="btn btn-ghost btn-sm text-[#fca5a5]">
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-[13.5px] text-[#94a3bd]">No environment variables yet.</p>
      )}

      <form onSubmit={add} className="grid gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 sm:grid-cols-[1fr_1.3fr_auto]">
        <input name="key" required className="input mono text-[13px]" placeholder="DATABASE_URL" />
        <input name="value" required type="password" className="input mono text-[13px]" placeholder="value" autoComplete="off" />
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-[12px] text-[#a9b6d0]">
            <input type="checkbox" name="buildTime" className="accent-[#ff6922]" /> Build-time
          </label>
          <button type="submit" disabled={pending} className="btn btn-primary btn-sm">
            {pending ? "Saving…" : "Save variable"}
          </button>
        </div>
      </form>
      <p className="text-[12px] text-[#7f90ae]">Saving or removing a variable redeploys the app automatically so changes take effect.</p>
    </div>
  );
}
