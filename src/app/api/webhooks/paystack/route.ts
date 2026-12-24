import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { eventBelongsToUs, handlePaystackEvent } from "@/lib/billing";
import { query } from "@/lib/db";
import { verifyWebhookSignature, type PaystackEvent } from "@/lib/paystack";
import { paystackRelayUrl, paystackSecret } from "@/lib/settings";

export const runtime = "nodejs";

/**
 * POST /api/webhooks/paystack — Paystack event receiver.
 *
 *  - HMAC-SHA512 of the raw body is verified before anything else.
 *  - Our events (charge.success matching a server-created payment intent, or
 *    subscription/invoice events matching one of our workspaces) are claimed
 *    exactly once and applied to Postgres. Slow work is queued for the worker.
 *  - Any other event on the shared Paystack account is relayed byte-for-byte
 *    (same signature) to PAYSTACK_WEBHOOK_RELAY_URL so existing apps keep working.
 */
export async function POST(req: Request) {
  const secret = await paystackSecret();
  if (!secret) return NextResponse.json({ error: "Paystack not configured" }, { status: 503 });
  const raw = await req.text();
  const signature = req.headers.get("x-paystack-signature");
  if (!verifyWebhookSignature(raw, signature, secret)) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

  let evt: PaystackEvent;
  try {
    evt = JSON.parse(raw) as PaystackEvent;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!evt?.event || typeof evt.data !== "object" || evt.data === null) return NextResponse.json({ error: "Malformed event" }, { status: 400 });

  let ours = false;
  try {
    ours = await eventBelongsToUs(evt);
  } catch (err) {
    console.error("paystack event classification failed", err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }

  if (!ours) {
    const relay = await paystackRelayUrl();
    if (!relay) return NextResponse.json({ ok: true, ignored: "not ours" });
    try {
      const res = await fetch(relay, {
        method: "POST",
        headers: { "content-type": "application/json", "x-paystack-signature": signature ?? "" },
        body: raw,
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok && res.status >= 500) return NextResponse.json({ error: "Relay failed" }, { status: 502 });
      return NextResponse.json({ ok: true, relayed: true, relayStatus: res.status });
    } catch (err) {
      console.error("paystack relay failed", err);
      return NextResponse.json({ error: "Relay failed" }, { status: 502 });
    }
  }

  const d = evt.data;
  const identity = d.id ?? d.reference ?? d.subscription_code ?? (d.customer as { customer_code?: string } | undefined)?.customer_code ?? createHash("sha256").update(raw).digest("hex").slice(0, 24);
  const eventKey = `evt:${evt.event}:${identity}:${d.status ?? ""}`;

  try {
    const claimed = await query<{ event_key: string }>(
      "INSERT INTO paystack_events (event_key, event_type) VALUES ($1, $2) ON CONFLICT (event_key) DO NOTHING RETURNING event_key",
      [eventKey, evt.event],
    );
    if (claimed.length === 0) return NextResponse.json({ ok: true, deduped: true });
    try {
      await handlePaystackEvent(evt);
      return NextResponse.json({ ok: true });
    } catch (err) {
      await query("DELETE FROM paystack_events WHERE event_key = $1", [eventKey]).catch(() => undefined);
      throw err;
    }
  } catch (err) {
    console.error(`paystack webhook failed for ${evt.event}`, err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
