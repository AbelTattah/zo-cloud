"use client";

import { useState } from "react";
import type { GuardReport } from "@/lib/deploy-guard.types";
import { fmtDateTime } from "@/lib/ui";

const LEVEL_STYLE = {
  ok: { dot: "bg-[#0b6b4f]", badge: "badge badge-green", label: "OK" },
  action: { dot: "bg-[#b45309]", badge: "badge badge-amber", label: "To do" },
  blocker: { dot: "bg-[#b91c1c]", badge: "badge badge-red", label: "Blocker" },
} as const;

export function DeployGuardPanel({ initial }: { initial: GuardReport | null }) {
  const [report, setReport] = useState<GuardReport | null>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function rerun() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/deploy-helper?fresh=1", { cache: "no-store" });
      const data = (await res.json()) as GuardReport & { error?: string };
      if (!res.ok) throw new Error(data.error || "Check failed");
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check failed");
    } finally {
      setBusy(false);
    }
  }

  if (!report) {
    return (
      <section className="card space-y-3">
        <h2 className="font-display text-[18px] font-bold text-[#07080c]">Deployment helper</h2>
        <p className="text-[13px] text-[#5d657a]">Checks could not run.</p>
        <button type="button" className="btn btn-sm" onClick={rerun} disabled={busy}>
          {busy ? "Checking…" : "Run checks"}
        </button>
        {error && <p className="text-[12.5px] text-[#b91c1c]">{error}</p>}
      </section>
    );
  }

  const healthy = report.blockers === 0 && report.actions === 0;
  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[18px] font-bold text-[#07080c]">Deployment helper</h2>
          <p className="mt-1 text-[13px] text-[#5d657a]">
            Runs on every app start, checks the live site, database, worker and integrations, and emails admins when something is missing.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={healthy ? "badge badge-green" : report.blockers > 0 ? "badge badge-red" : "badge badge-amber"}>
            {healthy ? "All checks pass" : report.blockers > 0 ? `${report.blockers} blocker${report.blockers === 1 ? "" : "s"}` : `${report.actions} to do`}
          </span>
          <button type="button" className="btn btn-sm" onClick={rerun} disabled={busy}>
            {busy ? "Checking…" : "Check again"}
          </button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {report.checks.map((c) => {
          const style = LEVEL_STYLE[c.level];
          return (
            <div key={c.id} className="flex items-start gap-2.5 border border-[#dfe2ea] bg-[#f8f9fb] px-3 py-2.5">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <span className="text-[13px] font-semibold text-[#07080c]">{c.label}</span>
                  <span className={style.badge}>{style.label}</span>
                </div>
                <p className="mt-0.5 text-[12px] leading-relaxed text-[#5d657a]">{c.detail}</p>
              </div>
            </div>
          );
        })}
      </div>

      {report.directives.length > 0 ? (
        <div className={report.blockers > 0 ? "warn-box space-y-2 text-[13px]" : "border border-[#f0c9a8] bg-[#fff8f1] px-3.5 py-3 text-[13px]"}>
          <p className="font-semibold text-[#07080c]">What still needs you</p>
          <ol className="list-decimal space-y-1.5 pl-5 leading-relaxed text-[#3a4256]">
            {report.directives.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ol>
        </div>
      ) : (
        <p className="border border-[#cfe9dd] bg-[#f2fbf7] px-3.5 py-3 text-[13px] text-[#0b6b4f]">
          Nothing needs you right now — deployment looks healthy.
        </p>
      )}

      <p className="text-[11.5px] text-[#8a90a0]">Last checked {fmtDateTime(report.checkedAt)}{error ? ` · ${error}` : ""}</p>
    </section>
  );
}
