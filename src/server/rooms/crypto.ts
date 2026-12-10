import "server-only";
import { createHash, createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import { ROOM_RULES } from "@/lib/rules";

/** Pure crypto helpers for rooms. Secrets are passed in, so these are testable without env. */

export function generateRoomCode(): string {
  const { codeAlphabet, codeLength } = ROOM_RULES;
  let code = "";
  for (let i = 0; i < codeLength; i++) code += codeAlphabet[randomInt(codeAlphabet.length)];
  return code;
}

// ── Player rejoin keys: random secret in the player's cookie, only its hash in the DB ──

export function generateRejoinKey(): string {
  return randomBytes(24).toString("base64url");
}

export function hashRejoinKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function rejoinKeyMatches(key: string, storedHash: string): boolean {
  const a = Buffer.from(hashRejoinKey(key), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

// ── Host passwords: scrypt ──

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 } as const;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return ["scrypt", SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString("base64url"), hash.toString("base64url")].join("$");
}

export function verifyPassword(password: string, stored: string): boolean {
  const [alg, n, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !n || !r || !p || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const actual = scryptSync(password, Buffer.from(salt, "base64url"), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  });
  return timingSafeEqual(actual, expected);
}

// ── Host session tokens: hostId.expiryMs.hmac ──

const sign = (payload: string, secret: string) => createHmac("sha256", secret).update(payload).digest("base64url");

export function createHostToken(hostId: string, secret: string, now: Date, ttlMs = 12 * 60 * 60 * 1000): string {
  const payload = `${hostId}.${now.getTime() + ttlMs}`;
  return `${payload}.${sign(payload, secret)}`;
}

export function verifyHostToken(token: string, secret: string, now: Date): string | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [hostId, expiry, signature] = parts as [string, string, string];
  const expected = Buffer.from(sign(`${hostId}.${expiry}`, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (!(Number(expiry) > now.getTime())) return null;
  return hostId;
}
