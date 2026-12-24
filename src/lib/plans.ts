export type PlanCode = "trial" | "starter" | "pro" | "team";
export type PaidPlanCode = Exclude<PlanCode, "trial">;
export type BillingCycle = "monthly" | "annual";
export type CheckoutMode = "card" | "momo";

export interface Plan {
  code: PlanCode;
  name: string;
  tagline: string;
  priceGhs: number;
  annualGhs: number;
  apps: number;
  seats: number;
  memoryMb: number;
  cpus: number;
  customDomains: number;
  databases: number;
  backups: boolean;
  dedicatedNode: boolean;
  features: string[];
}

export const PLANS: Record<PlanCode, Plan> = {
  trial: {
    code: "trial",
    name: "Trial",
    tagline: "Kick the tyres for 7 days",
    priceGhs: 0,
    annualGhs: 0,
    apps: 1,
    seats: 1,
    memoryMb: 512,
    cpus: 0.5,
    customDomains: 0,
    databases: 0,
    backups: false,
    dedicatedNode: false,
    features: ["1 app", "512 MB RAM · 0.5 vCPU", "7 days, GitHub account required", "No card needed"],
  },
  starter: {
    code: "starter",
    name: "Starter",
    tagline: "For solo builders shipping their first product",
    priceGhs: 49,
    annualGhs: 490,
    apps: 3,
    seats: 1,
    memoryMb: 512,
    cpus: 0.5,
    customDomains: 1,
    databases: 1,
    backups: false,
    dedicatedNode: false,
    features: ["3 apps", "512 MB RAM · 0.5 vCPU per app", "1 custom domain", "1 managed Postgres", "Build logs + env vars"],
  },
  pro: {
    code: "pro",
    name: "Pro",
    tagline: "For serious products with real users",
    priceGhs: 149,
    annualGhs: 1490,
    apps: 10,
    seats: 3,
    memoryMb: 1024,
    cpus: 1,
    customDomains: 5,
    databases: 3,
    backups: true,
    dedicatedNode: false,
    features: ["10 apps", "1 GB RAM · 1 vCPU per app", "5 custom domains", "3 managed Postgres databases", "Daily backups + restore", "3 team seats"],
  },
  team: {
    code: "team",
    name: "Team",
    tagline: "For agencies and teams running many apps",
    priceGhs: 399,
    annualGhs: 3990,
    apps: 50,
    seats: 10,
    memoryMb: 2048,
    cpus: 2,
    customDomains: 20,
    databases: 10,
    backups: true,
    dedicatedNode: true,
    features: ["50 apps", "2 GB RAM · 2 vCPU per app", "20 custom domains", "10 managed Postgres databases", "Daily backups + restore", "10 team seats", "Dedicated node placement"],
  },
};

export const PLAN_ORDER: PlanCode[] = ["trial", "starter", "pro", "team"];
export const PAID_PLANS: PaidPlanCode[] = ["starter", "pro", "team"];

export function isPlanCode(value: unknown): value is PlanCode {
  return typeof value === "string" && value in PLANS;
}

export function isPaidPlan(value: unknown): value is PaidPlanCode {
  return typeof value === "string" && (PAID_PLANS as string[]).includes(value);
}

export function isCycle(value: unknown): value is BillingCycle {
  return value === "monthly" || value === "annual";
}

export function pricePesewas(plan: PaidPlanCode, cycle: BillingCycle): number {
  const p = PLANS[plan];
  return (cycle === "annual" ? p.annualGhs : p.priceGhs) * 100;
}

export function priceGhs(plan: PaidPlanCode, cycle: BillingCycle): number {
  return cycle === "annual" ? PLANS[plan].annualGhs : PLANS[plan].priceGhs;
}

export function cycleMonths(cycle: BillingCycle): number {
  return cycle === "annual" ? 12 : 1;
}

export const MEMORY_GB = (mb: number) => `${mb}m`;
