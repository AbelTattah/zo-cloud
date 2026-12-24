export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.ZO_WORKER_DISABLED === "1") return;
  if (!process.env.DATABASE_URL) return;
  try {
    const mod = await import("./lib/worker");
    mod.startWorker();
  } catch (err) {
    console.error("[zo-worker] failed to start", err);
  }
}
