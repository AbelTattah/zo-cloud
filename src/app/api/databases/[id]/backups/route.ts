import { NextResponse } from "next/server";
import { canManage, getApiContext } from "@/lib/api-auth";
import { logAudit } from "@/lib/audit";
import {
  createDatabaseBackupSchedule,
  deleteDatabaseBackupSchedule,
  listDatabaseBackups,
  updateDatabaseBackupSchedule,
} from "@/lib/coolify";
import { one } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import type { DatabaseRow } from "@/lib/types";
import { planFor } from "@/lib/workspaces";

const DEFAULT_FREQUENCY = "0 2 * * *";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const api = await getApiContext();
  if (!api) return jsonError("Sign in to continue", 401);
  if (!canManage(api.role)) return jsonError("Only owners and admins can manage backups", 403);
  const plan = planFor(api.workspace);
  if (!plan.backups) return jsonError("Backups are included on Pro and Team plans. Upgrade to turn them on.", 402);
  const { id } = await ctx.params;
  const db = await one<DatabaseRow>("SELECT * FROM databases WHERE id = $1 AND workspace_id = $2 AND status <> 'deleted'", [id, api.workspace.id]);
  if (!db) return jsonError("Database not found", 404);
  if (!db.coolify_db_uuid || db.status !== "running") return jsonError("Database isn't running yet", 409);
  const body = await readJson<{ action?: string; frequency?: string; backupUuid?: string }>(req);
  const action = body?.action ?? "";
  try {
    if (action === "schedule") {
      await createDatabaseBackupSchedule(db.coolify_db_uuid, DEFAULT_FREQUENCY);
      await logAudit({
        workspaceId: api.workspace.id,
        userId: api.user.id,
        actorEmail: api.user.email,
        action: "backup.schedule",
        targetType: "database",
        targetId: db.id,
        detail: { name: db.name },
        ip: clientIp(req),
      });
      return NextResponse.json({ ok: true, note: "Daily backups at 02:00 UTC are on (7 kept)." });
    }
    if (action === "run") {
      const backups = await listDatabaseBackups(db.coolify_db_uuid);
      const existing = backups[0];
      if (existing && typeof existing.uuid === "string") {
        await updateDatabaseBackupSchedule(db.coolify_db_uuid, existing.uuid, {
          frequency: typeof existing.frequency === "string" && existing.frequency ? existing.frequency : DEFAULT_FREQUENCY,
          enabled: true,
          backup_now: true,
        });
      } else {
        await createDatabaseBackupSchedule(db.coolify_db_uuid, DEFAULT_FREQUENCY, true);
      }
      await logAudit({
        workspaceId: api.workspace.id,
        userId: api.user.id,
        actorEmail: api.user.email,
        action: "backup.run",
        targetType: "database",
        targetId: db.id,
        detail: { name: db.name },
        ip: clientIp(req),
      });
      return NextResponse.json({ ok: true, note: "Backup started. It usually finishes in under a minute." });
    }
    if (action === "delete") {
      const backupUuid = body?.backupUuid ?? "";
      if (!backupUuid) return jsonError("Missing backup schedule");
      const backups = await listDatabaseBackups(db.coolify_db_uuid);
      if (!backups.some((b) => b.uuid === backupUuid)) return jsonError("Backup schedule not found", 404);
      await deleteDatabaseBackupSchedule(db.coolify_db_uuid, backupUuid);
      await logAudit({
        workspaceId: api.workspace.id,
        userId: api.user.id,
        actorEmail: api.user.email,
        action: "backup.delete",
        targetType: "database",
        targetId: db.id,
        detail: { name: db.name, backupUuid },
        ip: clientIp(req),
      });
      return NextResponse.json({ ok: true });
    }
    return jsonError("Unknown backup action");
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Backup request failed", 502);
  }
}
