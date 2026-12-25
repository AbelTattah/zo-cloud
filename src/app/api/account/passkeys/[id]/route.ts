import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { one, query } from "@/lib/db";
import { describeDevice } from "@/lib/device";
import { clientIp, isSameOrigin, jsonError } from "@/lib/http";
import { notifySecurity } from "@/lib/notify";
import { userPasskeyCount } from "@/lib/passkeys";
import type { PasskeyRow } from "@/lib/types";

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  const { id } = await params;
  const passkey = await one<PasskeyRow>("SELECT * FROM passkeys WHERE id = $1 AND user_id = $2", [id, user.id]);
  if (!passkey) return jsonError("Passkey not found", 404);
  if (!user.password_hash) {
    const count = await userPasskeyCount(user.id);
    if (count <= 1) {
      return jsonError("Set a password before removing your last passkey so you don't lose access to your account.", 400);
    }
  }
  await query("DELETE FROM passkeys WHERE id = $1 AND user_id = $2", [id, user.id]);
  const ip = clientIp(req);
  const ua = req.headers.get("user-agent");
  await logAudit({
    userId: user.id,
    actorEmail: user.email,
    action: "auth.passkey_remove",
    targetType: "user",
    targetId: user.id,
    detail: { name: passkey.name, device: describeDevice(ua) },
    ip,
  });
  await notifySecurity(user, "Passkey removed from your Tattah Cloud account", [`Passkey: ${passkey.name}`], { ip, userAgent: ua });
  return NextResponse.json({ ok: true });
}
