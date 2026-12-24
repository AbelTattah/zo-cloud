import { NextResponse } from "next/server";
import { reconcileAll } from "@/lib/billing";
import { getCurrentUser } from "@/lib/auth";
import { isSameOrigin, jsonError } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!user.is_admin) return jsonError("Admin only", 403);
  await reconcileAll();
  return NextResponse.json({ ok: true });
}
