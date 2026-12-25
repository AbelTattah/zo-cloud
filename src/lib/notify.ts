import "server-only";
import { describeDevice, methodLabel } from "./device";
import { smtpConfigured } from "./mail";
import { enqueue } from "./queue";
import { appUrl } from "./settings";
import type { UserRow } from "./types";

type EmailUser = Pick<UserRow, "email" | "name">;

function greeting(user: EmailUser): string {
  return `Hi ${user.name || user.email.split("@")[0] || "there"},`;
}

function fmtAccra(d: Date = new Date()): string {
  return `${d.toLocaleString("en-GB", { timeZone: "Africa/Accra", dateStyle: "medium", timeStyle: "short" })} (Accra time)`;
}

export async function queueEmail(to: string, subject: string, text: string): Promise<void> {
  if (!to) return;
  try {
    // Don't pile up jobs while SMTP is unconfigured; start queueing as soon as mail is set up.
    if (!(await smtpConfigured())) return;
    await enqueue("send_email", { to, subject, text });
  } catch (err) {
    console.error("[notify] queueEmail failed", err instanceof Error ? err.message : err);
  }
}

export async function notifyLogin(
  user: Pick<UserRow, "email" | "name" | "login_notifications">,
  meta: { method: string; ip?: string | null; userAgent?: string | null },
): Promise<void> {
  if (!user.login_notifications) return;
  const base = await appUrl();
  const device = describeDevice(meta.userAgent);
  const ip = meta.ip && meta.ip !== "unknown" ? meta.ip : "unknown";
  const text = [
    greeting(user),
    "",
    "We noticed a new sign-in to your Tattah Cloud account:",
    "",
    `  Method:  ${methodLabel(meta.method)}`,
    `  Device:  ${device}`,
    `  IP:      ${ip}`,
    `  Time:    ${fmtAccra()}`,
    "",
    "If this was you, no action is needed.",
    `If you don't recognise it, reset your password right away: ${base}/forgot-password`,
    `Then review your active sessions and passkeys: ${base}/dashboard/settings`,
    "",
    "— Tattah Cloud by Tattah Technologies",
  ].join("\n");
  await queueEmail(user.email, "New sign-in to your Tattah Cloud account", text);
}

export async function notifySecurity(
  user: EmailUser,
  title: string,
  lines: string[],
  meta: { ip?: string | null; userAgent?: string | null } = {},
): Promise<void> {
  const base = await appUrl();
  const ip = meta.ip && meta.ip !== "unknown" ? meta.ip : "unknown";
  const text = [
    greeting(user),
    "",
    title,
    "",
    ...lines.map((l) => `  ${l}`),
    "",
    `  Time:    ${fmtAccra()}`,
    `  Device:  ${describeDevice(meta.userAgent)}`,
    `  IP:      ${ip}`,
    "",
    "If you didn't do this, reset your password immediately:",
    `${base}/forgot-password`,
    `Review your security settings: ${base}/dashboard/settings`,
    "",
    "— Tattah Cloud by Tattah Technologies",
  ].join("\n");
  await queueEmail(user.email, title, text);
}

export async function notifyWelcome(user: EmailUser): Promise<void> {
  const base = await appUrl();
  const text = [
    greeting(user),
    "",
    "Welcome to Tattah Cloud! Your account is ready.",
    "",
    "What you can do next:",
    `  • Sign in and open your dashboard: ${base}/dashboard`,
    "  • Add a passkey for faster, safer sign-in under Settings → Security",
    "  • Connect GitHub to deploy from public or private repositories",
    "  • Start a 7-day free trial — no card needed",
    "",
    "We email you about new sign-ins and important security changes. You can turn sign-in alerts off in Settings at any time.",
    "",
    `Need help? Reply to this email or contact info@tattahtech.com.`,
    "",
    "— Tattah Cloud by Tattah Technologies",
  ].join("\n");
  await queueEmail(user.email, "Welcome to Tattah Cloud", text);
}
