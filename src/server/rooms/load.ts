import "server-only";
import { asc, eq } from "drizzle-orm";
import { ROOM_RULES } from "@/lib/rules";
import { db, type Tx } from "@/server/db/client";
import { questions, quizzes, rooms, type RoomRow } from "@/server/db/schema";
import { deriveRoomState } from "./state";

type Executor = typeof db | Tx;

export type LoadedRoom = {
  room: RoomRow;
  quizTitle: string;
  questions: { id: string; prompt: string; points: number; timeLimitSeconds: number }[];
  durationsMs: number[];
};

/** Room + its quiz's questions in order. Pass `lock` inside a transaction to serialise writers. */
export async function loadRoomByCode(code: string, ex: Executor = db, lock = false): Promise<LoadedRoom | null> {
  const query = ex.select().from(rooms).where(eq(rooms.code, code)).limit(1);
  const [room] = lock ? await query.for("update") : await query;
  if (!room) return null;

  const [quiz] = await ex.select({ title: quizzes.title }).from(quizzes).where(eq(quizzes.id, room.quizId)).limit(1);
  const qs = await ex
    .select({
      id: questions.id,
      prompt: questions.prompt,
      points: questions.points,
      timeLimitSeconds: questions.timeLimitSeconds,
    })
    .from(questions)
    .where(eq(questions.quizId, room.quizId))
    .orderBy(asc(questions.position));

  const withTimers = qs.map((q) => ({ ...q, timeLimitSeconds: q.timeLimitSeconds ?? ROOM_RULES.defaultQuestionSeconds }));
  return {
    room,
    quizTitle: quiz?.title ?? "",
    questions: withTimers,
    durationsMs: withTimers.map((q) => q.timeLimitSeconds * 1000),
  };
}

export function derive(loaded: LoadedRoom, now: Date) {
  return deriveRoomState(loaded.room, loaded.durationsMs, now);
}
