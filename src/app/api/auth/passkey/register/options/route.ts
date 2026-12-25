import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isSameOrigin, jsonError, rateLimit } from "@/lib/http";
import { buildRegistrationOptions, CHALLENGE_TTL_MS, storeChallenge } from "@/lib/passkeys";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to continue", 401);
  if (!rateLimit(`passkey:${user.id}`, 30, 10 * 60_000)) return jsonError("Too many attempts. Try again in a few minutes.", 429);
  try {
    const options = await buildRegistrationOptions(user);
    await storeChallenge({ challenge: options.challenge, kind: "register", userId: user.id, exp: Date.now() + CHALLENGE_TTL_MS });
    return NextResponse.json({ ok: true, options });
  } catch (err) {
    console.error("passkey register options failed", err);
    return jsonError("Passkeys are not available right now. Try again in a moment.", 500);
  }
}
