import "server-only";
import { randomBytes } from "node:crypto";
import { one, query, withTransaction } from "./db";
import { enqueue } from "./queue";
import { PLANS, cycleMonths, isPaidPlan, isPlanCode, pricePesewas, type BillingCycle, type CheckoutMode, type PaidPlanCode } from "./plans";
import { initializeTransaction, type PaystackEvent, verifyTransaction } from "./paystack";
import { appUrl, paystackSecret, planCodeFor, trialRequiresGithub } from "./settings";
import type { PaymentRow, UserRow, WorkspaceRow } from "./types";

export function addMonths(date: Date, months: number): Date {
  const d = new Date(date.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d;
}

function parseDate(value: unknown): Date | null {
  if (!value || typeof value !== "string") return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

const PLAN_RANK: Record<string, number> = { trial: 0, starter: 1, pro: 2, team: 3 };

export class BillingError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function createCheckout(input: { workspace: WorkspaceRow; user: UserRow; plan: string; cycle: string; mode: string; renew?: boolean }): Promise<{ reference: string; authorization_url: string }> {
  const { workspace, user } = input;
  if (!isPaidPlan(input.plan)) throw new BillingError("Choose Starter, Pro or Team", 400);
  const plan = input.plan as PaidPlanCode;
  const cycle: BillingCycle = input.cycle === "annual" ? "annual" : "monthly";
  const mode: CheckoutMode = input.mode === "card" ? "card" : "momo";
  const secret = await paystackSecret();
  if (!secret) throw new BillingError("Payments aren't configured yet", 503);

  const activePaid = (workspace.subscription_status === "active" || workspace.subscription_status === "past_due") && workspace.plan_code !== "trial";
  if (activePaid) {
    if (PLAN_RANK[plan] < PLAN_RANK[workspace.plan_code]) {
      throw new BillingError(`You're on ${PLANS[workspace.plan_code].name}. Downgrades take effect at the end of your current period — turn off auto-renew instead.`, 409);
    }
    if (mode === "card" && workspace.renewal_mode === "card" && workspace.plan_code === plan && !workspace.cancel_at_period_end) {
      throw new BillingError("You already have an active auto-renewing subscription for this plan.", 409);
    }
  }

  const fullPesewas = pricePesewas(plan, cycle);
  let creditApplied = 0;
  if (mode === "momo" && workspace.referral_credit_ghs > 0) {
    creditApplied = Math.min(workspace.referral_credit_ghs * 100, fullPesewas - 100);
    if (creditApplied < 0) creditApplied = 0;
  }
  const amountPesewas = fullPesewas - creditApplied;

  let paystackPlan: string | null = null;
  if (mode === "card") {
    paystackPlan = await planCodeFor(plan, cycle);
    if (!paystackPlan) throw new BillingError("Card subscriptions aren't switched on yet. Use the MoMo / manual monthly link, or contact info@tattahtech.com.", 503);
  }

  const reference = `zo_${randomBytes(12).toString("hex")}`;
  const base = await appUrl();
  const callbackUrl = `${base}/api/billing/return?reference=${reference}`;

  await query(
    `INSERT INTO payments (reference, workspace_id, user_id, plan_code, billing_cycle, mode, amount_pesewas, credit_applied_pesewas, paystack_plan_code)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [reference, workspace.id, user.id, plan, cycle, mode, amountPesewas, creditApplied, paystackPlan],
  );

  try {
    const tx = await initializeTransaction({
      email: user.email,
      amountPesewas,
      reference,
      callbackUrl,
      plan: paystackPlan ?? undefined,
      channels: mode === "card" ? ["card"] : ["mobile_money", "card"],
      metadata: {
        zo_cloud: true,
        workspace_id: workspace.id,
        user_id: user.id,
        plan,
        cycle,
        mode,
        renew: Boolean(input.renew),
      },
    });
    return { reference, authorization_url: tx.authorization_url };
  } catch (err) {
    await query("UPDATE payments SET status = 'failed', updated_at = now() WHERE reference = $1", [reference]);
    throw err;
  }
}

function planObject(data: Record<string, unknown>): { plan_code?: string; subscription_code?: string } | null {
  const p = data.plan;
  if (p && typeof p === "object") return p as { plan_code?: string; subscription_code?: string };
  return null;
}

export async function settlePayment(reference: string, data: Record<string, unknown>): Promise<{ settled: boolean; reason: string; workspaceId?: string }> {
  const payment = await one<PaymentRow>("SELECT * FROM payments WHERE reference = $1", [reference]);
  if (!payment) return { settled: false, reason: "no payment intent" };
  if (payment.status === "success") return { settled: true, reason: "already settled", workspaceId: payment.workspace_id };

  if (data.status !== "success") {
    await query("UPDATE payments SET status = 'failed', updated_at = now() WHERE reference = $1 AND status = 'pending'", [reference]);
    return { settled: false, reason: "payment not successful", workspaceId: payment.workspace_id };
  }
  const currency = String(data.currency ?? "").toUpperCase();
  const amount = Number(data.amount ?? 0);
  if (currency !== "GHS" || !Number.isFinite(amount) || amount < payment.amount_pesewas) {
    console.warn(`payment ${reference} mismatch: currency=${currency} amount=${amount} expected=${payment.amount_pesewas}`);
    return { settled: false, reason: "amount mismatch", workspaceId: payment.workspace_id };
  }
  if (!isPaidPlan(payment.plan_code)) return { settled: false, reason: "unknown plan on payment" };

  const plan = payment.plan_code;
  const cycle = payment.billing_cycle === "annual" ? "annual" : "monthly";
  const pObj = planObject(data);
  const customer = data.customer as { customer_code?: string; email?: string } | undefined;
  const authorization = data.authorization as { email_token?: string } | undefined;

  const result = await withTransaction(async (client) => {
    const payRes = await client.query<PaymentRow>("SELECT * FROM payments WHERE reference = $1 FOR UPDATE", [reference]);
    const locked = payRes.rows[0];
    if (!locked) return { settled: false, reason: "payment disappeared" };
    if (locked.status === "success") return { settled: true, reason: "already settled" };

    const wsRes = await client.query<WorkspaceRow>("SELECT * FROM workspaces WHERE id = $1 FOR UPDATE", [payment.workspace_id]);
    const ws = wsRes.rows[0];
    if (!ws) return { settled: false, reason: "workspace missing" };

    const priorPaid = await client.query<{ n: string }>("SELECT count(*)::text AS n FROM payments WHERE workspace_id = $1 AND status = 'success'", [ws.id]);
    const isFirstPaid = Number(priorPaid.rows[0]?.n ?? 0) === 0;

    const now = new Date();
    const isRenewal = !isFirstPaid && ws.plan_code === plan && ws.billing_cycle === cycle && (ws.subscription_status === "active" || ws.subscription_status === "past_due");
    const existingEnd = parseDate(ws.current_period_end);
    const base = isRenewal && existingEnd && existingEnd > now ? existingEnd : now;
    const periodEnd = addMonths(base, cycleMonths(cycle));
    const planDef = PLANS[plan];

    await client.query(
      "UPDATE payments SET status = 'success', paid_at = now(), raw = $2, updated_at = now() WHERE reference = $1",
      [reference, JSON.stringify(data)],
    );

    const creditDeduct = Math.floor(payment.credit_applied_pesewas / 100);
    const subCode = pObj?.subscription_code || ws.paystack_subscription_code || null;
    const planCode = pObj?.plan_code || (payment.mode === "card" ? payment.paystack_plan_code : null) || ws.paystack_plan_code;

    await client.query(
      `UPDATE workspaces SET
          plan_code = $2,
          billing_cycle = $3,
          renewal_mode = $4,
          subscription_status = 'active',
          current_period_start = $5,
          current_period_end = $6,
          grace_until = NULL,
          cancel_at_period_end = false,
          renewal_reminder_for = NULL,
          suspended_at = NULL,
          paystack_customer_code = COALESCE($7, paystack_customer_code),
          paystack_email_token = COALESCE($8, paystack_email_token),
          paystack_plan_code = COALESCE($9, paystack_plan_code),
          paystack_subscription_code = COALESCE($10, paystack_subscription_code),
          referral_credit_ghs = GREATEST(0, referral_credit_ghs - $11),
          referral_rewarded = CASE WHEN $12 THEN true ELSE referral_rewarded END,
          dedicated_node = $13,
          updated_at = now()
        WHERE id = $1`,
      [
        ws.id,
        plan,
        cycle,
        payment.mode,
        isRenewal ? ws.current_period_start : now,
        periodEnd,
        customer?.customer_code ?? null,
        authorization?.email_token ?? (data.email_token as string | undefined) ?? null,
        planCode,
        subCode,
        creditDeduct,
        isFirstPaid && ws.referred_by ? true : false,
        planDef.dedicatedNode,
      ],
    );

    if (isFirstPaid && ws.referred_by && !ws.referral_rewarded) {
      await client.query("UPDATE workspaces SET referral_credit_ghs = referral_credit_ghs + 50, updated_at = now() WHERE id = $1", [ws.referred_by]);
    }

    await client.query(
      "INSERT INTO jobs (kind, payload) VALUES ('apply_workspace_state', $1), ('send_receipt', $2)",
      [JSON.stringify({ workspaceId: ws.id }), JSON.stringify({ paymentReference: reference })],
    );
    return { settled: true, reason: isRenewal ? "renewed" : "activated" };
  });

  if (result.settled) console.log(`payment ${reference} settled: ${result.reason}`);
  return { ...result, workspaceId: payment.workspace_id };
}

async function findWorkspaceForSubscription(data: Record<string, unknown>): Promise<WorkspaceRow | null> {
  const subCode = subscriptionCodeFrom(data);
  if (subCode) {
    const ws = await one<WorkspaceRow>("SELECT * FROM workspaces WHERE paystack_subscription_code = $1", [subCode]);
    if (ws) return ws;
  }
  const custCode = customerCodeFrom(data);
  if (custCode) {
    const ws = await one<WorkspaceRow>("SELECT * FROM workspaces WHERE paystack_customer_code = $1 ORDER BY updated_at DESC LIMIT 1", [custCode]);
    if (ws) return ws;
  }
  if (data.event === "subscription.create") {
    const pObj = planObject(data);
    if (pObj?.plan_code) {
      const ws = await one<WorkspaceRow>("SELECT * FROM workspaces WHERE paystack_plan_code = $1 ORDER BY updated_at DESC LIMIT 1", [pObj.plan_code]);
      if (ws) return ws;
    }
  }
  return null;
}

function subscriptionCodeFrom(data: Record<string, unknown>): string | null {
  if (typeof data.subscription_code === "string") return data.subscription_code;
  const sub = data.subscription as Record<string, unknown> | undefined;
  if (sub && typeof sub.subscription_code === "string") return sub.subscription_code;
  return null;
}

function customerCodeFrom(data: Record<string, unknown>): string | null {
  const c = data.customer as { customer_code?: string } | undefined;
  if (c?.customer_code) return c.customer_code;
  const sub = data.subscription as { customer?: { customer_code?: string } } | undefined;
  return sub?.customer?.customer_code ?? null;
}

export async function isOurPlanCode(code: string): Promise<boolean> {
  const configured = await query<{ value: string | null }>("SELECT value FROM settings WHERE key LIKE 'PAYSTACK_PLAN_%'");
  if (configured.some((r) => r.value === code)) return true;
  for (const key of ["PAYSTACK_PLAN_STARTER_MONTHLY", "PAYSTACK_PLAN_STARTER_ANNUAL", "PAYSTACK_PLAN_PRO_MONTHLY", "PAYSTACK_PLAN_PRO_ANNUAL", "PAYSTACK_PLAN_TEAM_MONTHLY", "PAYSTACK_PLAN_TEAM_ANNUAL"]) {
    const envVal = process.env[key];
    if (envVal && envVal === code) return true;
  }
  const ws = await one("SELECT 1 FROM workspaces WHERE paystack_plan_code = $1 LIMIT 1", [code]);
  return ws !== null;
}

export async function eventBelongsToUs(evt: PaystackEvent): Promise<boolean> {
  const d = evt.data;
  if (evt.event === "charge.success") {
    const ref = String(d.reference ?? "");
    if (!ref) return false;
    return (await one("SELECT 1 FROM payments WHERE reference = $1", [ref])) !== null;
  }
  if (await findWorkspaceForSubscription({ ...d, event: evt.event })) return true;
  if (evt.event === "subscription.create") {
    const pObj = planObject(d);
    if (pObj?.plan_code && (await isOurPlanCode(pObj.plan_code))) return true;
  }
  return false;
}

export async function handlePaystackEvent(evt: PaystackEvent): Promise<void> {
  const d = evt.data;
  switch (evt.event) {
    case "charge.success": {
      await settlePayment(String(d.reference ?? ""), d);
      return;
    }
    case "subscription.create": {
      const ws = await findWorkspaceForSubscription({ ...d, event: evt.event });
      if (!ws) return;
      const pObj = planObject(d);
      const subCode = subscriptionCodeFrom(d);
      const custCode = customerCodeFrom(d);
      const emailToken = typeof d.email_token === "string" ? d.email_token : null;
      const next = parseDate(d.next_payment_date);
      await query(
        `UPDATE workspaces SET
            paystack_subscription_code = COALESCE($2, paystack_subscription_code),
            paystack_email_token = COALESCE($3, paystack_email_token),
            paystack_plan_code = COALESCE($4, paystack_plan_code),
            paystack_customer_code = COALESCE($5, paystack_customer_code),
            renewal_mode = 'card',
            cancel_at_period_end = false,
            current_period_end = COALESCE($6, current_period_end),
            updated_at = now()
          WHERE id = $1`,
        [ws.id, subCode, emailToken, pObj?.plan_code ?? null, custCode, next],
      );
      return;
    }
    case "subscription.not_renew":
    case "subscription.disable": {
      const ws = await findWorkspaceForSubscription({ ...d, event: evt.event });
      if (!ws) return;
      await query("UPDATE workspaces SET cancel_at_period_end = true, updated_at = now() WHERE id = $1", [ws.id]);
      return;
    }
    case "subscription.enable": {
      const ws = await findWorkspaceForSubscription({ ...d, event: evt.event });
      if (!ws) return;
      await query("UPDATE workspaces SET cancel_at_period_end = false, updated_at = now() WHERE id = $1", [ws.id]);
      return;
    }
    case "invoice.payment_failed": {
      const ws = await findWorkspaceForSubscription({ ...d, event: evt.event });
      if (!ws) return;
      const grace = ws.grace_until ? parseDate(ws.grace_until) : null;
      const newGrace = grace && grace > new Date() ? grace : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
      await query("UPDATE workspaces SET subscription_status = 'past_due', grace_until = $2, updated_at = now() WHERE id = $1", [ws.id, newGrace]);
      await enqueue("send_billing_notice", { workspaceId: ws.id, kind: "payment_failed" });
      return;
    }
    case "invoice.update":
    case "invoice.create": {
      const ws = await findWorkspaceForSubscription({ ...d, event: evt.event });
      if (!ws) return;
      const status = String(d.status ?? "").toLowerCase();
      if (status === "success" || status === "paid") {
        const paidAt = parseDate(d.paid_at) ?? new Date();
        const next = parseDate(d.next_payment_date);
        const now = new Date();
        const existingEnd = parseDate(ws.current_period_end);
        const base = existingEnd && existingEnd > now ? existingEnd : paidAt;
        const cycle: BillingCycle = ws.billing_cycle === "annual" ? "annual" : "monthly";
        await query(
          `UPDATE workspaces SET subscription_status = 'active', grace_until = NULL, current_period_start = COALESCE(current_period_start, $2),
                  current_period_end = COALESCE($3, $4), updated_at = now() WHERE id = $1`,
          [ws.id, paidAt, next, addMonths(base, cycleMonths(cycle))],
        );
        await enqueue("apply_workspace_state", { workspaceId: ws.id });
      } else if (status === "failed") {
        const grace = ws.grace_until ? parseDate(ws.grace_until) : null;
        const newGrace = grace && grace > new Date() ? grace : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
        await query("UPDATE workspaces SET subscription_status = 'past_due', grace_until = $2, updated_at = now() WHERE id = $1", [ws.id, newGrace]);
        await enqueue("send_billing_notice", { workspaceId: ws.id, kind: "payment_failed" });
      }
      return;
    }
    default:
      return;
  }
}

export async function startTrial(workspaceId: string, user: UserRow): Promise<WorkspaceRow> {
  const ws = await one<WorkspaceRow>("SELECT * FROM workspaces WHERE id = $1", [workspaceId]);
  if (!ws) throw new BillingError("Workspace not found", 404);
  if (ws.trial_used) throw new BillingError("This workspace has already used its 7-day trial.", 409);
  if (ws.subscription_status !== "inactive" && ws.subscription_status !== "canceled") {
    throw new BillingError("You're already on a plan.", 409);
  }
  if (await trialRequiresGithub()) {
    if (!user.github_id) throw new BillingError("Connect your GitHub account first — trials require a GitHub account.", 403);
  }
  const now = new Date();
  const ends = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const updated = await one<WorkspaceRow>(
    `UPDATE workspaces SET subscription_status = 'trialing', plan_code = 'trial', trial_used = true, trial_ends_at = $2,
            renewal_mode = 'momo', grace_until = NULL, suspended_at = NULL, updated_at = now()
      WHERE id = $1 RETURNING *`,
    [workspaceId, ends],
  );
  if (!updated) throw new BillingError("Could not start trial", 500);
  await enqueue("apply_workspace_state", { workspaceId });
  await enqueue("send_billing_notice", { workspaceId, kind: "trial_started" });
  return updated;
}

const GRACE_DAYS = 5;

export async function reconcileAll(): Promise<void> {
  const now = new Date();

  const trialEnded = await query<WorkspaceRow>(
    "UPDATE workspaces SET subscription_status = 'past_due', grace_until = now() + interval '5 days', updated_at = now() WHERE subscription_status = 'trialing' AND trial_ends_at <= now() RETURNING *",
  );
  for (const ws of trialEnded) {
    await enqueue("send_billing_notice", { workspaceId: ws.id, kind: "trial_ended" });
  }

  const suspend = await query<WorkspaceRow>(
    "UPDATE workspaces SET subscription_status = 'suspended', suspended_at = now(), updated_at = now() WHERE subscription_status = 'past_due' AND grace_until IS NOT NULL AND grace_until <= now() RETURNING *",
  );
  for (const ws of suspend) {
    await enqueue("apply_workspace_state", { workspaceId: ws.id });
    await enqueue("send_billing_notice", { workspaceId: ws.id, kind: "suspended" });
  }

  const canceled = await query<WorkspaceRow>(
    "UPDATE workspaces SET subscription_status = 'canceled', suspended_at = now(), updated_at = now() WHERE subscription_status = 'active' AND cancel_at_period_end = true AND current_period_end IS NOT NULL AND current_period_end <= now() RETURNING *",
  );
  for (const ws of canceled) {
    await enqueue("apply_workspace_state", { workspaceId: ws.id });
    await enqueue("send_billing_notice", { workspaceId: ws.id, kind: "canceled" });
  }

  const manualDue = await query<WorkspaceRow>(
    "SELECT * FROM workspaces WHERE subscription_status = 'active' AND renewal_mode = 'momo' AND current_period_end IS NOT NULL AND current_period_end <= now()",
  );
  for (const ws of manualDue) {
    const grace = new Date(now.getTime() + GRACE_DAYS * 24 * 60 * 60 * 1000);
    await query("UPDATE workspaces SET subscription_status = 'past_due', grace_until = $2, updated_at = now() WHERE id = $1", [ws.id, grace]);
    await enqueue("send_billing_notice", { workspaceId: ws.id, kind: "payment_failed" });
  }

  const reminders = await query<WorkspaceRow>(
    `SELECT * FROM workspaces
      WHERE subscription_status = 'active' AND renewal_mode = 'momo'
        AND current_period_end IS NOT NULL
        AND current_period_end > now() AND current_period_end <= now() + interval '3 days'
        AND (renewal_reminder_for IS NULL OR renewal_reminder_for <> current_period_end)`,
  );
  for (const ws of reminders) {
    await query("UPDATE workspaces SET renewal_reminder_for = current_period_end, updated_at = now() WHERE id = $1", [ws.id]);
    await enqueue("send_billing_notice", { workspaceId: ws.id, kind: "renewal_reminder" });
  }

  const staleCard = await query<WorkspaceRow>(
    `SELECT * FROM workspaces
      WHERE subscription_status = 'active' AND renewal_mode = 'card'
        AND current_period_end IS NOT NULL AND current_period_end + interval '3 days' <= now()`,
  );
  for (const ws of staleCard) {
    const grace = new Date(now.getTime() + GRACE_DAYS * 24 * 60 * 60 * 1000);
    await query("UPDATE workspaces SET subscription_status = 'past_due', grace_until = $2, updated_at = now() WHERE id = $1", [ws.id, grace]);
    await enqueue("send_billing_notice", { workspaceId: ws.id, kind: "payment_failed" });
  }

  // Keep dedicated-node flag in sync with the current plan for live workspaces.
  await query(
    `UPDATE workspaces SET dedicated_node = (plan_code = 'team'), updated_at = now()
      WHERE subscription_status IN ('active', 'trialing', 'past_due') AND dedicated_node <> (plan_code = 'team')`,
  );
}

export async function takeUsageSnapshots(): Promise<void> {
  await query(
    `INSERT INTO usage_snapshots (workspace_id, apps_count, running_apps)
     SELECT w.id,
            (SELECT count(*) FROM apps a WHERE a.workspace_id = w.id AND a.status <> 'deleted'),
            (SELECT count(*) FROM apps a WHERE a.workspace_id = w.id AND a.status IN ('running', 'deploying'))
       FROM workspaces w
      WHERE w.subscription_status IN ('active', 'trialing', 'past_due')`,
  );
  await query("DELETE FROM usage_snapshots WHERE captured_at < now() - interval '30 days'");
}

export async function verifyAndSettleReturn(reference: string): Promise<{ ok: boolean; message: string; workspaceId?: string }> {
  const payment = await one<PaymentRow>("SELECT * FROM payments WHERE reference = $1", [reference]);
  if (!payment) return { ok: false, message: "We couldn't find that payment." };
  if (payment.status === "success") return { ok: true, message: "Payment confirmed.", workspaceId: payment.workspace_id };
  const secret = await paystackSecret();
  if (!secret) return { ok: false, message: "Payments are not configured." };
  try {
    const tx = await verifyTransaction(reference);
    const result = await settlePayment(reference, tx as unknown as Record<string, unknown>);
    if (result.settled) return { ok: true, message: "Payment confirmed — your workspace is active.", workspaceId: payment.workspace_id };
    return { ok: false, message: `Payment not confirmed yet (${result.reason}). If you were charged, it will activate automatically within a minute.` };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Could not verify payment" };
  }
}

export function planDisplayName(code: string): string {
  return isPlanCode(code) ? PLANS[code].name : code;
}
