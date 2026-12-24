import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { verifyAndSettleReturn } from "@/lib/billing";
import { one } from "@/lib/db";
import { appUrl } from "@/lib/settings";
import type { PaymentRow } from "@/lib/types";
import { getWorkspaceRole, setActiveWorkspace } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const base = await appUrl();
  const reference = new URL(req.url).searchParams.get("reference") ?? "";
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(`${base}/login`);
  if (!reference) return NextResponse.redirect(`${base}/dashboard/billing?status=fail&message=${encodeURIComponent("Missing payment reference")}`);
  const payment = await one<PaymentRow>("SELECT * FROM payments WHERE reference = $1", [reference]);
  if (!payment) return NextResponse.redirect(`${base}/dashboard/billing?status=fail&message=${encodeURIComponent("We couldn't find that payment")}`);
  const role = await getWorkspaceRole(payment.workspace_id, user.id);
  if (!role) return NextResponse.redirect(`${base}/dashboard/billing?status=fail&message=${encodeURIComponent("That payment belongs to another workspace")}`);
  await setActiveWorkspace(payment.workspace_id);
  const result = await verifyAndSettleReturn(reference);
  const status = result.ok ? "ok" : "pending";
  return NextResponse.redirect(`${base}/dashboard/billing?status=${status}&message=${encodeURIComponent(result.message)}`);
}
