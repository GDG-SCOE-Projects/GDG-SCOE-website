import "server-only";
import { and, eq } from "drizzle-orm";
import type { RoomAnswerResult } from "@/lib/types";
import { db } from "@/server/db/client";
import { options, roomAnswers } from "@/server/db/schema";
import { pointsFor } from "@/server/scoring";
import { answerWindow } from "./state";
import { derive, loadRoomByCode } from "./load";
import { findPlayer } from "./queries";

/**
 * Record a player's answer to the open question. Scored at the moment the server receives it:
 * points = time-left factor on this question. One answer per player per question (DB-enforced);
 * a repeat returns the original as "resumed" without scoring twice.
 * Correctness is NOT returned here — players learn it at the reveal.
 */
export async function submitRoomAnswer(params: {
  code: string;
  playerId: string;
  rejoinKey: string;
  questionId: string;
  optionId: string;
  now?: Date;
}): Promise<RoomAnswerResult> {
  const now = params.now ?? new Date();
  const loaded = await loadRoomByCode(params.code);
  if (!loaded) return { ok: false, error: "ROOM_NOT_FOUND" };
  const player = await findPlayer(loaded.room.id, params.playerId, params.rejoinKey);
  if (!player) return { ok: false, error: "NOT_A_PLAYER" };

  const d = derive(loaded, now);
  const question = d.index >= 0 ? loaded.questions[d.index] : undefined;
  if (!question || d.phase === "lobby" || d.phase === "ended" || d.phase === "countdown") {
    return { ok: false, error: "NOT_OPEN" };
  }
  if (question.id !== params.questionId) return { ok: false, error: "WRONG_QUESTION" };

  const [existing] = await db
    .select({ id: roomAnswers.id })
    .from(roomAnswers)
    .where(and(eq(roomAnswers.playerId, player.id), eq(roomAnswers.questionId, question.id)))
    .limit(1);
  if (existing) return { ok: true, locked: true, resumed: true };

  const earlyReveal = loaded.room.revealedAt !== null && d.index === loaded.room.currentIndex;
  const window = answerWindow(d, earlyReveal, now);
  if (window === "not_open") return { ok: false, error: "NOT_OPEN" };
  if (window === "late") return { ok: false, error: "LATE" };

  const [option] = await db
    .select({ isCorrect: options.isCorrect })
    .from(options)
    .where(and(eq(options.id, params.optionId), eq(options.questionId, question.id)))
    .limit(1);
  if (!option) return { ok: false, error: "INVALID_OPTION" };

  const opens = d.opensAt!.getTime();
  const closes = d.closesAt!.getTime();
  const inserted = await db
    .insert(roomAnswers)
    .values({
      roomId: loaded.room.id,
      playerId: player.id,
      questionId: question.id,
      optionId: params.optionId,
      isCorrect: option.isCorrect,
      points: pointsFor({
        correct: option.isCorrect,
        weight: question.points,
        timeLeftMs: closes - now.getTime(),
        totalMs: closes - opens,
      }),
      responseMs: Math.max(0, now.getTime() - opens),
      answeredAt: now,
    })
    .onConflictDoNothing({ target: [roomAnswers.playerId, roomAnswers.questionId] })
    .returning({ id: roomAnswers.id });

  return { ok: true, locked: true, resumed: inserted.length === 0 };
}
