"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmModal } from "@/components/ConfirmModal";
import { EnvVarsEditor } from "@/components/EnvVarsEditor";
import { Spinner } from "@/components/Spinner";
import {
  ENV_SCOPES,
  envKeyError,
  envRowsPayload,
  scopeFromBuildTime,
  scopeLabel,
  scopeIsBuild,
  type EnvRow,
} from "@/lib/env-vars";

type SavedEnv = { key: string; value: string; buildTime: boolean };

export function EnvManager({ appId, envs }: { appId: string; envs: SavedEnv[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  const [drafts, setDrafts] = useState<EnvRow[]>([]);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editValue, setEditValue] = useState("");
  const [editScope, setEditScope] = useState("runtime");
  const [editRevealed, setEditRevealed] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const busy = pending || removing || savingEdit;
  const validDraftCount = drafts.filter((r) => r.key.trim()).length;

  function fail(message: string) {
    setNotice(null);
    setError(message);
  }

  async function addDrafts(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const { envs: toSave, error: validationError } = envRowsPayload(drafts);
    if (validationError) {
      fail(validationError);
      return;
    }
    if (!toSave.length) {
      fail("Add at least one variable first.");
      return;
    }
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/apps/${appId}/envs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ envs: toSave }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        fail(data.error || "Could not save variables. Try again.");
        setPending(false);
        return;
      }
      setDrafts([]);
      setNotice(`${toSave.length} variable${toSave.length === 1 ? "" : "s"} saved. The app is redeploying with the new values.`);
      router.refresh();
    } catch {
      fail("Network error. Check your connection and try again.");
    }
    setPending(false);
  }

  function startEdit(env: SavedEnv) {
    setEditKey(env.key);
    setEditName(env.key);
    setEditValue(env.value);
    setEditScope(scopeFromBuildTime(env.buildTime));
    setEditRevealed(false);
    setError(null);
    setNotice(null);
  }

  function cancelEdit() {
    if (savingEdit) return;
    setEditKey(null);
  }

  async function saveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editKey) return;
    const key = editName.trim();
    if (!key) {
      fail("Give the variable a name.");
      return;
    }
    const keyErr = envKeyError(key);
    if (keyErr) {
      fail(`Variable name "${key}" ${keyErr}`);
      return;
    }
    if (key !== editKey && envs.some((x) => x.key === key)) {
      fail(`A variable named ${key} already exists.`);
      return;
    }
    setSavingEdit(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/apps/${appId}/envs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, value: editValue, isBuild: scopeIsBuild(editScope), originalKey: editKey }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        fail(data.error || "Could not save variable. Try again.");
        setSavingEdit(false);
        return;
      }
      setEditKey(null);
      setNotice(`${key} updated. The app is redeploying with the new value.`);
      router.refresh();
    } catch {
      fail("Network error. Check your connection and try again.");
    }
    setSavingEdit(false);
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
        fail(data.error || "Could not remove variable. Try again.");
        setRemoving(false);
        setConfirmKey(null);
        return;
      }
      if (editKey === key) setEditKey(null);
      setNotice(`${key} removed. The app is redeploying without it.`);
      router.refresh();
    } catch {
      fail("Network error. Check your connection and try again.");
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
                if (editKey === env.key) {
                  return (
                    <tr key={`edit-${env.key}`} className="table-row bg-[#fffaf6]">
                      <td colSpan={4} className="px-3 py-3">
                        <form onSubmit={saveEdit} className="space-y-2">
                          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_160px]">
                            <div>
                              <label className="label" htmlFor="env-edit-key">
                                Key
                              </label>
                              <input
                                id="env-edit-key"
                                className="input mono text-[13px]"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                autoComplete="off"
                                autoCapitalize="characters"
                                spellCheck={false}
                                disabled={savingEdit}
                              />
                            </div>
                            <div>
                              <label className="label" htmlFor="env-edit-value">
                                Value
                              </label>
                              <div className="relative">
                                <input
                                  id="env-edit-value"
                                  type={editRevealed ? "text" : "password"}
                                  className="input mono pr-14 text-[13px]"
                                  value={editValue}
                                  onChange={(e) => setEditValue(e.target.value)}
                                  autoComplete="off"
                                  spellCheck={false}
                                  disabled={savingEdit}
                                />
                                <button
                                  type="button"
                                  onClick={() => setEditRevealed((v) => !v)}
                                  aria-label={editRevealed ? `Hide value of ${env.key}` : `Show value of ${env.key}`}
                                  aria-pressed={editRevealed}
                                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#5d657a] hover:text-[#07080c]"
                                >
                                  {editRevealed ? "Hide" : "Show"}
                                </button>
                              </div>
                            </div>
                            <div>
                              <label className="label" htmlFor="env-edit-scope">
                                Scope
                              </label>
                              <select
                                id="env-edit-scope"
                                className="select text-[12.5px]"
                                value={editScope}
                                onChange={(e) => setEditScope(e.target.value)}
                                disabled={savingEdit}
                              >
                                {ENV_SCOPES.map((s) => (
                                  <option key={s.value} value={s.value}>
                                    {s.label}
                                  </option>
                                ))}
                                {!ENV_SCOPES.some((s) => s.value === editScope) && <option value={editScope}>{scopeLabel(editScope)}</option>}
                              </select>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button type="submit" disabled={savingEdit} className="btn btn-primary btn-sm">
                              {savingEdit ? (
                                <>
                                  <Spinner /> Saving…
                                </>
                              ) : (
                                "Save changes"
                              )}
                            </button>
                            <button type="button" onClick={cancelEdit} disabled={savingEdit} className="btn btn-ghost btn-sm">
                              Cancel
                            </button>
                            <span className="text-[12px] text-[#5d657a]">Saving redeploys the app.</span>
                          </div>
                        </form>
                      </td>
                    </tr>
                  );
                }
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
                    <td className="px-3 py-2.5 text-[12px] text-[#5d657a]">{scopeLabel(scopeFromBuildTime(env.buildTime))}</td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="flex flex-wrap justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(env)}
                          disabled={busy || editKey !== null}
                          className="btn btn-ghost btn-sm"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmKey(env.key)}
                          disabled={busy || editKey !== null}
                          className="btn btn-ghost btn-sm text-[#b91c1c]"
                        >
                          Remove
                        </button>
                      </div>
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

      <form onSubmit={addDrafts} className="space-y-3 border border-[#dfe2ea] bg-[#f8f9fb] p-4">
        <div>
          <div className="text-[13px] font-semibold text-[#07080c]">Add variables</div>
          <p className="mt-0.5 text-[12px] text-[#5d657a]">Add as many as you need, or paste a .env file. Saving redeploys the app once.</p>
        </div>
        <EnvVarsEditor
          rows={drafts}
          onChange={setDrafts}
          idPrefix={`env-add-${appId}`}
          disabled={pending}
          emptyText="No variables staged yet. Use Add variable or paste a .env file."
        />
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" disabled={pending || drafts.length === 0} className="btn btn-primary btn-sm">
            {pending ? (
              <>
                <Spinner /> Saving…
              </>
            ) : validDraftCount > 1 ? (
              `Save ${validDraftCount} variables`
            ) : (
              "Save variable"
            )}
          </button>
          {drafts.length > 0 && (
            <button type="button" onClick={() => setDrafts([])} disabled={pending} className="btn btn-ghost btn-sm">
              Clear
            </button>
          )}
        </div>
      </form>
      <p className="text-[12px] text-[#5d657a]">
        Adding, changing, renaming or removing a variable redeploys the app automatically so changes take effect. Runtime variables are exposed while the app runs; Build + runtime variables are also available during the build.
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
