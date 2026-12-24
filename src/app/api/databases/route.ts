import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { canManage, getApiContext } from "@/lib/api-auth";
import { logAudit } from "@/lib/audit";
import { query, withTransaction } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { enqueue } from "@/lib/queue";
import type { DatabaseRow } from "@/lib/types";
import { countDatabases, isUsableWorkspace, planFor, randomSuffix, subscriptionBlocker } from "@/lib/workspaces";

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 22) || "db"
  );
}

async function uniqueDbSubdomain(name: string): Promise<string> {
  const base = slugify(name);
  for (let i = 0; i < 15; i++) {
    const candidate = `${base}-db-${randomSuffix(4)}`;
    const a = await query("SELECT 1 FROM databases WHERE subdomain = $1", [candidate]);
    const b = await query("SELECT 1 FROM apps WHERE subdomain = $1", [candidate]);
    if (a.length === 0 && b.length === 0) return candidate;
  }
  return `postgres-${Date.now().toString(36)}`;
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const ctx = await getApiContext();
  if (!ctx) return jsonError("Sign in to continue", 401);
  if (!canManage(ctx.role)) return jsonError("Only owners and admins can create databases", 403);
  if (!isUsableWorkspace(ctx.workspace)) return jsonError(subscriptionBlocker(ctx.workspace) ?? "Workspace is not active", 402);
  const body = await readJson<{ name?: string }>(req);
  const name = (body?.name ?? "").trim().slice(0, 50);
  if (name.length < 1) return jsonError("Give your database a name");
  const plan = planFor(ctx.workspace);
  const existing = await countDatabases(ctx.workspace.id);
  if (existing >= plan.databases) {
    return jsonError(plan.databases === 0 ? "Managed databases start on the Starter plan." : `Your ${plan.name} plan includes ${plan.databases} managed database${plan.databases === 1 ? "" : "s"}. Upgrade for more.`, 402);
  }
  const subdomain = await uniqueDbSubdomain(name);
  const password = randomBytes(18).toString("hex");
  const db = await withTransaction(async (client) => {
    const res = await client.query<DatabaseRow>(
      "INSERT INTO databases (workspace_id, name, subdomain, kind, password, status) VALUES ($1, $2, $3, 'postgresql', $4, 'provisioning') RETURNING *",
      [ctx.workspace.id, name, subdomain, password],
    );
    return res.rows[0];
  });
  await enqueue("provision_database", { dbId: db.id });
  await logAudit({
    workspaceId: ctx.workspace.id,
    userId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "database.create",
    targetType: "database",
    targetId: db.id,
    detail: { name, subdomain },
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true, dbId: db.id, redirect: `/dashboard/databases/${db.id}` });
}
