import "server-only";
import { and, asc, count, countDistinct, desc, eq, inArray, sum } from "drizzle-orm";
import type { HostCommand, HostCommandResult, HostRoomSummary, HostRoomView, LiveQuizOption, StaffRole } from "@/lib/types";
import { db } from "@/server/db/client";
import { hosts, questions, quizzes, roomAnswers, roomPlayers, rooms, type RoomRow } from "@/server/db/schema";
import { derive, loadRoomByCode, type LoadedRoom } from "./load";
import { buildPublicState } from "./queries";
import { anchorOf, openQuestion } from "./state";

/** Who is acting: the room's own host can run it; the admin can run any room. */
export type Actor = { id: string; role: StaffRole };
const canRun = (room: { hostId: string }, actor: Actor) => actor.role === "admin" || room.hostId === actor.id;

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

/** Uncached view for the host console. Only the room's own host (or the admin) may see it. */
export async function getHostRoomView(code: string, actor: Actor, now = new Date()): Promise<HostRoomView | null> {
  const loaded = await loadRoomByCode(code);
  if (!loaded || !canRun(loaded.room, actor)) return null;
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
  actor: Actor,
  now = new Date(),
): Promise<HostCommandResult> {
  const outcome = await db.transaction(async (tx) => {
    const loaded = await loadRoomByCode(params.code, tx, true);
    if (!loaded) return { ok: false, error: "ROOM_NOT_FOUND" } as const;
    if (!canRun(loaded.room, actor)) return { ok: false, error: "UNAUTHORIZED" } as const;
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

/** Rooms newest first: the admin sees every room, outreach only their own. With each room's winner. */
export async function listHostRooms(actor: Actor, limit = 30): Promise<HostRoomSummary[]> {
  const rows = await db
    .select({
      id: rooms.id,
      code: rooms.code,
      label: rooms.label,
      quizTitle: quizzes.title,
      status: rooms.status,
      playerCount: countDistinct(roomPlayers.id),
      createdBy: hosts.displayName,
      createdAt: rooms.createdAt,
    })
    .from(rooms)
    .innerJoin(quizzes, eq(quizzes.id, rooms.quizId))
    .innerJoin(hosts, eq(hosts.id, rooms.hostId))
    .leftJoin(roomPlayers, eq(roomPlayers.roomId, rooms.id))
    .where(actor.role === "admin" ? undefined : eq(rooms.hostId, actor.id))
    .groupBy(rooms.id, quizzes.title, hosts.displayName)
    .orderBy(desc(rooms.createdAt))
    .limit(limit);
  if (rows.length === 0) return [];

  const totals = await db
    .select({ roomId: roomAnswers.roomId, name: roomPlayers.displayName, score: sum(roomAnswers.points).mapWith(Number) })
    .from(roomAnswers)
    .innerJoin(roomPlayers, eq(roomPlayers.id, roomAnswers.playerId))
    .where(inArray(roomAnswers.roomId, rows.map((r) => r.id)))
    .groupBy(roomAnswers.roomId, roomPlayers.id, roomPlayers.displayName);
  const winners = new Map<string, { name: string; score: number }>();
  for (const t of totals) {
    const best = winners.get(t.roomId);
    if (t.score > 0 && (!best || t.score > best.score)) winners.set(t.roomId, { name: t.name, score: t.score });
  }
  return rows.map(({ id, ...r }) => ({ ...r, winner: winners.get(id) ?? null, createdAt: r.createdAt.toISOString() }));
}
