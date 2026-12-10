import "server-only";
import type { QuizStatus } from "@/lib/types";

/** Weekly quiz status, derived from the published flag and window against the server clock. */
export function getQuizStatus(
  quiz: { isPublished: boolean; startsAt: Date | null; endsAt: Date | null },
  now: Date,
): QuizStatus {
  if (!quiz.isPublished || !quiz.startsAt || !quiz.endsAt) return "draft";
  if (now < quiz.startsAt) return "scheduled";
  if (now < quiz.endsAt) return "live";
  return "closed";
}
