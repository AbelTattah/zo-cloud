import "server-only";
import { one, query } from "./db";
import { decryptSecret, encryptSecret } from "./crypto";

const SECRET_KEYS = new Set(["GITHUB_CLIENT_SECRET", "PAYSTACK_SECRET_KEY", "SMTP_PASS"]);

export async function getSetting(key: string): Promise<string | null> {
  const rows = await query<{ value: string | null }>("SELECT value FROM settings WHERE key = $1", [key]);
  const raw = rows[0]?.value ?? null;
  if (raw === null) return null;
  return SECRET_KEYS.has(key.toUpperCase()) ? decryptSecret(raw) : raw;
}

export async function setSetting(key: string, value: string | null): Promise<void> {
  if (value === null || value === "") {
    await query("DELETE FROM settings WHERE key = $1", [key]);
    return;
  }
  const stored = SECRET_KEYS.has(key.toUpperCase()) ? encryptSecret(value) : value;
  await query(
    "INSERT INTO settings (key, value, updated_at) VALUES ($1, $2, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()",
    [key, stored],
  );
}

export async function getConfig(key: string): Promise<string | null> {
  const dbValue = await getSetting(key).catch(() => null);
  return dbValue || process.env[key] || null;
}

export async function getGithubOAuth(): Promise<{ clientId: string; clientSecret: string } | null> {
  const clientId = await getConfig("GITHUB_CLIENT_ID");
  const clientSecret = await getConfig("GITHUB_CLIENT_SECRET");
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export async function appUrl(): Promise<string> {
  return (await getConfig("APP_URL"))?.replace(/\/$/, "") ?? "http://localhost:3000";
}

export async function appBaseDomain(): Promise<string> {
  return (await getConfig("APP_BASE_DOMAIN"))?.replace(/^\.+|\.+$/g, "") ?? "apps.184.196.254.1.sslip.io";
}

export async function paystackSecret(): Promise<string | null> {
  return getConfig("PAYSTACK_SECRET_KEY");
}

export async function coolifyConfig(): Promise<{ url: string; token: string; serverUuid: string; destinationUuid: string; baseDomain: string }> {
  const url = ((await getConfig("COOLIFY_API_URL")) ?? "http://coolify:8000/api/v1").replace(/\/$/, "");
  const token = await getConfig("COOLIFY_API_TOKEN");
  const serverUuid = (await getConfig("COOLIFY_SERVER_UUID")) ?? "tf5fqwtynosimvcolm6ppx9y";
  const destinationUuid = (await getConfig("COOLIFY_DESTINATION_UUID")) ?? "kf1utsoeo6rnz0mrofffvgbx";
  const baseDomain = await appBaseDomain();
  if (!token) throw new Error("COOLIFY_API_TOKEN is not configured");
  return { url, token, serverUuid, destinationUuid, baseDomain };
}

export async function planCodeFor(plan: string, cycle: string): Promise<string | null> {
  const key = `PAYSTACK_PLAN_${plan.toUpperCase()}_${cycle.toUpperCase()}`;
  return getConfig(key);
}

export async function paystackRelayUrl(): Promise<string | null> {
  return getConfig("PAYSTACK_WEBHOOK_RELAY_URL");
}

export async function trialRequiresGithub(): Promise<boolean> {
  const configured = await getGithubOAuth();
  if (!configured) return false;
  const raw = await getConfig("TRIAL_REQUIRE_GITHUB");
  return raw !== "false";
}

export async function settingExists(key: string): Promise<boolean> {
  return (await one("SELECT 1 FROM settings WHERE key = $1", [key])) !== null;
}
