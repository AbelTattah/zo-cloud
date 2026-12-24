import "server-only";
import { coolifyHealth } from "./coolify";
import { one } from "./db";
import { paystackBalance } from "./paystack";
import { paystackSecret } from "./settings";

export interface StatusComponent {
  name: string;
  ok: boolean;
  detail: string;
}

export interface PlatformStatus {
  ok: boolean;
  checkedAt: string;
  components: StatusComponent[];
}

export async function getPlatformStatus(): Promise<PlatformStatus> {
  const components: StatusComponent[] = [];

  try {
    await one("SELECT 1 AS ok");
    components.push({ name: "Dashboard & API", ok: true, detail: "Operational" });
  } catch {
    components.push({ name: "Dashboard & API", ok: false, detail: "Database unreachable" });
  }

  try {
    const dbStart = Date.now();
    await one("SELECT 1 AS ok");
    components.push({ name: "Platform database", ok: true, detail: `Responding in ${Date.now() - dbStart} ms` });
  } catch {
    components.push({ name: "Platform database", ok: false, detail: "Unreachable" });
  }

  try {
    const coolify = await coolifyHealth();
    components.push({ name: "Deploy engine", ok: coolify.ok, detail: coolify.ok ? "Operational" : "Degraded" });
  } catch {
    components.push({ name: "Deploy engine", ok: false, detail: "Degraded" });
  }

  const hasPaystack = Boolean(await paystackSecret().catch(() => null));
  if (hasPaystack) {
    const paystack = await paystackBalance();
    components.push({ name: "Payments (Paystack)", ok: paystack.ok, detail: paystack.ok ? "Operational" : "Degraded" });
  } else {
    components.push({ name: "Payments (Paystack)", ok: true, detail: "Not configured yet" });
  }

  try {
    const snap = await one<{ last: string | null }>("SELECT max(captured_at)::text AS last FROM usage_snapshots");
    const active = await one<{ n: string }>("SELECT count(*)::text AS n FROM workspaces WHERE subscription_status IN ('active','trialing','past_due')");
    if (Number(active?.n ?? 0) === 0) {
      components.push({ name: "Background worker", ok: true, detail: "Idle" });
    } else if (snap?.last && Date.now() - new Date(snap.last).getTime() < 12 * 60_000) {
      components.push({ name: "Background worker", ok: true, detail: "Running" });
    } else {
      components.push({ name: "Background worker", ok: false, detail: "No recent heartbeat" });
    }
  } catch {
    components.push({ name: "Background worker", ok: false, detail: "Unknown" });
  }

  return { ok: components.every((c) => c.ok), checkedAt: new Date().toISOString(), components };
}
