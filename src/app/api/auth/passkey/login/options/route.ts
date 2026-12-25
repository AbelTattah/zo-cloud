import { NextResponse } from "next/server";
import { isValidEmail, normalizeEmail } from "@/lib/auth";
import { one } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, rateLimit, readJson } from "@/lib/http";
import { buildAuthenticationOptions, CHALLENGE_TTL_MS, storeChallenge } from "@/lib/passkeys";
import type { UserRow } from "@/lib/types";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const ip = clientIp(req);
  if (!rateLimit(`passkey-login:${ip}`, 40, 10 * 60_000)) return jsonError("Too many attempts. Try again in a few minutes.", 429);
  const body = (await readJson<{ email?: string }>(req)) ?? {};
  const email = normalizeEmail(body.email ?? "");
  let user: UserRow | null = null;
  if (email && isValidEmail(email)) {
    user = await one<UserRow>("SELECT * FROM users WHERE email = $1", [email]);
  }
  try {
    const options = await buildAuthenticationOptions(user);
    await storeChallenge({
      challenge: options.challenge,
      kind: "login",
      email: email || undefined,
      exp: Date.now() + CHALLENGE_TTL_MS,
    });
    return NextResponse.json({ ok: true, options });
  } catch (err) {
    console.error("passkey login options failed", err);
    return jsonError("Passkeys are not available right now. Try again in a moment.", 500);
  }
}
