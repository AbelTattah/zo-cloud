"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/Spinner";

const FIELDS: { key: string; label: string; hint?: string; placeholder?: string; secret?: boolean }[] = [
  { key: "GITHUB_CLIENT_ID", label: "GitHub OAuth Client ID", placeholder: "Iv1.xxxxxxxx" },
  { key: "GITHUB_CLIENT_SECRET", label: "GitHub OAuth Client Secret", placeholder: "leave blank to keep existing" },
  { key: "PAYSTACK_SECRET_KEY", label: "Paystack Secret Key", placeholder: "sk_live_... (leave blank to keep existing)" },
  { key: "PAYSTACK_PLAN_STARTER_MONTHLY", label: "Paystack plan code — Starter monthly", placeholder: "PLN_xxxx" },
  { key: "PAYSTACK_PLAN_STARTER_ANNUAL", label: "Paystack plan code — Starter annual", placeholder: "PLN_xxxx" },
  { key: "PAYSTACK_PLAN_PRO_MONTHLY", label: "Paystack plan code — Pro monthly", placeholder: "PLN_xxxx" },
  { key: "PAYSTACK_PLAN_PRO_ANNUAL", label: "Paystack plan code — Pro annual", placeholder: "PLN_xxxx" },
  { key: "PAYSTACK_PLAN_TEAM_MONTHLY", label: "Paystack plan code — Team monthly", placeholder: "PLN_xxxx" },
  { key: "PAYSTACK_PLAN_TEAM_ANNUAL", label: "Paystack plan code — Team annual", placeholder: "PLN_xxxx" },
  { key: "PAYSTACK_WEBHOOK_RELAY_URL", label: "Relay other Paystack webhooks to", placeholder: "https://flyerproai.online/api/paystack/webhook" },
  { key: "APP_URL", label: "Public URL of this platform", placeholder: "https://cloud.example.com" },
  { key: "APP_BASE_DOMAIN", label: "App base domain (wildcard)", placeholder: "apps.tattahtech.com" },
];

export function AdminSettingsForm({ initial }: { initial: Record<string, string | null> }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const f of FIELDS) out[f.key] = initial[f.key] && !initial[f.key]?.startsWith("••") ? initial[f.key] ?? "" : "";
    out.TRIAL_REQUIRE_GITHUB = initial.TRIAL_REQUIRE_GITHUB === "false" ? "false" : "true";
    return out;
  });
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setMsg(null);
    setErr(null);
    const payload: Record<string, string> = { ...values };
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setErr(data.error || "Could not save settings");
        setPending(false);
        return;
      }
      setMsg("Settings saved.");
      router.refresh();
    } catch {
      setErr("Network error. Check your connection and try again.");
    }
    setPending(false);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {err && <div className="error-box" role="alert">{err}</div>}
      {msg && <div className="ok-box" role="status">{msg}</div>}
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <div key={f.key} className={f.key.startsWith("PAYSTACK_PLAN") ? "" : "sm:col-span-2"}>
            <label className="label" htmlFor={`s-${f.key}`}>
              {f.label}
              {initial[f.key]?.startsWith("••") && <span className="ml-2 text-[11px] font-semibold uppercase tracking-wide text-[#0b6b4f]">saved</span>}
            </label>
            <input
              id={`s-${f.key}`}
              className="input mono text-[13px]"
              placeholder={f.placeholder}
              value={values[f.key] || ""}
              autoComplete="off"
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
            />
          </div>
        ))}
        <div>
          <label className="label" htmlFor="s-trial-gh">Trial requires GitHub</label>
          <select id="s-trial-gh" className="select" value={values.TRIAL_REQUIRE_GITHUB} onChange={(e) => setValues((v) => ({ ...v, TRIAL_REQUIRE_GITHUB: e.target.value }))}>
            <option value="true">Yes (default)</option>
            <option value="false">No</option>
          </select>
        </div>
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? (<><Spinner /> Saving…</>) : "Save settings"}
      </button>
    </form>
  );
}
