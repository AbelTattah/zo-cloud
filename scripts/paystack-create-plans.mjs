// Creates (or reuses) the Tattah Cloud Paystack plans and prints a JSON map of env keys -> plan codes.
import { writeFileSync } from "node:fs";

const secret = process.env.PAYSTACK_SECRET_KEY;
if (!secret) {
  console.error("PAYSTACK_SECRET_KEY is required");
  process.exit(1);
}

const SITE = process.env.APP_URL || "https://cloud.184.196.254.1.sslip.io";

const PLANS = [
  { key: "PAYSTACK_PLAN_STARTER_MONTHLY", name: "Tattah Cloud Starter (Monthly)", amount: 4900, interval: "monthly", desc: "Starter plan, billed monthly" },
  { key: "PAYSTACK_PLAN_STARTER_ANNUAL", name: "Tattah Cloud Starter (Annual)", amount: 49000, interval: "annually", desc: "Starter plan, billed yearly (2 months free)" },
  { key: "PAYSTACK_PLAN_PRO_MONTHLY", name: "Tattah Cloud Pro (Monthly)", amount: 14900, interval: "monthly", desc: "Pro plan, billed monthly" },
  { key: "PAYSTACK_PLAN_PRO_ANNUAL", name: "Tattah Cloud Pro (Annual)", amount: 149000, interval: "annually", desc: "Pro plan, billed yearly (2 months free)" },
  { key: "PAYSTACK_PLAN_TEAM_MONTHLY", name: "Tattah Cloud Team (Monthly)", amount: 39900, interval: "monthly", desc: "Team plan, billed monthly" },
  { key: "PAYSTACK_PLAN_TEAM_ANNUAL", name: "Tattah Cloud Team (Annual)", amount: 399000, interval: "annually", desc: "Team plan, billed yearly (2 months free)" },
];

async function api(path, init = {}) {
  const res = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.status === false) {
    throw new Error(`${init.method || "GET"} ${path} failed (${res.status}): ${json.message || "unknown"}`);
  }
  return json;
}

const existing = await api("/plan?per_page=100");
const byName = new Map();
for (const p of existing.data || []) byName.set(p.name, p);

const out = {};
for (const p of PLANS) {
  let plan = byName.get(p.name);
  if (!plan) {
    const created = await api("/plan", {
      method: "POST",
      body: JSON.stringify({ name: p.name, interval: p.interval, amount: p.amount, currency: "GHS", description: p.desc, send_invoices: true, send_sms: false }),
    });
    plan = created.data;
  }
  out[p.key] = plan.plan_code;
  console.log(`${p.key}=${plan.plan_code} (${p.name}, ${p.amount} pesewas/${p.interval})`);
}

const target = process.argv[2];
if (target) {
  writeFileSync(target, JSON.stringify(out, null, 2));
  console.log(`Wrote ${target}`);
} else {
  console.log(JSON.stringify(out));
}
