export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.ZO_WORKER_DISABLED === "1") return;
  if (!process.env.DATABASE_URL) return;
  try {
    if (process.env.NODE_ENV === "production") {
      const guard = await import("./lib/deploy-guard");
      const schema = await guard.ensureSchema();
      if (schema.applied) console.log(`[deploy-guard] schema ready (${schema.ok ? "all objects present" : `still missing: ${schema.missing.join(", ")}`})`);
      const timer = setTimeout(() => {
        guard.notifyDeployHealth().catch((err) => console.error("[deploy-guard] notify failed", err));
      }, 20_000);
      (timer as { unref?: () => void }).unref?.();
    }
    const mod = await import("./lib/worker");
    mod.startWorker();
  } catch (err) {
    console.error("[zo-worker] failed to start", err);
  }
}
