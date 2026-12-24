"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmModal } from "@/components/ConfirmModal";
import { Spinner } from "@/components/Spinner";

export function EnvManager({ appId, envs }: { appId: string; envs: { key: string; value: string; buildTime: boolean }[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const key = String(fd.get("key") ?? "").trim();
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/apps/${appId}/envs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, value: fd.get("value"), isBuild: fd.get("buildTime") === "on" }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not save variable. Try again.");
        setPending(false);
        return;
      }
      form.reset();
      setNotice(`${key} saved. The app is redeploying with the new value.`);
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
    }
    setPending(false);
  }

  async function remove() {
    if (!confirmKey) return;
    const key = confirmKey;
    setRemoving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/apps/${appId}/envs?key=${encodeURIComponent(key)}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not remove variable. Try again.");
        setRemoving(false);
        setConfirmKey(null);
        return;
      }
      setNotice(`${key} removed. The app is redeploying without it.`);
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
    }
    setRemoving(false);
    setConfirmKey(null);
  }

  function toggle(key: string) {
    setRevealed((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <div className="space-y-4">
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
      {envs.length ? (
        <div className="overflow-x-auto border border-[#dfe2ea]">
          <table className="w-full text-left text-[13px]">
            <thead className="table-head">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Key</th>
                <th className="px-3 py-2.5 font-semibold">Value</th>
                <th className="px-3 py-2.5 font-semibold">Scope</th>
                <th className="px-3 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {envs.map((env) => {
                const shown = Boolean(revealed[env.key]);
                return (
                  <tr key={env.key} className="table-row">
                    <td className="mono px-3 py-2.5 font-semibold text-[#0c1530]">{env.key}</td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggle(env.key)}
                        aria-label={shown ? `Hide value of ${env.key}` : `Show value of ${env.key}`}
                        aria-pressed={shown}
                        className="group inline-flex max-w-[340px] items-center gap-2 text-left"
                      >
                        {shown ? (
                          <span className="mono break-all text-[12.5px] text-[#0c1530]">{env.value || <span className="text-[#5d657a]">(empty)</span>}</span>
                        ) : (
                          <span className="mono tracking-[0.14em] text-[#5d657a]">••••••••</span>
                        )}
                        <span className="shrink-0 text-[11px] font-semibold text-[#5d657a] underline-offset-2 group-hover:text-[#07080c] group-hover:underline">
                          {shown ? "Hide" : "Show"}
                        </span>
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-[12px] text-[#5d657a]">{env.buildTime ? "Build + runtime" : "Runtime"}</td>
                    <td className="px-3 py-2.5 text-right">
                      <button type="button" onClick={() => setConfirmKey(env.key)} className="btn btn-ghost btn-sm text-[#b91c1c]">
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-[13.5px] text-[#5d657a]">No environment variables yet. Add your first one below.</p>
      )}

      <form onSubmit={add} className="grid gap-3 border border-[#dfe2ea] bg-[#f8f9fb] p-4 sm:grid-cols-[1fr_1.3fr_auto]">
        <div>
          <label className="label" htmlFor="env-key">
            Key
          </label>
          <input id="env-key" name="key" required className="input mono text-[13px]" placeholder="DATABASE_URL" autoCapitalize="characters" autoComplete="off" spellCheck={false} />
        </div>
        <div>
          <label className="label" htmlFor="env-value">
            Value
          </label>
          <input id="env-value" name="value" required type="password" className="input mono text-[13px]" placeholder="Value" autoComplete="off" />
        </div>
        <div className="flex flex-wrap items-end gap-3 sm:pb-0.5">
          <label className="flex h-[41px] items-center gap-1.5 text-[12px] text-[#3f4760]" title="Also expose this variable during the build (npm run build).">
            <input type="checkbox" name="buildTime" className="accent-[#ff6922]" /> Build-time
          </label>
          <button type="submit" disabled={pending} className="btn btn-primary btn-sm">
            {pending ? (
              <>
                <Spinner /> Saving…
              </>
            ) : (
              "Save variable"
            )}
          </button>
        </div>
      </form>
      <p className="text-[12px] text-[#5d657a]">
        Adding, changing or removing a variable redeploys the app automatically so changes take effect. Build-time variables are available during the build; runtime variables are only exposed while the app runs.
      </p>

      <ConfirmModal
        open={Boolean(confirmKey)}
        title="Remove environment variable?"
        description={confirmKey ? `Remove ${confirmKey}? The app will redeploy without it.` : undefined}
        confirmLabel="Remove variable"
        pendingLabel="Removing…"
        danger
        pending={removing}
        onCancel={() => !removing && setConfirmKey(null)}
        onConfirm={remove}
      />
    </div>
  );
}
