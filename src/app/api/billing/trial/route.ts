import { NextResponse } from "next/server";
import { getApiContext, isOwner } from "@/lib/api-auth";
import { logAudit } from "@/lib/audit";
import { BillingError, startTrial } from "@/lib/billing";
import { clientIp, isSameOrigin, jsonError } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const ctx = await getApiContext();
  if (!ctx) return jsonError("Sign in to continue", 401);
  if (!isOwner(ctx.role)) return jsonError("Only the workspace owner can start the trial", 403);
  try {
    await startTrial(ctx.workspace.id, ctx.user);
    await logAudit({
      workspaceId: ctx.workspace.id,
      userId: ctx.user.id,
      actorEmail: ctx.user.email,
      action: "billing.trial_start",
      targetType: "workspace",
      targetId: ctx.workspace.id,
      ip: clientIp(req),
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof BillingError) return jsonError(err.message, err.status);
    console.error("start trial failed", err);
    return jsonError("Could not start the trial. Try again.", 500);
  }
}
