"use client";

import { useState } from "react";
import { Spinner } from "@/components/Spinner";

export type CheckoutPlan = {
  code: string;
  name: string;
  priceGhs: number;
  annualGhs: number;
  features: string[];
  current: boolean;
};

export function PlanCheckout({ plans, canManage }: { plans: CheckoutPlan[]; canManage: boolean }) {
  const [cycle, setCycle] = useState<"monthly" | "annual">("monthly");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function start(plan: string, mode: "card" | "momo", renew = false) {
    setBusy(`${plan}-${mode}`);
    setErr(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, cycle, mode, renew }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string };
      if (!res.ok || !data.url) {
        setErr(data.error || "Could not start checkout");
        setBusy(null);
        return;
      }
      window.location.href = data.url;
    } catch {
      setErr("Network error — try again");
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex border border-[#cfd4e0] bg-white p-1">
          <button
            type="button"
            onClick={() => setCycle("monthly")}
            className={`px-4 py-2 text-[13px] ${cycle === "monthly" ? "bg-[#ff6922] font-semibold text-[#07080c]" : "font-medium text-[#3f4760] hover:text-[#07080c]"}`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setCycle("annual")}
            className={`px-4 py-2 text-[13px] ${cycle === "annual" ? "bg-[#ff6922] font-semibold text-[#07080c]" : "font-medium text-[#3f4760] hover:text-[#07080c]"}`}
          >
            Annual · 2 months free
          </button>
        </div>
        <div className="text-[12px] text-[#5d657a]">Card = automatic renewal · MoMo = monthly renewal link</div>
      </div>

      {err && <div className="error-box" role="alert">{err}</div>}

      <div className="grid gap-4 lg:grid-cols-3">
        {plans.map((p) => {
          const price = cycle === "annual" ? p.annualGhs : p.priceGhs;
          return (
            <div key={p.code} className={`card flex flex-col ${p.current ? "border-[#ff6922] shadow-[inset_0_0_0_1px_#ff6922]" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display text-[16px] font-bold text-[#07080c]">
                  {p.current && <span className="h-2 w-2 shrink-0 bg-[#ff6922]" />}
                  {p.name}
                </div>
                {p.current && <span className="badge badge-orange">Current plan</span>}
              </div>
              <div className="mt-4 flex items-end gap-1.5">
                <span className="font-display text-[32px] font-bold leading-none tracking-tight text-[#07080c]">₵{price}</span>
                <span className="pb-1 text-[12.5px] text-[#5d657a]">/ {cycle === "annual" ? "year" : "month"}</span>
              </div>
              <ul className="mt-4 flex-1 space-y-2">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-[13px] text-[#3f4760]">
                    <span className="mt-[5px] h-1.5 w-1.5 shrink-0 bg-[#ff6922]" />
                    {f}
                  </li>
                ))}
              </ul>
              {canManage ? (
                <div className="mt-5 space-y-2">
                  <button type="button" disabled={busy !== null} onClick={() => start(p.code, "card")} className="btn btn-primary w-full">
                    {busy === `${p.code}-card` ? (<><Spinner /> Redirecting…</>) : "Pay by card (auto-renew)"}
                  </button>
                  <button type="button" disabled={busy !== null} onClick={() => start(p.code, "momo")} className="btn w-full">
                    {busy === `${p.code}-momo` ? (<><Spinner /> Redirecting…</>) : cycle === "annual" ? "Pay once by MoMo / card" : "Pay by MoMo (manual renewal)"}
                  </button>
                </div>
              ) : (
                <p className="mt-5 text-[12.5px] text-[#5d657a]">Only the workspace owner can change plans.</p>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-[12.5px] text-[#5d657a]">
        Upgrades apply immediately. Downgrades take effect at the end of your current period. Annual plans are billed once for 12 months (2 months free).
      </p>
    </div>
  );
}
