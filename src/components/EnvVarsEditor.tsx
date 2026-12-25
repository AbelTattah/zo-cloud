"use client";

import { useState } from "react";
import { ENV_SCOPES, newEnvRow, parseEnvText, scopeLabel, type EnvRow } from "@/lib/env-vars";

export function EnvVarsEditor({
  rows,
  onChange,
  idPrefix = "env",
  disabled = false,
  emptyText = "No environment variables yet. Add one, or paste a .env file.",
}: {
  rows: EnvRow[];
  onChange: (rows: EnvRow[]) => void;
  idPrefix?: string;
  disabled?: boolean;
  emptyText?: string;
}) {
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteNote, setPasteNote] = useState<string | null>(null);

  function update(id: string, patch: Partial<Pick<EnvRow, "key" | "value" | "scope">>) {
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function remove(id: string) {
    onChange(rows.filter((r) => r.id !== id));
  }

  function add() {
    onChange([...rows, newEnvRow()]);
  }

  function importPaste() {
    const parsed = parseEnvText(pasteText);
    if (!parsed.rows.length) {
      setPasteNote(parsed.skipped ? `No valid KEY=VALUE lines found (${parsed.skipped} skipped).` : "Paste at least one KEY=VALUE line.");
      return;
    }
    const next = rows.filter((r) => r.key.trim() || r.value !== "");
    const byKey = new Map(next.filter((r) => r.key.trim()).map((r) => [r.key.trim(), r]));
    for (const item of parsed.rows) {
      const existing = byKey.get(item.key);
      if (existing) {
        const merged = { ...existing, value: item.value, scope: item.scope };
        const i = next.findIndex((r) => r.id === existing.id);
        if (i >= 0) next[i] = merged;
        byKey.set(item.key, merged);
      } else {
        const row = newEnvRow(item);
        next.push(row);
        byKey.set(item.key, row);
      }
    }
    onChange(next);
    setPasteText("");
    setPasteNote(`${parsed.rows.length} variable${parsed.rows.length === 1 ? "" : "s"} imported${parsed.skipped ? ` · ${parsed.skipped} line${parsed.skipped === 1 ? "" : "s"} skipped` : ""}.`);
  }

  return (
    <div className="space-y-3">
      {rows.length > 0 ? (
        <div className="space-y-2">
          {rows.map((row, index) => {
            const shown = Boolean(revealed[row.id]);
            const scopeMeta = ENV_SCOPES.find((s) => s.value === row.scope);
            return (
              <div
                key={row.id}
                className="grid gap-2 border border-[#dfe2ea] bg-white p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_160px_auto] sm:items-center"
              >
                <input
                  aria-label={`Variable ${index + 1} name`}
                  className="input mono text-[13px]"
                  placeholder="KEY_NAME"
                  value={row.key}
                  onChange={(e) => update(row.id, { key: e.target.value })}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  disabled={disabled}
                />
                <div className="relative">
                  <input
                    aria-label={`Variable ${index + 1} value`}
                    type={shown ? "text" : "password"}
                    className="input mono pr-14 text-[13px]"
                    placeholder="Value"
                    value={row.value}
                    onChange={(e) => update(row.id, { value: e.target.value })}
                    autoComplete="off"
                    spellCheck={false}
                    disabled={disabled}
                  />
                  <button
                    type="button"
                    onClick={() => setRevealed((prev) => ({ ...prev, [row.id]: !prev[row.id] }))}
                    aria-label={shown ? `Hide value of variable ${index + 1}` : `Show value of variable ${index + 1}`}
                    aria-pressed={shown}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#5d657a] hover:text-[#07080c]"
                  >
                    {shown ? "Hide" : "Show"}
                  </button>
                </div>
                <select
                  aria-label={`Variable ${index + 1} scope`}
                  className="select text-[12.5px]"
                  value={row.scope}
                  onChange={(e) => update(row.id, { scope: e.target.value })}
                  title={scopeMeta?.hint ?? scopeLabel(row.scope)}
                  disabled={disabled}
                >
                  {ENV_SCOPES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                  {!scopeMeta && <option value={row.scope}>{scopeLabel(row.scope)}</option>}
                </select>
                <button type="button" onClick={() => remove(row.id)} disabled={disabled} className="btn btn-ghost btn-sm text-[#b91c1c]">
                  Remove
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="border border-dashed border-[#c9cedb] bg-[#f8f9fb] px-3 py-3 text-[13px] text-[#5d657a]">{emptyText}</p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={add} disabled={disabled} className="btn btn-sm">
          + Add variable
        </button>
        <button
          type="button"
          onClick={() => {
            setPasteOpen((v) => !v);
            setPasteNote(null);
          }}
          aria-expanded={pasteOpen}
          disabled={disabled}
          className="btn btn-sm btn-ghost"
        >
          {pasteOpen ? "Close .env paste" : "Paste .env"}
        </button>
        {pasteNote && (
          <span className="text-[12px] text-[#5d657a]" role="status">
            {pasteNote}
          </span>
        )}
      </div>

      {pasteOpen && (
        <div className="space-y-2 border border-[#dfe2ea] bg-[#f8f9fb] p-3">
          <label className="label mb-0" htmlFor={`${idPrefix}-paste`}>
            Paste .env contents
          </label>
          <textarea
            id={`${idPrefix}-paste`}
            rows={4}
            className="textarea mono text-[13px]"
            placeholder={"DATABASE_URL=postgres://...\nNEXT_PUBLIC_API_URL=https://api.example.com\n# comments are ignored"}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            disabled={disabled}
          />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={importPaste} disabled={disabled || !pasteText.trim()} className="btn btn-primary btn-sm">
              Import variables
            </button>
            <span className="text-[12px] text-[#5d657a]">
              One KEY=VALUE per line. Comments are ignored; <span className="mono">BUILD: KEY=…</span> and <span className="mono">export KEY=…</span> also work. Existing keys are updated.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
