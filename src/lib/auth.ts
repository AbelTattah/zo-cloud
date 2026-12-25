import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { one, query } from "./db";
import { randomToken, sha256 } from "./crypto";
import type { UserRow } from "./types";

const SESSION_COOKIE = "zo_session";
const SESSION_DAYS = 30;

const SCRYPT_PARAMS = { N: 32768, r: 8, p: 1 } as const;
const SCRYPT_MAXMEM = 96 * 1024 * 1024;

function scrypt(password: string, salt: Buffer, len: number, N: number, r: number, p: number): Buffer {
  return crypto.scryptSync(password, salt, len, { N, r, p, maxmem: SCRYPT_MAXMEM });
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = scrypt(password, salt, 64, SCRYPT_PARAMS.N, SCRYPT_PARAMS.r, SCRYPT_PARAMS.p);
  return `scrypt$${SCRYPT_PARAMS.N}$${SCRYPT_PARAMS.r}$${SCRYPT_PARAMS.p}$${salt.toString("hex")}$${hash.toString("hex")}`;
}

function parsePasswordHash(stored: string): { N: number; r: number; p: number; salt: Buffer; hash: Buffer } | null {
  const parts = stored.split("$");
  if (parts[0] !== "scrypt") return null;
  try {
    // Legacy format: scrypt$salt$hash (N=16384). New format embeds the cost params.
    if (parts.length === 3) {
      return { N: 16384, r: 8, p: 1, salt: Buffer.from(parts[1], "hex"), hash: Buffer.from(parts[2], "hex") };
    }
    if (parts.length === 6) {
      const N = Number(parts[1]);
      const r = Number(parts[2]);
      const p = Number(parts[3]);
      if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p) || N < 1024 || N > 1 << 20 || r < 1 || r > 32 || p < 1 || p > 16) {
        return null;
      }
      return { N, r, p, salt: Buffer.from(parts[4], "hex"), hash: Buffer.from(parts[5], "hex") };
    }
  } catch {
    return null;
  }
  return null;
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored) return false;
  const parsed = parsePasswordHash(stored);
  if (!parsed || parsed.salt.length === 0 || parsed.hash.length === 0) return false;
  try {
    const actual = scrypt(password, parsed.salt, parsed.hash.length, parsed.N, parsed.r, parsed.p);
    return actual.length === parsed.hash.length && crypto.timingSafeEqual(actual, parsed.hash);
  } catch {
    return false;
  }
}

export function verifyPasswordDummy(password: string): void {
  // Burn the same scrypt work for unknown accounts so timing doesn't reveal whether an email exists.
  try {
    scrypt(password, Buffer.alloc(16), 64, SCRYPT_PARAMS.N, SCRYPT_PARAMS.r, SCRYPT_PARAMS.p);
  } catch {
    // ignore
  }
}

export function passwordNeedsRehash(stored: string | null): boolean {
  const parsed = stored ? parsePasswordHash(stored) : null;
  if (!parsed) return false;
  return parsed.N < SCRYPT_PARAMS.N || parsed.r !== SCRYPT_PARAMS.r || parsed.p !== SCRYPT_PARAMS.p;
}

export interface SessionMeta {
  method?: string;
  ip?: string | null;
  userAgent?: string | null;
}

export async function createSession(userId: string, meta: SessionMeta = {}): Promise<void> {
  const token = randomToken(32);
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await query(
    "INSERT INTO sessions (token_hash, user_id, expires_at, ip, user_agent, method, last_seen_at) VALUES ($1, $2, $3, $4, $5, $6, now())",
    [sha256(token), userId, expires, meta.ip ?? null, (meta.userAgent ?? "").slice(0, 500) || null, meta.method ?? "password"],
  );
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await query("DELETE FROM sessions WHERE token_hash = $1", [sha256(token)]);
  jar.delete(SESSION_COOKIE);
}

export async function currentSession(): Promise<{ tokenHash: string; id: string | null } | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const tokenHash = sha256(token);
  const row = await one<{ id: string }>("SELECT id::text AS id FROM sessions WHERE token_hash = $1", [tokenHash]);
  return { tokenHash, id: row?.id ?? null };
}

const lastSeenCache = new Map<string, number>();

export async function getCurrentUser(): Promise<UserRow | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const tokenHash = sha256(token);
  const row = await one<UserRow>(
    `SELECT u.id, u.email, u.name, u.password_hash, u.is_admin, u.login_notifications, u.github_id, u.github_login, u.github_token,
            u.github_connected_at::text AS github_connected_at, u.created_at::text AS created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [tokenHash],
  );
  if (row) {
    const last = lastSeenCache.get(tokenHash) ?? 0;
    if (Date.now() - last > 5 * 60_000) {
      lastSeenCache.set(tokenHash, Date.now());
      if (lastSeenCache.size > 10_000) lastSeenCache.clear();
      query("UPDATE sessions SET last_seen_at = now() WHERE token_hash = $1", [tokenHash]).catch(() => undefined);
    }
  }
  return row;
}

export async function requireUser(): Promise<UserRow> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<UserRow> {
  const user = await requireUser();
  if (!user.is_admin) redirect("/dashboard");
  return user;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export function safeNextPath(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\u0000-\u001f]/.test(value)) return null;
  return value;
}

export function publicUser(user: UserRow) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isAdmin: user.is_admin,
    githubLogin: user.github_login,
    githubConnected: Boolean(user.github_id),
  };
}

export function requireApiUser(user: UserRow | null): user is UserRow {
  return user !== null;
}
