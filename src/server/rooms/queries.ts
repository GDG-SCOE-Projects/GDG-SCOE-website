import "server-only";
import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import type { LeaderboardEntry, RoomPlayerView, RoomPublicState } from "@/lib/types";
import { db } from "@/server/db/client";
import { options, roomAnswers, roomPlayers } from "@/server/db/schema";
import { rejoinKeyMatches } from "./crypto";
import { derive, loadRoomByCode, type LoadedRoom } from "./load";

/** Room standings: every player, total points, equal totals share a rank (no tie-break). */
export async function getRoomLeaderboard(roomId: string, limit = 10): Promise<LeaderboardEntry[]> {
  const total = sql<number>`coalesce(sum(${roomAnswers.points}), 0)`;
  return db
    .select({
      rank: sql<number>`rank() over (order by coalesce(sum(${roomAnswers.points}), 0) desc)`.mapWith(Number),
      displayName: roomPlayers.displayName,
      score: total.mapWith(Number),
    })
    .from(roomPlayers)
    .leftJoin(roomAnswers, eq(roomAnswers.playerId, roomPlayers.id))
    .where(eq(roomPlayers.roomId, roomId))
    .groupBy(roomPlayers.id, roomPlayers.displayName)
    .orderBy(desc(total), asc(roomPlayers.displayName))
    .limit(limit);
}

/**
 * The state every screen in the room polls. Contains nothing personal, so the route serving it
 * can be cached at the edge for a second. Correct answers appear only in the reveal phase.
 */
export async function getRoomPublicState(code: string, now = new Date()): Promise<RoomPublicState | null> {
  const loaded = await loadRoomByCode(code);
  return loaded ? buildPublicState(loaded, now) : null;
}

export async function buildPublicState(loaded: LoadedRoom, now: Date): Promise<RoomPublicState> {
  const { room } = loaded;
  const d = derive(loaded, now);
  const [players] = await db.select({ n: count() }).from(roomPlayers).where(eq(roomPlayers.roomId, room.id));

  const current = d.index >= 0 ? loaded.questions[d.index] : undefined;
  const showQuestion = current && (d.phase === "question" || d.phase === "reveal");

  let questionOut: RoomPublicState["question"] = null;
  let reveal: RoomPublicState["reveal"] = null;
  if (showQuestion) {
    const opts = await db
      .select({ id: options.id, label: options.label, isCorrect: options.isCorrect })
      .from(options)
      .where(eq(options.questionId, current.id))
      .orderBy(asc(options.position));
    questionOut = {
      id: current.id,
      index: d.index,
      prompt: current.prompt,
      points: current.points,
      timeLimitSeconds: current.timeLimitSeconds,
      options: opts.map(({ id, label }) => ({ id, label })),
    };
    if (d.phase === "reveal") {
      const tally = await db
        .select({ optionId: roomAnswers.optionId, count: count() })
        .from(roomAnswers)
        .where(and(eq(roomAnswers.roomId, room.id), eq(roomAnswers.questionId, current.id)))
        .groupBy(roomAnswers.optionId);
      reveal = {
        correctOptionId: opts.find((o) => o.isCorrect)!.id,
        tally: opts.map((o) => ({ optionId: o.id, count: tally.find((t) => t.optionId === o.id)?.count ?? 0 })),
        answeredCount: tally.reduce((s, t) => s + t.count, 0),
      };
    }
  }

  const showBoard = d.phase === "reveal" || d.phase === "ended";
  return {
    code: room.code,
    title: loaded.quizTitle,
    phase: d.phase,
    questionCount: loaded.questions.length,
    playerCount: players?.n ?? 0,
    index: d.index,
    opensAt: d.opensAt?.toISOString() ?? null,
    closesAt: d.closesAt?.toISOString() ?? null,
    nextChangeAt: d.nextChangeAt?.toISOString() ?? null,
    serverNow: now.toISOString(),
    question: questionOut,
    reveal,
    leaderboard: showBoard ? await getRoomLeaderboard(room.id, 10) : null,
  };
}

/** Find a player in a room by id + rejoin key. */
export async function findPlayer(roomId: string, playerId: string, rejoinKey: string) {
  const [player] = await db
    .select()
    .from(roomPlayers)
    .where(and(eq(roomPlayers.id, playerId), eq(roomPlayers.roomId, roomId)))
    .limit(1);
  return player && rejoinKeyMatches(rejoinKey, player.rejoinKeyHash) ? player : null;
}

/** One player's private view: own score, rank and current answer (correctness only after reveal). */
export async function getRoomPlayerView(
  code: string,
  playerId: string,
  rejoinKey: string,
  now = new Date(),
): Promise<RoomPlayerView | null> {
  const loaded = await loadRoomByCode(code);
  if (!loaded) return null;
  const player = await findPlayer(loaded.room.id, playerId, rejoinKey);
  if (!player) return null;
  const d = derive(loaded, now);

  const totals = await db
    .select({ playerId: roomPlayers.id, score: sql<number>`coalesce(sum(${roomAnswers.points}), 0)`.mapWith(Number) })
    .from(roomPlayers)
    .leftJoin(roomAnswers, eq(roomAnswers.playerId, roomPlayers.id))
    .where(eq(roomPlayers.roomId, loaded.room.id))
    .groupBy(roomPlayers.id);
  const mine = totals.find((t) => t.playerId === player.id)?.score ?? 0;
  const rank = d.phase === "reveal" || d.phase === "ended" ? totals.filter((t) => t.score > mine).length + 1 : null;

  const question = d.index >= 0 ? loaded.questions[d.index] : undefined;
  let current: RoomPlayerView["current"] = null;
  let unrevealedPoints = 0;
  if (question && (d.phase === "question" || d.phase === "reveal")) {
    const [answer] = await db
      .select()
      .from(roomAnswers)
      .where(and(eq(roomAnswers.playerId, player.id), eq(roomAnswers.questionId, question.id)))
      .limit(1);
    if (answer) {
      const revealed = d.phase === "reveal";
      current = {
        questionId: question.id,
        optionId: answer.optionId,
        isCorrect: revealed ? answer.isCorrect : null,
        points: revealed ? answer.points : null,
      };
      // Don't leak correctness through the running score before the reveal.
      if (!revealed) unrevealedPoints = answer.points;
    }
  }

  return {
    serverNow: now.toISOString(),
    playerId: player.id,
    displayName: player.displayName,
    score: mine - unrevealedPoints,
    rank,
    current,
  };
}
