import "server-only";
import { and, count, desc, eq, gte, lt } from "drizzle-orm";
import type { StaffAccount, StaffRole } from "@/lib/types";
import { db } from "@/server/db/client";
import { isUniqueViolation } from "@/server/db/errors";
import { hosts, loginFailures, rooms } from "@/server/db/schema";
import { hashPassword, verifyPassword } from "./crypto";

/**
 * Staff accounts. There is no public sign-up: the admin account comes from the ADMIN_USERNAME /
 * ADMIN_PASSWORD environment variables (applied on every deploy), and only the admin creates
 * outreach accounts.
 */

export type Staff = { id: string; username: string; displayName: string; role: StaffRole };

const DUMMY_HASH =
  "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const columns = { id: hosts.id, username: hosts.username, displayName: hosts.displayName, role: hosts.role };

export async function authenticateStaff(username: string, password: string): Promise<Staff | null> {
  const [row] = await db.select({ ...columns, passwordHash: hosts.passwordHash, disabledAt: hosts.disabledAt }).from(hosts).where(eq(hosts.username, username.toLowerCase())).limit(1);
  // Hash even when the user doesn't exist, so response time doesn't reveal valid usernames.
  const ok = verifyPassword(password, row?.passwordHash ?? DUMMY_HASH);
  if (!row || !ok || row.disabledAt) return null;
  return { id: row.id, username: row.username, displayName: row.displayName, role: row.role };
}

/** The signed-in staff member, re-read on every request so removed access takes effect at once. */
export async function getStaffById(id: string): Promise<Staff | null> {
  const [row] = await db.select({ ...columns, disabledAt: hosts.disabledAt }).from(hosts).where(eq(hosts.id, id)).limit(1);
  return row && !row.disabledAt ? { id: row.id, username: row.username, displayName: row.displayName, role: row.role } : null;
}

/** Create or update the admin account from the environment. Re-hashes only when the password changed. */
export async function ensureAdmin(username: string, password: string): Promise<"created" | "updated" | "unchanged"> {
  const [row] = await db.select().from(hosts).where(eq(hosts.username, username)).limit(1);
  if (!row) {
    await db.insert(hosts).values({ username, displayName: "Admin", role: "admin", passwordHash: hashPassword(password) });
    return "created";
  }
  if (row.role === "admin" && !row.disabledAt && verifyPassword(password, row.passwordHash)) return "unchanged";
  await db.update(hosts).set({ role: "admin", disabledAt: null, passwordHash: hashPassword(password) }).where(eq(hosts.id, row.id));
  return "updated";
}

export async function listOutreachAccounts(): Promise<StaffAccount[]> {
  const rows = await db
    .select({ id: hosts.id, username: hosts.username, displayName: hosts.displayName, disabledAt: hosts.disabledAt, roomCount: count(rooms.id) })
    .from(hosts)
    .leftJoin(rooms, eq(rooms.hostId, hosts.id))
    .where(eq(hosts.role, "outreach"))
    .groupBy(hosts.id)
    .orderBy(desc(hosts.createdAt));
  return rows.map(({ disabledAt, ...r }) => ({ ...r, active: !disabledAt }));
}

export async function createOutreachAccount(input: { username: string; displayName: string; password: string }): Promise<{ ok: true } | { ok: false; error: "USERNAME_TAKEN" }> {
  try {
    await db.insert(hosts).values({ ...input, role: "outreach", passwordHash: hashPassword(input.password) });
    return { ok: true };
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, error: "USERNAME_TAKEN" };
    throw error;
  }
}

const outreach = (id: string) => and(eq(hosts.id, id), eq(hosts.role, "outreach"));

export async function resetOutreachPassword(id: string, password: string): Promise<boolean> {
  const r = await db.update(hosts).set({ passwordHash: hashPassword(password) }).where(outreach(id)).returning({ id: hosts.id });
  return r.length > 0;
}

/** Remove or restore access. Accounts are never deleted, so their rooms keep their history. */
export async function setOutreachAccess(id: string, active: boolean, now = new Date()): Promise<boolean> {
  const r = await db.update(hosts).set({ disabledAt: active ? null : now }).where(outreach(id)).returning({ id: hosts.id });
  return r.length > 0;
}

// ─── Lockout ─────────────────────────────────────────────────────────────────

export const LOCKOUT = { maxFailures: 8, windowMs: 15 * 60 * 1000 } as const;

export async function isLockedOut(ip: string, now = new Date()): Promise<boolean> {
  const since = new Date(now.getTime() - LOCKOUT.windowMs);
  const [row] = await db.select({ n: count() }).from(loginFailures).where(and(eq(loginFailures.ip, ip), gte(loginFailures.at, since)));
  return (row?.n ?? 0) >= LOCKOUT.maxFailures;
}

export async function recordLoginFailure(ip: string, now = new Date()) {
  await db.insert(loginFailures).values({ ip, at: now });
  await db.delete(loginFailures).where(lt(loginFailures.at, new Date(now.getTime() - 24 * 60 * 60 * 1000)));
}
