import Link from "next/link";
import { ActionButton } from "@/components/ActionButton";
import { AdminNav } from "@/components/AdminNav";
import { AdminSettingsForm } from "@/components/AdminSettingsForm";
import { CopyField } from "@/components/CopyField";
import { DeployGuardPanel } from "@/components/DeployGuardPanel";
import { Logo } from "@/components/Logo";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { runDeployChecks } from "@/lib/deploy-guard";
import { appUrl, getSetting } from "@/lib/settings";
import { smtpConfigured } from "@/lib/mail";
import { fmtDateTime, fmtGhs } from "@/lib/ui";
import type { PaymentRow } from "@/lib/types";

export const dynamic = "force-dynamic";

const KEYS = [
  "GITHUB_CLIENT_ID",
  "GITHUB_CLIENT_SECRET",
  "PAYSTACK_SECRET_KEY",
  "PAYSTACK_PLAN_STARTER_MONTHLY",
  "PAYSTACK_PLAN_STARTER_ANNUAL",
  "PAYSTACK_PLAN_PRO_MONTHLY",
  "PAYSTACK_PLAN_PRO_ANNUAL",
  "PAYSTACK_PLAN_TEAM_MONTHLY",
  "PAYSTACK_PLAN_TEAM_ANNUAL",
  "PAYSTACK_WEBHOOK_RELAY_URL",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_SECURE",
  "SMTP_USER",
  "SMTP_PASS",
  "SMTP_FROM",
  "TRIAL_REQUIRE_GITHUB",
  "APP_URL",
  "APP_BASE_DOMAIN",
];
const SECRETS = new Set(["GITHUB_CLIENT_SECRET", "PAYSTACK_SECRET_KEY", "SMTP_PASS"]);

