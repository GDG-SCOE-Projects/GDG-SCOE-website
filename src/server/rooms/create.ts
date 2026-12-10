import "server-only";
import { and, count, eq } from "drizzle-orm";
import { ROOM_RULES } from "@/lib/rules";
import { db } from "@/server/db/client";
import { isUniqueViolation } from "@/server/db/errors";
import { questions, quizzes, rooms } from "@/server/db/schema";
import { generateRoomCode } from "./crypto";

/** Create a room in the lobby for a live quiz. Retries on the (rare) code collision. */
export async function createRoom(params: { quizSlug: string; hostId: string }): Promise<{ id: string; code: string }> {
  const [quiz] = await db
    .select({ id: quizzes.id })
    .from(quizzes)
    .where(and(eq(quizzes.slug, params.quizSlug), eq(quizzes.kind, "live")))
    .limit(1);
  if (!quiz) throw new Error(`No live quiz with slug "${params.quizSlug}"`);
  const [qs] = await db.select({ n: count() }).from(questions).where(eq(questions.quizId, quiz.id));
  if (!qs?.n) throw new Error(`Quiz "${params.quizSlug}" has no questions`);

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const [room] = await db
        .insert(rooms)
        .values({ code: generateRoomCode(), quizId: quiz.id, hostId: params.hostId, autoRevealMs: ROOM_RULES.autoRevealMs })
        .returning({ id: rooms.id, code: rooms.code });
      return room!;
    } catch (error) {
      if (!isUniqueViolation(error, "rooms_code_unique")) throw error;
    }
  }
  throw new Error("Could not generate a unique room code");
}
