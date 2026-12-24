import "server-only";
import { reconcileAll, takeUsageSnapshots } from "./billing";
import { runJob } from "./jobs";
import { claimJobs, completeJob, failJob, recoverStaleJobs } from "./queue";

const WORKER_ID = `zo-worker-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;

declare global {
  // eslint-disable-next-line no-var
  var __zoWorkerStarted: boolean | undefined;
  // eslint-disable-next-line no-var
  var __zoWorkerBusy: boolean | undefined;
  // eslint-disable-next-line no-var
  var __zoLastReconcile: number | undefined;
  // eslint-disable-next-line no-var
  var __zoLastUsage: number | undefined;
}

export async function workerTick(): Promise<void> {
  if (globalThis.__zoWorkerBusy) return;
  globalThis.__zoWorkerBusy = true;
  try {
    const jobs = await claimJobs(WORKER_ID, 3);
    for (const job of jobs) {
      try {
        await runJob(job);
        await completeJob(job.id);
      } catch (err) {
        console.error(`[worker] job ${job.kind}#${job.id} failed:`, err instanceof Error ? err.message : err);
        await failJob(job, err);
      }
    }
    const now = Date.now();
    if (!globalThis.__zoLastReconcile || now - globalThis.__zoLastReconcile > 60_000) {
      globalThis.__zoLastReconcile = now;
      await reconcileAll();
    }
    if (!globalThis.__zoLastUsage || now - globalThis.__zoLastUsage > 300_000) {
      globalThis.__zoLastUsage = now;
      await takeUsageSnapshots();
    }
  } finally {
    globalThis.__zoWorkerBusy = false;
  }
}

export function startWorker(): void {
  if (globalThis.__zoWorkerStarted) return;
  globalThis.__zoWorkerStarted = true;
  console.log(`[zo-worker] started ${WORKER_ID}`);
  recoverStaleJobs().catch((e) => console.error("[zo-worker] recover failed", e));
  const timer = setInterval(() => {
    workerTick().catch((e) => console.error("[zo-worker] tick error", e instanceof Error ? e.message : e));
  }, 3000);
  // Do not keep the process alive solely for the worker in tests/CLI.
  if (typeof timer.unref === "function") timer.unref();
  setTimeout(() => {
    workerTick().catch((e) => console.error("[zo-worker] initial tick error", e instanceof Error ? e.message : e));
  }, 800);
}
