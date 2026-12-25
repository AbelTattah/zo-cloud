import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { clientIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { getSetting, setSetting } from "@/lib/settings";

const ALLOWED_KEYS = [
  "GITHUB_CLIENT_ID",
  "GITHUB_CLIENT_SECRET",
  "PAYSTACK_SECRET_KEY",
  "PAYSTACK_PLAN_STARTER_MONTHLY",
  "PAYSTACK_PLAN_STARTER_ANNUAL",
  "PAYSTACK_PLAN_PRO_MONTHLY",
  "PAYSTACK_PLAN_PRO_ANNUAL",
  "PAYSTACK_PLAN_TEAM_MONTHLY",
  "PAYSTACK_PLAN_TEAM_ANNUAL",
  "PAYSTACK_WEBHOOK_RELAY_URL",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_SECURE",
  "SMTP_USER",
  "SMTP_PASS",
  "SMTP_FROM",
  "TRIAL_REQUIRE_GITHUB",
  "APP_URL",
  "APP_BASE_DOMAIN",
];

const SECRET_KEYS = new Set(["GITHUB_CLIENT_SECRET", "PAYSTACK_SECRET_KEY", "SMTP_PASS"]);

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!user.is_admin) return jsonError("Admin only", 403);
  const body = await readJson<Record<string, unknown>>(req);
  if (!body) return jsonError("Invalid request");
  const unknown = Object.keys(body).find((k) => !ALLOWED_KEYS.includes(k));
  if (unknown) return jsonError(`Unknown setting: ${unknown}`);
  const changedKeys: string[] = [];
  for (const key of ALLOWED_KEYS) {
    if (!(key in body)) continue;
    changedKeys.push(key);
    const raw = body[key];
    let value: string | null;
    if (SECRET_KEYS.has(key)) {
      if (raw === null || raw === undefined || raw === "") continue;
      value = String(raw).trim();
    } else {
      value = raw === null || raw === undefined ? "" : String(raw).trim();
      if (value.length > 500) return jsonError(`${key} is too long`);
      if (/[\r\n\u0000]/.test(value)) return jsonError(`${key} contains invalid characters`);
      if (key === "TRIAL_REQUIRE_GITHUB" || key === "SMTP_SECURE") value = value === "false" ? "false" : "true";
      if (key === "SMTP_PORT" && value) {
        const n = Number(value);
        if (!Number.isInteger(n) || n < 1 || n > 65535) return jsonError("SMTP port must be a number between 1 and 65535");
        value = String(n);
      }
      if (key === "SMTP_HOST" && value && !/^[a-z0-9.-]+$/i.test(value)) return jsonError("SMTP host must be a hostname like smtp.hostinger.com");
      if (key === "APP_URL" || key === "APP_BASE_DOMAIN" || key === "PAYSTACK_WEBHOOK_RELAY_URL") {
        if (value && !/^https?:\/\/[^\s]+$/i.test(value) && key !== "APP_BASE_DOMAIN") return jsonError(`${key} must start with https://`);
        if (key === "APP_BASE_DOMAIN" && value && !/^[a-z0-9.-]+$/i.test(value)) return jsonError("APP_BASE_DOMAIN must be a hostname like apps.tattahtech.com");
        if (value) value = value.replace(/\/$/, "");
      }
    }
    await setSetting(key, value);
  }
  await logAudit({
    userId: user.id,
    actorEmail: user.email,
    action: "admin.settings_update",
    targetType: "settings",
    detail: { keys: changedKeys },
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user?.is_admin) return jsonError("Admin only", 403);
  const out: Record<string, string | null> = {};
  for (const key of ALLOWED_KEYS) out[key] = SECRET_KEYS.has(key) ? ((await getSetting(key)) ? "•••• saved" : null) : await getSetting(key);
  return NextResponse.json({ ok: true, settings: out, env: { appUrl: process.env.APP_URL ?? null, baseDomain: process.env.APP_BASE_DOMAIN ?? null, coolifyUrl: process.env.COOLIFY_API_URL ?? null } });
}
