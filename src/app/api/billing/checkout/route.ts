import { NextResponse } from "next/server";
import { getApiContext, isOwner } from "@/lib/api-auth";
import { logAudit } from "@/lib/audit";
import { BillingError, createCheckout } from "@/lib/billing";
import { clientIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { PaystackError } from "@/lib/paystack";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const ctx = await getApiContext();
  if (!ctx) return jsonError("Sign in to continue", 401);
  if (!isOwner(ctx.role)) return jsonError("Only the workspace owner can manage billing", 403);
  const body = await readJson<{ plan?: string; cycle?: string; mode?: string; renew?: boolean }>(req);
  if (!body) return jsonError("Invalid request");
  try {
    const res = await createCheckout({
      workspace: ctx.workspace,
      user: ctx.user,
      plan: body.plan ?? "",
      cycle: body.cycle ?? "monthly",
      mode: body.mode ?? "card",
      renew: Boolean(body.renew),
    });
    await logAudit({
      workspaceId: ctx.workspace.id,
      userId: ctx.user.id,
      actorEmail: ctx.user.email,
      action: "billing.checkout_start",
      targetType: "payment",
      targetId: res.reference,
      detail: { plan: body.plan ?? "", cycle: body.cycle ?? "monthly", mode: body.mode ?? "card", renew: Boolean(body.renew) },
      ip: clientIp(req),
    });
    return NextResponse.json({ ok: true, url: res.authorization_url, reference: res.reference });
  } catch (err) {
    if (err instanceof BillingError || err instanceof PaystackError) return jsonError(err.message, err.status);
    console.error("checkout failed", err);
    return jsonError("Could not start checkout. Try again.", 500);
  }
}
