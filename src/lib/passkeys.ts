import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { one, query } from "./db";
import { appUrl } from "./settings";
import type { PasskeyRow, UserRow } from "./types";

const CHALLENGE_COOKIE = "zo_wa_challenge";
const CHALLENGE_PATH = "/api/auth/passkey";
export const CHALLENGE_TTL_MS = 5 * 60_000;

export type ChallengeKind = "register" | "login";

export interface ChallengeState {
  challenge: string;
  kind: ChallengeKind;
  userId?: string;
  email?: string;
  exp: number;
}

function cookieSecret(): string {
  const secret = process.env.APP_SECRET;
  if (!secret || secret.length < 16) throw new Error("APP_SECRET is not configured");
  return secret;
}

export function signChallenge(state: ChallengeState): string {
  const payload = Buffer.from(JSON.stringify(state)).toString("base64url");
  const sig = crypto.createHmac("sha256", cookieSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyChallenge(value: string | undefined): ChallengeState | null {
  if (!value) return null;
  const idx = value.lastIndexOf(".");
  if (idx <= 0) return null;
  const payload = value.slice(0, idx);
  const sig = value.slice(idx + 1);
  const expected = crypto.createHmac("sha256", cookieSecret()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const state = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as ChallengeState;
    if (!state.challenge || (state.kind !== "register" && state.kind !== "login")) return null;
    if (typeof state.exp !== "number" || state.exp < Date.now()) return null;
    return state;
  } catch {
    return null;
  }
}

export async function storeChallenge(state: ChallengeState): Promise<void> {
  const jar = await cookies();
  jar.set(CHALLENGE_COOKIE, signChallenge(state), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: CHALLENGE_PATH,
    maxAge: Math.floor(CHALLENGE_TTL_MS / 1000),
  });
}

export async function takeChallenge(): Promise<ChallengeState | null> {
  const jar = await cookies();
  const raw = jar.get(CHALLENGE_COOKIE)?.value;
  jar.set(CHALLENGE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: CHALLENGE_PATH,
    maxAge: 0,
  });
  return verifyChallenge(raw);
}

export async function rpConfig(): Promise<{ rpID: string; origin: string }> {
  const base = await appUrl();
  const url = new URL(base);
  return { rpID: url.hostname, origin: url.origin };
}

export async function buildRegistrationOptions(user: UserRow): Promise<PublicKeyCredentialCreationOptionsJSON> {
  const { rpID } = await rpConfig();
  const existing = await query<{ id: string; transports: string[] | null }>("SELECT id, transports FROM passkeys WHERE user_id = $1", [user.id]);
  return generateRegistrationOptions({
    rpName: "Tattah Cloud",
    rpID,
    userName: user.email,
    userDisplayName: user.name || user.email,
    userID: new TextEncoder().encode(user.id),
    attestationType: "none",
    excludeCredentials: existing.map((p) => ({
      id: p.id,
      transports: (p.transports ?? []) as never,
    })),
    authenticatorSelection: { residentKey: "preferred", userVerification: "preferred" },
    timeout: 60_000,
  });
}

export interface VerifiedPasskey {
  id: string;
  publicKey: string;
  counter: number;
  transports: string[];
  aaguid: string | null;
  deviceType: string | null;
  backedUp: boolean;
}

export async function verifyRegistration(state: ChallengeState, response: RegistrationResponseJSON): Promise<VerifiedPasskey | null> {
  const { rpID, origin } = await rpConfig();
  const result = await verifyRegistrationResponse({
    response,
    expectedChallenge: state.challenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    requireUserVerification: true,
  });
  if (!result.verified) return null;
  const info = result.registrationInfo;
  const cred = info.credential;
  return {
    id: cred.id,
    publicKey: Buffer.from(cred.publicKey).toString("base64url"),
    counter: cred.counter,
    transports: Array.isArray(cred.transports) ? cred.transports : [],
    aaguid: info.aaguid || null,
    deviceType: info.credentialDeviceType || null,
    backedUp: Boolean(info.credentialBackedUp),
  };
}

export async function buildAuthenticationOptions(user: UserRow | null): Promise<PublicKeyCredentialRequestOptionsJSON> {
  const { rpID } = await rpConfig();
  let allowCredentials: { id: string; transports?: never }[] | undefined;
  if (user) {
    const rows = await query<{ id: string; transports: string[] | null }>("SELECT id, transports FROM passkeys WHERE user_id = $1", [user.id]);
    if (rows.length > 0) {
      allowCredentials = rows.map((p) => ({ id: p.id, transports: (p.transports ?? []) as never }));
    }
  }
  return generateAuthenticationOptions({
    rpID,
    allowCredentials,
    userVerification: "preferred",
    timeout: 60_000,
  });
}

export async function verifyAuthentication(state: ChallengeState, response: AuthenticationResponseJSON): Promise<PasskeyRow | null> {
  const { rpID, origin } = await rpConfig();
  const passkey = await one<PasskeyRow>("SELECT * FROM passkeys WHERE id = $1", [response.id]);
  if (!passkey) return null;
  const result = await verifyAuthenticationResponse({
    response,
    expectedChallenge: state.challenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    credential: {
      id: passkey.id,
      publicKey: new Uint8Array(Buffer.from(passkey.public_key, "base64url")),
      counter: Number(passkey.counter),
      transports: (passkey.transports ?? []) as never,
    },
    requireUserVerification: true,
  });
  if (!result.verified) return null;
  await query("UPDATE passkeys SET counter = $2, last_used_at = now() WHERE id = $1", [passkey.id, result.authenticationInfo.newCounter]);
  return passkey;
}

export async function userPasskeyCount(userId: string): Promise<number> {
  const row = await one<{ n: string }>("SELECT count(*)::text AS n FROM passkeys WHERE user_id = $1", [userId]);
  return Number(row?.n ?? 0);
}

export async function anyPasskeysExist(): Promise<boolean> {
  return (await one("SELECT 1 FROM passkeys LIMIT 1")) !== null;
}
