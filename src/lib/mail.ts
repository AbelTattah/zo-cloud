import "server-only";
import nodemailer from "nodemailer";
import { getConfig } from "./settings";

export interface MailResult {
  ok: boolean;
  skipped?: boolean;
  error?: string;
}

interface MailConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

async function mailConfig(): Promise<MailConfig | null> {
  const host = (await getConfig("SMTP_HOST"))?.trim();
  const user = (await getConfig("SMTP_USER"))?.trim();
  const pass = await getConfig("SMTP_PASS");
  if (!host || !user || !pass) return null;
  const portRaw = Number((await getConfig("SMTP_PORT")) || 465);
  const port = Number.isInteger(portRaw) && portRaw > 0 && portRaw < 65536 ? portRaw : 465;
  const secure = ((await getConfig("SMTP_SECURE")) ?? "true").toLowerCase() !== "false";
  const from = (await getConfig("SMTP_FROM"))?.trim() || `Tattah Cloud <${user}>`;
  return { host, port, secure, user, pass, from };
}

export async function smtpConfigured(): Promise<boolean> {
  try {
    return (await mailConfig()) !== null;
  } catch {
    return false;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendMailResult(to: string, subject: string, text: string, html?: string): Promise<MailResult> {
  const cfg = await mailConfig().catch(() => null);
  if (!cfg) {
    console.log(`[mail:skipped] to=${to} subject=${subject}`);
    return { ok: false, skipped: true };
  }
  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: { user: cfg.user, pass: cfg.pass },
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 25_000,
    });
    await transporter.sendMail({
      from: cfg.from,
      to,
      subject,
      text,
      html: html ?? `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#0c1530">${escapeHtml(text).replace(/\n/g, "<br/>")}</div>`,
    });
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[mail:error]", message);
    return { ok: false, error: message };
  }
}

export async function sendMail(to: string, subject: string, text: string, html?: string): Promise<boolean> {
  return (await sendMailResult(to, subject, text, html)).ok;
}
