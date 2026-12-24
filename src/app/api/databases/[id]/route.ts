import { NextResponse } from "next/server";
import { canManage, getApiContext } from "@/lib/api-auth";
import { logAudit } from "@/lib/audit";
import { one, query } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError } from "@/lib/http";
import { enqueue } from "@/lib/queue";
import type { DatabaseRow } from "@/lib/types";

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const api = await getApiContext();
  if (!api) return jsonError("Sign in to continue", 401);
  if (!canManage(api.role)) return jsonError("Only owners and admins can delete databases", 403);
  const { id } = await ctx.params;
  const db = await one<DatabaseRow>("SELECT * FROM databases WHERE id = $1 AND workspace_id = $2 AND status <> 'deleted'", [id, api.workspace.id]);
  if (!db) return jsonError("Database not found", 404);
  await query("UPDATE databases SET status = 'deleting', updated_at = now() WHERE id = $1", [db.id]);
  await enqueue("delete_database", { dbId: db.id });
  await logAudit({
    workspaceId: api.workspace.id,
    userId: api.user.id,
    actorEmail: api.user.email,
    action: "database.delete",
    targetType: "database",
    targetId: db.id,
    detail: { name: db.name, subdomain: db.subdomain },
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true, redirect: "/dashboard/databases" });
}
