import "server-only";
import { query } from "./db";

export interface AuditEntry {
  workspaceId?: string | null;
  userId?: string | null;
  actorEmail?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  detail?: Record<string, unknown>;
  ip?: string | null;
}

export async function logAudit(entry: AuditEntry): Promise<void> {
  try {
    await query(
      "INSERT INTO audit_logs (workspace_id, user_id, actor_email, action, target_type, target_id, detail, ip) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
      [
        entry.workspaceId ?? null,
        entry.userId ?? null,
        entry.actorEmail ?? null,
        entry.action,
        entry.targetType ?? null,
        entry.targetId ?? null,
        JSON.stringify(entry.detail ?? {}),
        entry.ip ?? null,
      ],
    );
  } catch (err) {
    console.error("audit log failed", err instanceof Error ? err.message : err);
  }
}
