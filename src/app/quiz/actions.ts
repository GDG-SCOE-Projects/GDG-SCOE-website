"use server";

import { revalidateTag } from "next/cache";
import { z } from "zod";
import { SubmitAttemptInputSchema } from "@/lib/schemas";
import type { StartAttemptResult, SubmitAttemptResult } from "@/lib/types";
import { getCurrentParticipantId } from "@/server/auth";
import { startAttempt, submitAttempt } from "@/server/quiz/submit";

/** Start (or resume) the signed-in participant's one attempt at a weekly quiz. */
export async function startQuizAction(quizId: string): Promise<StartAttemptResult> {
  const participantId = await getCurrentParticipantId();
  if (!participantId) return { ok: false, error: "UNAUTHENTICATED" };
  if (!z.uuid().safeParse(quizId).success) return { ok: false, error: "QUIZ_NOT_LIVE" };
  return startAttempt(quizId, participantId);
}

/** Submit answers; the server scores them. Revalidates the leaderboard cache on success. */
export async function submitQuizAction(input: unknown): Promise<SubmitAttemptResult> {
  const participantId = await getCurrentParticipantId();
  if (!participantId) return { ok: false, error: "UNAUTHENTICATED" };
  const parsed = SubmitAttemptInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID_ANSWERS" };
  const result = await submitAttempt(parsed.data, participantId);
  if (result.ok) revalidateTag("leaderboard", "max");
  return result;
}
