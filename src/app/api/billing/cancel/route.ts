import { NextResponse } from "next/server";
import { getApiContext, isOwner } from "@/lib/api-auth";
import { logAudit } from "@/lib/audit";
import { query } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { disableSubscription, enableSubscription } from "@/lib/paystack";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const ctx = await getApiContext();
  if (!ctx) return jsonError("Sign in to continue", 401);
  if (!isOwner(ctx.role)) return jsonError("Only the workspace owner can manage billing", 403);
  const body = await readJson<{ action?: string }>(req);
  const ws = ctx.workspace;
  if (body?.action === "cancel") {
    if (ws.renewal_mode === "card" && ws.paystack_subscription_code && ws.paystack_email_token) {
      try {
        await disableSubscription(ws.paystack_subscription_code, ws.paystack_email_token);
      } catch (err) {
        return jsonError(`Paystack could not cancel the renewal: ${err instanceof Error ? err.message : "unknown error"}`, 502);
      }
    }
    await query("UPDATE workspaces SET cancel_at_period_end = true, updated_at = now() WHERE id = $1", [ws.id]);
    await logAudit({
      workspaceId: ws.id,
      userId: ctx.user.id,
      actorEmail: ctx.user.email,
      action: "billing.cancel",
      targetType: "workspace",
      targetId: ws.id,
      detail: { plan: ws.plan_code },
      ip: clientIp(req),
    });
    return NextResponse.json({ ok: true, note: "Your plan stays active until the end of the current period." });
  }
  if (body?.action === "resume") {
    if (ws.renewal_mode === "card" && ws.paystack_subscription_code && ws.paystack_email_token) {
      try {
        await enableSubscription(ws.paystack_subscription_code, ws.paystack_email_token);
      } catch (err) {
        return jsonError(`Paystack could not re-enable the renewal: ${err instanceof Error ? err.message : "unknown error"}`, 502);
      }
    }
    await query("UPDATE workspaces SET cancel_at_period_end = false, updated_at = now() WHERE id = $1", [ws.id]);
    await logAudit({
      workspaceId: ws.id,
      userId: ctx.user.id,
      actorEmail: ctx.user.email,
      action: "billing.resume",
      targetType: "workspace",
      targetId: ws.id,
      detail: { plan: ws.plan_code },
      ip: clientIp(req),
    });
    return NextResponse.json({ ok: true, note: "Renewal is back on." });
  }
  return jsonError("Unknown action");
}
