import { NextResponse } from "next/server";
import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { describeDevice } from "@/lib/device";
import { query, one } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, rateLimit, readJson } from "@/lib/http";
import { notifySecurity } from "@/lib/notify";
import { takeChallenge, verifyRegistration } from "@/lib/passkeys";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!rateLimit(`passkey:${user.id}`, 30, 10 * 60_000)) return jsonError("Too many attempts. Try again in a few minutes.", 429);
  const body = await readJson<{ name?: string; response?: RegistrationResponseJSON }>(req);
  const state = await takeChallenge();
  if (!body?.response || !state || state.kind !== "register" || state.userId !== user.id) {
    return jsonError("Passkey setup expired. Close this dialog and try again.", 400);
  }
  const name = (body.name ?? "").trim().replace(/\s+/g, " ").slice(0, 60) || "Passkey";
  const ip = clientIp(req);
  const ua = req.headers.get("user-agent");
  try {
    const reg = await verifyRegistration(state, body.response);
    if (!reg) return jsonError("Could not verify this passkey. Try again.", 400);
    const exists = await one("SELECT 1 FROM passkeys WHERE id = $1", [reg.id]);
    if (exists) return jsonError("This passkey is already registered to an account.", 409);
    await query(
      `INSERT INTO passkeys (id, user_id, public_key, counter, transports, name, aaguid, device_type, backed_up)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [reg.id, user.id, reg.publicKey, reg.counter, reg.transports, name, reg.aaguid, reg.deviceType, reg.backedUp],
    );
    await logAudit({
      userId: user.id,
      actorEmail: user.email,
      action: "auth.passkey_add",
      targetType: "user",
      targetId: user.id,
      detail: { name, device: describeDevice(ua), backedUp: reg.backedUp },
      ip,
    });
    await notifySecurity(
      user,
      "New passkey added to your Tattah Cloud account",
      [`Passkey: ${name}`, `Backed up to your account: ${reg.backedUp ? "yes" : "no (this device only)"}`],
      { ip, userAgent: ua },
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err && typeof err === "object" && "code" in err && (err as { code?: string }).code === "23505") {
      return jsonError("This passkey is already registered to an account.", 409);
    }
    console.warn("passkey registration verify failed", err instanceof Error ? err.message : err);
    return jsonError("Could not verify this passkey. Try again.", 400);
  }
}
