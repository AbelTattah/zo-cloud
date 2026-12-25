"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/Spinner";

type FieldDef = {
  group: string;
  key: string;
  label: string;
  placeholder?: string;
  hint?: string;
  select?: { value: string; label: string }[];
  full?: boolean;
};

const FIELDS: FieldDef[] = [
  { group: "GitHub & Paystack", key: "GITHUB_CLIENT_ID", label: "GitHub OAuth Client ID", placeholder: "Iv1.xxxxxxxx", full: true },
  { group: "GitHub & Paystack", key: "GITHUB_CLIENT_SECRET", label: "GitHub OAuth Client Secret", placeholder: "leave blank to keep existing", full: true },
  { group: "GitHub & Paystack", key: "PAYSTACK_SECRET_KEY", label: "Paystack Secret Key", placeholder: "sk_live_... (leave blank to keep existing)", full: true },
  { group: "GitHub & Paystack", key: "PAYSTACK_PLAN_STARTER_MONTHLY", label: "Paystack plan code — Starter monthly", placeholder: "PLN_xxxx" },
  { group: "GitHub & Paystack", key: "PAYSTACK_PLAN_STARTER_ANNUAL", label: "Paystack plan code — Starter annual", placeholder: "PLN_xxxx" },
  { group: "GitHub & Paystack", key: "PAYSTACK_PLAN_PRO_MONTHLY", label: "Paystack plan code — Pro monthly", placeholder: "PLN_xxxx" },
  { group: "GitHub & Paystack", key: "PAYSTACK_PLAN_PRO_ANNUAL", label: "Paystack plan code — Pro annual", placeholder: "PLN_xxxx" },
  { group: "GitHub & Paystack", key: "PAYSTACK_PLAN_TEAM_MONTHLY", label: "Paystack plan code — Team monthly", placeholder: "PLN_xxxx" },
  { group: "GitHub & Paystack", key: "PAYSTACK_PLAN_TEAM_ANNUAL", label: "Paystack plan code — Team annual", placeholder: "PLN_xxxx" },
  { group: "GitHub & Paystack", key: "PAYSTACK_WEBHOOK_RELAY_URL", label: "Relay other Paystack webhooks to", placeholder: "https://flyerproai.online/api/paystack/webhook", full: true },
  {
    group: "Email delivery (SMTP)",
    key: "SMTP_HOST",
    label: "SMTP host",
    placeholder: "smtp.hostinger.com",
    hint: "Outgoing mail server from your mailbox provider (e.g. Hostinger, Zoho, Google Workspace SMTP relay).",
    full: true,
  },
  { group: "Email delivery (SMTP)", key: "SMTP_PORT", label: "SMTP port", placeholder: "465", hint: "465 for SSL/TLS, 587 for STARTTLS." },
  {
    group: "Email delivery (SMTP)",
    key: "SMTP_SECURE",
    label: "Connection security",
    hint: "Use SSL/TLS on 465, or STARTTLS on 587.",
    select: [
      { value: "true", label: "SSL/TLS (port 465)" },
      { value: "false", label: "STARTTLS (port 587)" },
    ],
  },
  { group: "Email delivery (SMTP)", key: "SMTP_USER", label: "SMTP username", placeholder: "info@tattahtech.com", full: true },
  { group: "Email delivery (SMTP)", key: "SMTP_PASS", label: "SMTP password", placeholder: "leave blank to keep existing", hint: "Stored encrypted. For Hostinger this is the email account password.", full: true },
  { group: "Email delivery (SMTP)", key: "SMTP_FROM", label: "From header", placeholder: "Tattah Cloud <info@tattahtech.com>", hint: "Must be a mailbox your SMTP provider allows you to send from.", full: true },
  {
    group: "Platform & trial",
    key: "TRIAL_REQUIRE_GITHUB",
    label: "Trial requires GitHub",
    select: [
      { value: "true", label: "Yes (default)" },
      { value: "false", label: "No" },
    ],
  },
  { group: "Platform & trial", key: "APP_URL", label: "Public URL of this platform", placeholder: "https://cloud.tattahtech.com", full: true },
  { group: "Platform & trial", key: "APP_BASE_DOMAIN", label: "App base domain (wildcard)", placeholder: "apps.tattahtech.com", full: true },
];

export function AdminSettingsForm({ initial }: { initial: Record<string, string | null> }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const f of FIELDS) {
      const raw = initial[f.key];
      const isSecretSaved = raw?.startsWith("••");
      if (f.key === "TRIAL_REQUIRE_GITHUB") out[f.key] = initial[f.key] === "false" ? "false" : "true";
      else if (f.key === "SMTP_SECURE") out[f.key] = initial[f.key] === "false" ? "false" : "true";
      else out[f.key] = raw && !isSecretSaved ? raw : "";
    }
    return out;
  });
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [testPending, setTestPending] = useState(false);
  const [testMsg, setTestMsg] = useState<string | null>(null);
  const [testErr, setTestErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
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

  async function sendTest() {
    setTestPending(true);
    setTestMsg(null);
    setTestErr(null);
    try {
      const res = await fetch("/api/admin/test-email", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; to?: string };
      if (!res.ok) {
        setTestErr(data.error || "Could not send the test email.");
      } else {
        setTestMsg(`Test email sent to ${data.to}. Check that inbox (and spam).`);
      }
    } catch {
      setTestErr("Network error. Check your connection and try again.");
    }
    setTestPending(false);
  }

  const groups: { name: string; fields: FieldDef[] }[] = [];
  for (const f of FIELDS) {
    const g = groups.find((x) => x.name === f.group);
    if (g) g.fields.push(f);
    else groups.push({ name: f.group, fields: [f] });
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      {err && <div className="error-box" role="alert">{err}</div>}
      {msg && <div className="ok-box" role="status">{msg}</div>}
      {groups.map((g) => (
        <div key={g.name} className="space-y-4">
          <div className="border-b border-[#dfe2ea] pb-2 text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">{g.name}</div>
          <div className="grid gap-4 sm:grid-cols-2">
            {g.fields.map((f) => {
              const saved = initial[f.key]?.startsWith("••");
              return (
                <div key={f.key} className={f.full ? "sm:col-span-2" : ""}>
                  <label className="label" htmlFor={`s-${f.key}`}>
                    {f.label}
                    {saved && <span className="ml-2 text-[11px] font-semibold uppercase tracking-wide text-[#0b6b4f]">saved</span>}
                  </label>
                  {f.select ? (
                    <select
                      id={`s-${f.key}`}
                      className="select"
                      value={values[f.key] || f.select[0].value}
                      onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                    >
                      {f.select.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={`s-${f.key}`}
                      className="input mono text-[13px]"
                      placeholder={f.placeholder}
                      value={values[f.key] || ""}
                      autoComplete="off"
                      onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                    />
                  )}
                  {f.hint && <p className="mt-1.5 text-[12px] text-[#5d657a]">{f.hint}</p>}
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? (<><Spinner /> Saving…</>) : "Save settings"}
        </button>
        <button type="button" onClick={sendTest} disabled={testPending} className="btn">
          {testPending ? (<><Spinner /> Sending…</>) : "Send test email"}
        </button>
        <span className="text-[12px] text-[#5d657a]">Uses the saved SMTP settings, so save first.</span>
      </div>
      {testErr && <div className="error-box" role="alert">{testErr}</div>}
      {testMsg && <div className="ok-box" role="status">{testMsg}</div>}
    </form>
  );
}
