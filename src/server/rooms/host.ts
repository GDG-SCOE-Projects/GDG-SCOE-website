import "server-only";
import { and, asc, count, desc, eq } from "drizzle-orm";
import type { HostAuthResult, HostCommand, HostCommandResult, HostRoomSummary, HostRoomView, LiveQuizOption } from "@/lib/types";
import { db } from "@/server/db/client";
import { hosts, questions, quizzes, roomAnswers, roomPlayers, rooms, type RoomRow } from "@/server/db/schema";
import { timingSafeEqual } from "node:crypto";
import { isUniqueViolation } from "@/server/db/errors";
import { hashPassword, verifyPassword } from "./crypto";
import { derive, loadRoomByCode, type LoadedRoom } from "./load";
import { buildPublicState } from "./queries";
import { anchorOf, openQuestion } from "./state";

export async function authenticateHost(username: string, password: string): Promise<string | null> {
  const [host] = await db.select().from(hosts).where(eq(hosts.username, username.toLowerCase())).limit(1);
  // Hash even when the user doesn't exist, so response time doesn't reveal valid usernames.
  const ok = verifyPassword(password, host?.passwordHash ?? DUMMY_HASH);
  return host && ok ? host.id : null;
}
const DUMMY_HASH =
  "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

async function buildHostView(loaded: LoadedRoom, now: Date): Promise<HostRoomView> {
  const players = await db
    .select({ name: roomPlayers.displayName })
    .from(roomPlayers)
    .where(eq(roomPlayers.roomId, loaded.room.id))
    .orderBy(asc(roomPlayers.joinedAt));
  const state = await buildPublicState(loaded, now);
  const current = state.index >= 0 ? loaded.questions[state.index] : undefined;
  const [answered] = current
    ? await db
        .select({ n: count() })
        .from(roomAnswers)
        .where(and(eq(roomAnswers.roomId, loaded.room.id), eq(roomAnswers.questionId, current.id)))
    : [{ n: 0 }];
  return {
    state,
    version: loaded.room.version,
    autoRun: loaded.room.autoRun,
    players: players.map((p) => p.name),
    answered: answered?.n ?? 0,
    serverNow: now.toISOString(),
  };
}

/** Uncached view for the host console. Only the room's own host may see it. */
export async function getHostRoomView(code: string, hostId: string, now = new Date()): Promise<HostRoomView | null> {
  const loaded = await loadRoomByCode(code);
  if (!loaded || loaded.room.hostId !== hostId) return null;
  return buildHostView(loaded, now);
}

type Patch = Partial<Omit<RoomRow, "id" | "code" | "quizId" | "quizKind" | "hostId" | "createdAt" | "version">>;

/** Decide what a command changes, from the derived phase. Returns null for a command that doesn't apply now. */
function planCommand(loaded: LoadedRoom, command: HostCommand, now: Date): Patch | null {
  const { room, durationsMs } = loaded;
  if (durationsMs.length === 0) return null;
  const d = derive(loaded, now);
  const anchor = anchorOf(d);
  const start = (autoRun: boolean): Patch => ({ status: "running", startedAt: now, autoRun, ...openQuestion(0, durationsMs, now) });
  const end: Patch = { status: "ended", endedAt: now, autoRun: false, currentIndex: Math.max(d.index, room.currentIndex) };

  if (d.phase === "ended") return d.autoEnded && (command === "end" || command === "manual") ? end : null;

  switch (command) {
    case "start":
      return d.phase === "lobby" ? start(room.autoRun) : null;
    case "next":
      if (d.phase === "lobby") return start(room.autoRun);
      if (d.phase !== "reveal") return null;
      return d.index >= durationsMs.length - 1 ? end : { ...openQuestion(d.index + 1, durationsMs, now) };
    case "reveal":
      return d.phase === "question" && anchor ? { ...anchor, revealedAt: now } : null;
    case "auto":
      if (d.phase === "lobby") return start(true);
      if (room.autoRun || !anchor) return null;
      // A manual reveal has no end; restart its clock so auto-run shows it for the full reveal time.
      return d.phase === "reveal" ? { ...anchor, revealedAt: now, autoRun: true } : { ...anchor, autoRun: true };
    case "manual":
      if (!room.autoRun) return null;
      // Freeze wherever auto-run has got to.
      return anchor ? { ...anchor, autoRun: false } : { autoRun: false };
    case "end":
      return end;
  }
}

