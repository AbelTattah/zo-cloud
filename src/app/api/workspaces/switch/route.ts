import { NextResponse } from "next/server";
import { getApiContext } from "@/lib/api-auth";
import { isSameOrigin, jsonError, readJson } from "@/lib/http";
import { getWorkspaceRole, setActiveWorkspace } from "@/lib/workspaces";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const ctx = await getApiContext();
  if (!ctx) return jsonError("Sign in to continue", 401);
  const body = await readJson<{ workspaceId?: string }>(req);
  const workspaceId = body?.workspaceId ?? "";
  const role = await getWorkspaceRole(workspaceId, ctx.user.id);
  if (!role) return jsonError("You don't have access to that workspace", 403);
  await setActiveWorkspace(workspaceId);
  return NextResponse.json({ ok: true, redirect: "/dashboard" });
}
