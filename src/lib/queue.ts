import "server-only";
import { query } from "./db";
import type { JobRow } from "./types";

export async function enqueue(kind: string, payload: Record<string, unknown> = {}, runAt?: Date, maxAttempts = 6): Promise<string> {
  const rows = await query<{ id: string }>(
    "INSERT INTO jobs (kind, payload, run_at, max_attempts) VALUES ($1, $2, $3, $4) RETURNING id",
    [kind, JSON.stringify(payload), runAt ?? new Date(), maxAttempts],
  );
  return rows[0].id;
}

export async function claimJobs(workerId: string, limit = 4): Promise<JobRow[]> {
  const rows = await query<JobRow>(
    `UPDATE jobs
        SET status = 'processing', locked_by = $1, locked_at = now(), attempts = attempts + 1, updated_at = now()
      WHERE id IN (
        SELECT id FROM jobs
         WHERE status = 'pending' AND run_at <= now()
         ORDER BY id ASC
         LIMIT $2
         FOR UPDATE SKIP LOCKED
      )
      RETURNING id::text AS id, kind, payload, status, run_at::text AS run_at, attempts, max_attempts, last_error`,
    [workerId, limit],
  );
  return rows;
}

export async function completeJob(id: string): Promise<void> {
  await query("UPDATE jobs SET status = 'done', locked_by = NULL, locked_at = NULL, updated_at = now() WHERE id = $1", [id]);
}

export async function failJob(job: JobRow, error: unknown): Promise<void> {
  const message = (error instanceof Error ? error.message : String(error)).slice(0, 1000);
  if (job.attempts >= job.max_attempts) {
    await query("UPDATE jobs SET status = 'failed', last_error = $2, locked_by = NULL, locked_at = NULL, updated_at = now() WHERE id = $1", [job.id, message]);
    return;
  }
  const delayMs = Math.min(60_000, 5000 * 2 ** Math.min(job.attempts, 4));
  await query(
    `UPDATE jobs SET status = 'pending', last_error = $2, locked_by = NULL, locked_at = NULL,
            run_at = now() + ($3 || ' milliseconds')::interval, updated_at = now()
      WHERE id = $1`,
    [job.id, message, String(delayMs)],
  );
}

export async function recoverStaleJobs(): Promise<void> {
  await query("UPDATE jobs SET status = 'pending', locked_by = NULL, locked_at = NULL, updated_at = now() WHERE status = 'processing' AND locked_at < now() - interval '10 minutes'");
}

export async function enqueueUnique(kind: string, payloadKey: string, payload: Record<string, unknown>, delayMs = 0): Promise<void> {
  const existing = await query<{ id: string }>(
    "SELECT id FROM jobs WHERE kind = $1 AND status = 'pending' AND payload->>'key' = $2 LIMIT 1",
    [kind, payloadKey],
  );
  if (existing.length > 0) return;
  await enqueue(kind, { ...payload, key: payloadKey }, new Date(Date.now() + delayMs));
}
