import "server-only";
import nodemailer from "nodemailer";

export async function sendMail(to: string, subject: string, text: string, html?: string): Promise<boolean> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || (user ? `Tattah Cloud <${user}>` : "Tattah Cloud <noreply@tattahtech.com>");
  if (!host || !user || !pass) {
    console.log(`[mail:skipped] to=${to} subject=${subject}`);
    return false;
  }
  try {
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 465),
      secure: String(process.env.SMTP_SECURE ?? "true") === "true",
      auth: { user, pass },
    });
    await transporter.sendMail({ from, to, subject, text, html: html ?? text.replace(/\n/g, "<br/>") });
    return true;
  } catch (err) {
    console.error("[mail:error]", err instanceof Error ? err.message : err);
    return false;
  }
}