export default async function AdminPage() {
  await requireAdmin();
  const base = await appUrl();
  const smtpReady = await smtpConfigured();
  const initial: Record<string, string | null> = {};
  for (const k of KEYS) {
    const v = await getSetting(k).catch(() => null);
    initial[k] = SECRETS.has(k) ? (v ? "•••• saved" : null) : v;
  }

  const [workspaces, payments, jobs, guard] = await Promise.all([
    query<{ id: string; name: string; slug: string; subscription_status: string; plan_code: string; created_at: string; apps: string; owner_id: string; owner_email: string | null; owner_name: string | null }>(
      `SELECT w.id, w.name, w.slug, w.subscription_status, w.plan_code, w.created_at, w.owner_id,
              u.email AS owner_email, u.name AS owner_name,
              (SELECT count(*)::text FROM apps a WHERE a.workspace_id = w.id AND a.status <> 'deleted') AS apps
         FROM workspaces w
         LEFT JOIN users u ON u.id = w.owner_id
        ORDER BY w.created_at DESC LIMIT 15`,
    ),
    query<PaymentRow>("SELECT * FROM payments ORDER BY created_at DESC LIMIT 10"),
    query<{ kind: string; status: string; attempts: number; last_error: string | null; created_at: string }>(
      "SELECT kind, status, attempts, last_error, created_at FROM jobs ORDER BY created_at DESC LIMIT 12",
    ),
    runDeployChecks().catch(() => null),
  ]);

  return (
    <div className="min-h-screen bg-[#f4f5f8] text-[#0c1530]">
      <header className="border-b border-[#dfe2ea] bg-white">
        <div className="container-x flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link href="/">
              <Logo className="h-10 w-auto" />
            </Link>
            <AdminNav />
          </div>
          <div className="flex items-center gap-2">
            <span className="badge badge-orange">Admin</span>
            <Link href="/dashboard" className="btn btn-sm">
              Dashboard
            </Link>
          </div>
        </div>
      </header>
      <main className="container-x max-w-[1100px] space-y-7 py-8">
        <div>
          <h1 className="font-display text-[28px] font-bold tracking-[-0.025em] text-[#07080c]">Platform admin</h1>
          <p className="mt-1 text-[13.5px] text-[#5d657a]">Settings saved here override environment variables. Secrets are encrypted at rest.</p>
        </div>

        <DeployGuardPanel initial={guard} />

        <section className="card space-y-4">
          <h2 className="font-display text-[18px] font-bold text-[#07080c]">Integration URLs</h2>
          <div className="grid gap-4 lg:grid-cols-3">
            <CopyField label="Paystack webhook URL" value={`${base}/api/webhooks/paystack`} />
            <CopyField label="GitHub OAuth callback URL" value={`${base}/api/auth/github/callback`} />
            <CopyField label="Public status page" value={`${base}/status`} mono={false} />
          </div>
          <p className="text-[12.5px] leading-relaxed text-[#5d657a]">
            Point your Paystack account webhook at the webhook URL above. Events that don&apos;t belong to Tattah Cloud plans are relayed byte-for-byte (with the original signature) to the relay URL in the settings below, so the existing FlyerPro AI webhook keeps working.
          </p>
        </section>

        <section className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-[18px] font-bold text-[#07080c]">Settings</h2>
            <span className={smtpReady ? "badge badge-green" : "badge badge-amber"}>
              {smtpReady ? "Email delivery configured" : "Email delivery not configured"}
            </span>
          </div>
          {!smtpReady && (
            <div className="warn-box text-[13px]">
              Login notifications, password-reset emails, billing receipts and support alerts need SMTP below. Add your mail host and mailbox credentials, save, then send a test email.
            </div>
          )}
          <AdminSettingsForm initial={initial} />
        </section>

        <section className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[18px] font-bold text-[#07080c]">Reconciler</h2>
              <p className="mt-1 text-[13px] text-[#5d657a]">Runs automatically every minute: trial expiry, grace periods, renewal reminders, suspensions and dedicated node sync.</p>
            </div>
            <ActionButton href="/api/admin/reconcile" label="Run reconciler now" pendingLabel="Running…" className="btn btn-sm" />
          </div>
        </section>

        <section className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[18px] font-bold text-[#07080c]">Workspaces</h2>
            <Link href="/admin/users" className="link text-[12.5px]">All users →</Link>
          </div>
          <div className="overflow-x-auto border border-[#dfe2ea]">
            <table className="w-full text-left text-[13px]">
              <thead className="table-head">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Workspace</th>
                  <th className="px-3 py-2.5 font-semibold">Owner</th>
                  <th className="px-3 py-2.5 font-semibold">Plan</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 font-semibold">Apps</th>
                  <th className="px-3 py-2.5 font-semibold">Created</th>
                </tr>
              </thead>
              <tbody>
                {workspaces.map((w) => (
                  <tr key={w.id} className="table-row">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[#07080c]">{w.name}</div>
                      <div className="mono text-[11.5px] text-[#5d657a]">{w.slug}</div>
                    </td>
                    <td className="max-w-[220px] px-3 py-2.5">
                      <Link href={`/admin/users/${w.owner_id}`} className="block truncate font-medium text-[#07080c] underline-offset-2 hover:text-[#c2410c] hover:underline">
                        {w.owner_name || w.owner_email || "View user"}
                      </Link>
                      {w.owner_email && <div className="truncate text-[11.5px] text-[#5d657a]">{w.owner_email}</div>}
                    </td>
                    <td className="px-3 py-2.5 text-[#5d657a]">{w.plan_code}</td>
                    <td className="px-3 py-2.5">
                      <span className={w.subscription_status === "active" ? "badge badge-green" : w.subscription_status === "trialing" ? "badge badge-orange" : w.subscription_status === "past_due" || w.subscription_status === "suspended" ? "badge badge-red" : "badge"}>{w.subscription_status}</span>
                    </td>
                    <td className="px-3 py-2.5 text-[#5d657a]">{w.apps}</td>
                    <td className="px-3 py-2.5 text-[#5d657a]">{fmtDateTime(w.created_at)}</td>
                  </tr>
                ))}
                {workspaces.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-4 text-[#5d657a]">No workspaces yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-2">
          <section className="card space-y-3">
            <h2 className="font-display text-[18px] font-bold text-[#07080c]">Recent payments</h2>
            {payments.length === 0 ? (
              <p className="text-[13px] text-[#5d657a]">No payments yet.</p>
            ) : (
              <div className="space-y-2">
                {payments.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 border border-[#dfe2ea] bg-[#f8f9fb] px-3 py-2 text-[12.5px]">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[#07080c]">{p.plan_code} · {p.billing_cycle} · {p.mode}</div>
                      <div className="mono truncate text-[11.5px] text-[#5d657a]">{p.reference}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-[#07080c]">{fmtGhs(p.amount_pesewas)}</div>
                      <div className={p.status === "success" ? "text-[#0b6b4f]" : "text-[#b45309]"}>{p.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card space-y-3">
            <h2 className="font-display text-[18px] font-bold text-[#07080c]">Recent jobs</h2>
            {jobs.length === 0 ? (
              <p className="text-[13px] text-[#5d657a]">No jobs yet.</p>
            ) : (
              <div className="space-y-2">
                {jobs.map((j, i) => (
                  <div key={i} className="border border-[#dfe2ea] bg-[#f8f9fb] px-3 py-2 text-[12.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="mono text-[#0c1530]">{j.kind}</span>
                      <span className={j.status === "done" || j.status === "completed" ? "badge badge-green" : j.status === "failed" ? "badge badge-red" : "badge badge-amber"}>{j.status}</span>
                    </div>
                    {j.last_error && <div className="mt-1 line-clamp-2 text-[11.5px] text-[#b91c1c]">{j.last_error}</div>}
                    <div className="mt-1 text-[11.5px] text-[#5d657a]">{fmtDateTime(j.created_at)} · attempts {j.attempts}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
