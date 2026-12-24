import { NextResponse } from "next/server";
import { getPlatformStatus } from "@/lib/status";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getPlatformStatus();
  return NextResponse.json(status, { status: status.ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
