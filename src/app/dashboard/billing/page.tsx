import Link from "next/link";
import { ActionButton } from "@/components/ActionButton";
import { CopyField } from "@/components/CopyField";
import { PlanCheckout, type CheckoutPlan } from "@/components/PlanCheckout";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { PAID_PLANS, PLANS } from "@/lib/plans";
import { appUrl, trialRequiresGithub } from "@/lib/settings";
import type { PaymentRow } from "@/lib/types";
import { fmtDate, fmtDateTime, fmtGhs, statusBadge } from "@/lib/ui";
import { getActiveWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ status?: string; message?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) return null;
  const { workspace, role } = active;
  const plan = PLANS[workspace.plan_code] ?? PLANS.trial;
  const isOwner = role === "owner";

  const payments = await query<PaymentRow>("SELECT * FROM payments WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT 20", [workspace.id]);
  const base = await appUrl();
  const needsGithub = await trialRequiresGithub();
  const canTrial = (workspace.subscription_status === "inactive" || workspace.subscription_status === "canceled") && !workspace.trial_used;
  const canStartTrial = canTrial && isOwner && (!needsGithub || Boolean(user.github_id));

  const checkoutPlans: CheckoutPlan[] = PAID_PLANS.map((code) => {
    const p = PLANS[code];
    return {
      code,
      name: p.name,
      priceGhs: p.priceGhs,
      annualGhs: p.annualGhs,
      features: p.features,
      current: workspace.subscription_status === "active" && workspace.plan_code === code,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-[26px] font-bold tracking-[-0.025em] text-[#07080c]">Billing &amp; plan</h2>
        <p className="mt-1 text-[14px] text-[#5d657a]">Pay in cedis with card or Mobile Money via Paystack. Prices include the platform; usage is capped by plan.</p>
      </div>

      {sp.status === "ok" && <div className="ok-box text-[13.5px]">{sp.message || "Payment received — your plan is active."}</div>}
      {sp.status === "pending" && <div className="warn-box text-[13.5px]">{sp.message || "We're waiting for Paystack to confirm your payment. This page will update once it clears — refresh in a minute."}</div>}
      {sp.status === "error" && <div className="error-box text-[13.5px]">{sp.message || "We couldn't verify that payment. If you were charged, contact info@tattahtech.com."}</div>}

      <section className="card space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Current subscription</div>
            <div className="mt-1 flex items-center gap-2">
              <span className={workspace.subscription_status === "active" ? "badge badge-green" : workspace.subscription_status === "trialing" ? "badge badge-orange" : workspace.subscription_status === "past_due" || workspace.subscription_status === "suspended" ? "badge badge-red" : "badge"}>
                {workspace.subscription_status.replace("_", " ")}
              </span>
              <span className="font-display text-[18px] font-bold text-[#07080c]">{workspace.subscription_status === "trialing" ? "7-day trial" : plan.name}</span>
              {workspace.subscription_status === "active" && <span className="text-[13px] text-[#5d657a]">· {workspace.billing_cycle} · {workspace.renewal_mode === "card" ? "card auto-renew" : "MoMo / manual"}</span>}
            </div>
          </div>
          {isOwner && workspace.subscription_status === "active" && (
            <div className="flex flex-wrap gap-2">
              {workspace.renewal_mode === "card" ? (
                workspace.cancel_at_period_end ? (
                  <ActionButton href="/api/billing/cancel" body={{ action: "resume" }} label="Resume auto-renew" className="btn btn-sm" />
                ) : (
                  <ActionButton
                    href="/api/billing/cancel"
                    body={{ action: "cancel" }}
                    label="Cancel at period end"
                    className="btn btn-ghost btn-sm text-[#b91c1c]"
                    confirm="Turn off auto-renew? Your plan stays active until the end of the current period."
                    confirmTitle="Cancel at period end"
                    confirmLabel="Turn off auto-renew"
                  />
                )
              ) : (
                !workspace.cancel_at_period_end && (
                  <ActionButton
                    href="/api/billing/cancel"
                    body={{ action: "cancel" }}
                    label="Cancel at period end"
                    className="btn btn-ghost btn-sm text-[#b91c1c]"
                    confirm="Turn off renewal? Your plan stays active until the end of the current period."
                    confirmTitle="Cancel at period end"
                    confirmLabel="Turn off renewal"
                  />
                )
              )}
            </div>
          )}
        </div>

        <div className="grid gap-3 text-[13.5px] sm:grid-cols-3">
          <div className="subcard p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">{workspace.subscription_status === "trialing" ? "Trial ends" : "Current period ends"}</div>
            <div className="mt-1 font-semibold">{fmtDate(workspace.subscription_status === "trialing" ? workspace.trial_ends_at : workspace.current_period_end)}</div>
            {workspace.cancel_at_period_end && <div className="mt-1 text-[12px] font-medium text-[#b45309]">Cancels at period end</div>}
          </div>
          <div className="subcard p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Renewal</div>
            <div className="mt-1 font-semibold">{workspace.renewal_mode === "card" ? "Automatic (card)" : "Manual (MoMo or card)"}</div>
            {workspace.subscription_status === "past_due" && <div className="mt-1 text-[12px] text-[#b91c1c]">Grace until {fmtDate(workspace.grace_until)}</div>}
          </div>
          <div className="subcard p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Referral credit</div>
            <div className="mt-1 font-semibold">₵{Number(workspace.referral_credit_ghs || 0).toFixed(2)}</div>
            <div className="mt-1 text-[12px] text-[#5d657a]">Applied to MoMo / one-off payments</div>
          </div>
        </div>

        {workspace.subscription_status === "past_due" && (
          <div className="warn-box text-[13px]">
            We haven&apos;t received your renewal payment. Pick your plan below to pay{workspace.plan_code !== "trial" ? ` (${plan.name})` : ""} before {fmtDate(workspace.grace_until)} to avoid suspension.
          </div>
        )}
        {workspace.subscription_status === "suspended" && (
          <div className="error-box text-[13px]">
            Your workspace is suspended and apps/databases are stopped. Pick your plan below to pay and reactivate everything.
          </div>
        )}
        {workspace.subscription_status === "inactive" && (
          <div className="subcard">
            <div className="font-display text-[15px] font-bold text-[#07080c]">Start your 7-day free trial</div>
            <p className="mt-1 text-[13px] text-[#5d657a]">
              Trial gives you 1 app (512 MB RAM), no card needed. {needsGithub ? "A GitHub account is required — connect it in Settings first." : "No GitHub account required on this deployment."}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {canStartTrial ? (
                <ActionButton href="/api/billing/trial" label="Start 7-day free trial" pendingLabel="Starting trial…" className="btn btn-primary" />
              ) : !isOwner ? (
                <span className="text-[13px] text-[#5d657a]">Only the workspace owner can start the trial.</span>
              ) : workspace.trial_used ? (
                <span className="text-[13px] text-[#5d657a]">Your workspace has already used its trial. Pick a plan below to continue.</span>
              ) : (
                <>
                  <Link href="/dashboard/settings" className="btn btn-primary">
                    Connect GitHub to start trial
                  </Link>
                  <span className="text-[13px] text-[#5d657a]">or pick a paid plan below.</span>
                </>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div>
          <h3 className="font-display text-[20px] font-bold tracking-[-0.02em] text-[#07080c]">Plans</h3>
          <p className="mt-1 text-[13.5px] text-[#5d657a]">Upgrade or renew. Card payments renew automatically; MoMo payments are one checkout per cycle with reminders before renewal.</p>
        </div>
        <PlanCheckout plans={checkoutPlans} canManage={isOwner} />
      </section>

      <section className="card space-y-4">
        <h3 className="font-display text-[17px] font-bold text-[#07080c]">Refer a friend</h3>
        <p className="text-[13.5px] text-[#5d657a]">Share your link. When someone signs up and makes their first payment, you get ₵50 credit on your next manual payment.</p>
        <CopyField value={`${base}/signup?referral=${workspace.slug}`} />
      </section>

      <section className="card space-y-4">
        <h3 className="font-display text-[17px] font-bold text-[#07080c]">Payment history</h3>
        {payments.length === 0 ? (
          <p className="text-[13.5px] text-[#5d657a]">No payments yet.</p>
        ) : (
          <div className="overflow-x-auto border border-[#dfe2ea]">
            <table className="w-full text-left text-[13px]">
              <thead className="table-head">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Date</th>
                  <th className="px-3 py-2.5 font-semibold">Plan</th>
                  <th className="px-3 py-2.5 font-semibold">Method</th>
                  <th className="px-3 py-2.5 font-semibold">Amount</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => {
                  const b = p.status === "success" ? { cls: "badge badge-green", label: "Paid" } : p.status === "failed" || p.status === "abandoned" ? { cls: "badge badge-red", label: p.status } : statusBadge(p.status);
                  return (
                    <tr key={p.id} className="table-row">
                      <td className="px-3 py-2.5 text-[#5d657a]">{fmtDateTime(p.paid_at || p.created_at)}</td>
                      <td className="px-3 py-2.5 text-[#0c1530]">
                        {(PLANS[p.plan_code as keyof typeof PLANS]?.name) || p.plan_code} · {p.billing_cycle}
                      </td>
                      <td className="px-3 py-2.5 text-[#5d657a]">{p.mode === "card" ? "Card" : "MoMo / one-off"}</td>
                      <td className="px-3 py-2.5 font-semibold text-[#0c1530]">{fmtGhs(p.amount_pesewas)}</td>
                      <td className="px-3 py-2.5">
                        <span className={b.cls}>{b.label}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-[12.5px] text-[#5d657a]">
        Questions about invoices or student pricing? Email{" "}
        <a href="mailto:info@tattahtech.com" className="link">
          info@tattahtech.com
        </a>{" "}
        or call 024 825 2770.
      </p>
    </div>
  );
}