export async function runHostCommand(
  params: { code: string; command: HostCommand; expectedVersion?: number },
  hostId: string,
  now = new Date(),
): Promise<HostCommandResult> {
  const outcome = await db.transaction(async (tx) => {
    const loaded = await loadRoomByCode(params.code, tx, true);
    if (!loaded) return { ok: false, error: "ROOM_NOT_FOUND" } as const;
    if (loaded.room.hostId !== hostId) return { ok: false, error: "UNAUTHORIZED" } as const;
    if (params.expectedVersion !== undefined && params.expectedVersion !== loaded.room.version) {
      return { ok: false, error: "CONFLICT" } as const;
    }
    const patch = planCommand(loaded, params.command, now);
    if (!patch) return { ok: false, error: "INVALID_COMMAND" } as const;
    await tx.update(rooms).set({ ...patch, version: loaded.room.version + 1 }).where(eq(rooms.id, loaded.room.id));
    return { ok: true } as const;
  });
  if (!outcome.ok) return outcome;

  const fresh = await loadRoomByCode(params.code);
  if (!fresh) return { ok: false, error: "ROOM_NOT_FOUND" };
  return { ok: true, view: await buildHostView(fresh, now) };
}

/** Live quizzes a host can open a room for (loaded with npm run quiz:load). */
export async function listLiveQuizzes(): Promise<LiveQuizOption[]> {
  return db
    .select({ slug: quizzes.slug, title: quizzes.title, questionCount: count(questions.id) })
    .from(quizzes)
    .innerJoin(questions, eq(questions.quizId, quizzes.id))
    .where(and(eq(quizzes.kind, "live"), eq(quizzes.isPublished, true)))
    .groupBy(quizzes.id, quizzes.slug, quizzes.title)
    .orderBy(asc(quizzes.title));
}

/** The host's own rooms, newest first. */
export async function listHostRooms(hostId: string, limit = 20): Promise<HostRoomSummary[]> {
  const rows = await db
    .select({
      code: rooms.code,
      quizTitle: quizzes.title,
      status: rooms.status,
      playerCount: count(roomPlayers.id),
      createdAt: rooms.createdAt,
    })
    .from(rooms)
    .innerJoin(quizzes, eq(quizzes.id, rooms.quizId))
    .leftJoin(roomPlayers, eq(roomPlayers.roomId, rooms.id))
    .where(eq(rooms.hostId, hostId))
    .groupBy(rooms.id, quizzes.title)
    .orderBy(desc(rooms.createdAt))
    .limit(limit);
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

/**
 * Create a host account. Requires the shared host code (HOST_SIGNUP_CODE), so only coordinators
 * who were given it can sign up. Returns the new host's id on success.
 */
export async function signupHost(
  input: { username: string; displayName: string; password: string; code: string },
  signupCode: string | undefined,
): Promise<{ ok: true; hostId: string } | Exclude<HostAuthResult, { ok: true }>> {
  if (!signupCode) return { ok: false, error: "SIGNUP_DISABLED" };
  const a = Buffer.from(input.code);
  const b = Buffer.from(signupCode);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, error: "BAD_CODE" };
  try {
    const [host] = await db
      .insert(hosts)
      .values({ username: input.username, displayName: input.displayName, passwordHash: hashPassword(input.password) })
      .returning({ id: hosts.id });
    return { ok: true, hostId: host!.id };
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, error: "USERNAME_TAKEN" };
    throw error;
  }
}

export async function getHostProfile(hostId: string) {
  const [host] = await db.select({ username: hosts.username, displayName: hosts.displayName }).from(hosts).where(eq(hosts.id, hostId)).limit(1);
  return host ?? null;
}
