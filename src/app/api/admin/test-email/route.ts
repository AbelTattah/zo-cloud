import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { describeDevice } from "@/lib/device";
import { clientIp, isSameOrigin, jsonError } from "@/lib/http";
import { sendMailResult } from "@/lib/mail";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!user.is_admin) return jsonError("Admin only", 403);
  const ip = clientIp(req);
  const text = [
    `Hi ${user.name || "there"},`,
    "",
    "This is a test email from Tattah Cloud.",
    "If you received it, outgoing email delivery is working — login notifications, password resets and billing receipts will be sent.",
    "",
    `Time: ${new Date().toISOString()}`,
    `Requested from: ${describeDevice(req.headers.get("user-agent"))} (${ip})`,
    "",
    "— Tattah Cloud by Tattah Technologies",
  ].join("\n");
  const result = await sendMailResult(user.email, "Tattah Cloud test email", text);
  await logAudit({
    userId: user.id,
    actorEmail: user.email,
    action: "admin.test_email",
    targetType: "settings",
    detail: { ok: result.ok, skipped: Boolean(result.skipped) },
    ip,
  });
  if (result.skipped) return jsonError("SMTP isn't configured yet. Add the host, username and password, then save first.", 400);
  if (!result.ok) return jsonError(result.error || "Could not send the test email. Check the SMTP settings.", 502);
  return NextResponse.json({ ok: true, to: user.email });
}
