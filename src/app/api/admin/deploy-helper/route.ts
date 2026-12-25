import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { runDeployChecks } from "@/lib/deploy-guard";
import { jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!user.is_admin) return jsonError("Admin only", 403);
  const fresh = new URL(req.url).searchParams.get("fresh") === "1";
  const report = await runDeployChecks({ fresh });
  return NextResponse.json(report);
}
