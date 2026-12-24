import "server-only";
import crypto from "node:crypto";
import { paystackSecret } from "./settings";

export class PaystackError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const PAYSTACK_BASE = "https://api.paystack.co";

async function psFetch<T = unknown>(path: string, init: { method?: string; body?: unknown; secret?: string } = {}): Promise<T> {
  const secret = init.secret ?? (await paystackSecret());
  if (!secret) throw new PaystackError("Paystack is not configured", 503);
  let res: Response;
  try {
    res = await fetch(`${PAYSTACK_BASE}${path}`, {
      method: init.method ?? "GET",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
  } catch (err) {
    throw new PaystackError(`Paystack is unreachable: ${err instanceof Error ? err.message : "network error"}`, 502);
  }
  const text = await res.text();
  const data = text ? (JSON.parse(text) as { status?: boolean; message?: string; data?: T }) : {};
  if (!res.ok || data.status === false) {
    throw new PaystackError(data.message || `Paystack request failed (${res.status})`, res.status);
  }
  return (data.data ?? data) as T;
}

export interface InitializeInput {
  email: string;
  amountPesewas: number;
  reference: string;
  callbackUrl: string;
  plan?: string;
  channels?: string[];
  metadata?: Record<string, unknown>;
}

export async function initializeTransaction(input: InitializeInput): Promise<{ authorization_url: string; access_code: string; reference: string }> {
  const body: Record<string, unknown> = {
    email: input.email,
    amount: input.amountPesewas,
    reference: input.reference,
    callback_url: input.callbackUrl,
    currency: "GHS",
    metadata: input.metadata ?? {},
  };
  if (input.plan) body.plan = input.plan;
  if (input.channels && input.channels.length > 0) body.channels = input.channels;
  return psFetch("/transaction/initialize", { method: "POST", body });
}

export interface PaystackTransaction {
  status: string;
  reference: string;
  amount: number;
  currency: string;
  paid_at?: string | null;
  customer?: { customer_code?: string; email?: string };
  authorization?: { email_token?: string; authorization_code?: string };
  plan?: { plan_code?: string; subscription_code?: string } | string | null;
  metadata?: Record<string, unknown> | string;
}

export async function verifyTransaction(reference: string): Promise<PaystackTransaction> {
  return psFetch<PaystackTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`);
}

export async function createPaystackPlan(input: { name: string; amountPesewas: number; interval: "monthly" | "annually"; currency?: string }): Promise<{ plan_code: string }> {
  return psFetch<{ plan_code: string }>("/plan", {
    method: "POST",
    body: { name: input.name, amount: input.amountPesewas, interval: input.interval, currency: input.currency ?? "GHS" },
  });
}

export async function listPaystackPlans(): Promise<Array<{ plan_code: string; name: string; amount: number; interval: string; currency: string }>> {
  return psFetch("/plan?perPage=100");
}

export async function paystackBalance(): Promise<{ ok: boolean }> {
  try {
    await psFetch("/balance");
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function disableSubscription(code: string, token: string): Promise<void> {
  await psFetch("/subscription/disable", { method: "POST", body: { code, token } });
}

export async function enableSubscription(code: string, token: string): Promise<void> {
  await psFetch("/subscription/enable", { method: "POST", body: { code, token } });
}

export function verifyWebhookSignature(rawBody: string, signatureHeader: string | null, secret: string): boolean {
  if (!signatureHeader) return false;
  const expected = crypto.createHmac("sha512", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signatureHeader);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export interface PaystackEvent {
  event: string;
  data: Record<string, unknown>;
}
