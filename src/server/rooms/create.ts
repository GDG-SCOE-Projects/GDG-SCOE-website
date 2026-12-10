import "server-only";
import { and, count, eq, isNull, or } from "drizzle-orm";
import { ROOM_RULES } from "@/lib/rules";
import { db } from "@/server/db/client";
import { isUniqueViolation } from "@/server/db/errors";
import { questions, quizzes, rooms } from "@/server/db/schema";
import { generateRoomCode } from "./crypto";

/**
 * Create a room in the lobby for a live event. By id (dashboard: the host must own the event,
 * or it must be a shared one loaded from a file) or by slug (CLI). Retries on a code collision.
 */
export async function createRoom(
  params: ({ quizSlug: string } | { quizId: string }) & { hostId: string },
): Promise<{ id: string; code: string }> {
  const match =
    "quizId" in params
      ? and(eq(quizzes.id, params.quizId), or(eq(quizzes.hostId, params.hostId), isNull(quizzes.hostId)))
      : eq(quizzes.slug, params.quizSlug);
  const [quiz] = await db
    .select({ id: quizzes.id })
    .from(quizzes)
    .where(and(match, eq(quizzes.kind, "live")))
    .limit(1);
  if (!quiz) throw new RoomError("QUIZ_NOT_FOUND", "No such live event");
  const [qs] = await db.select({ n: count() }).from(questions).where(eq(questions.quizId, quiz.id));
  if (!qs?.n) throw new RoomError("NO_QUESTIONS", "This event has no questions yet");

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

export class RoomError extends Error {
  constructor(
    readonly code: "QUIZ_NOT_FOUND" | "NO_QUESTIONS",
    message: string,
  ) {
    super(message);
  }
}
