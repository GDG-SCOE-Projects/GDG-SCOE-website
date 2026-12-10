import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import type { SubmitAttemptInput } from "@/lib/schemas";
import type { StartAttemptResult, SubmitAttemptResult } from "@/lib/types";
import { db } from "@/server/db/client";
import { attempts, options, questions, quizzes, responses } from "@/server/db/schema";
import { maxScoreFor, scoreWeeklyAttempt } from "@/server/scoring";
import { attemptDeadline } from "./queries";
import { getQuizStatus } from "./status";

/**
 * Start (or resume) the participant's one attempt. The server's clock records the start;
 * starting uses up the attempt, so questions can't be previewed and retried.
 */
export async function startAttempt(quizId: string, participantId: string, now = new Date()): Promise<StartAttemptResult> {
  const [quiz] = await db
    .select()
    .from(quizzes)
    .where(and(eq(quizzes.id, quizId), eq(quizzes.kind, "weekly")))
    .limit(1);

  const existing = async () =>
    (
      await db
        .select({ id: attempts.id, submittedAt: attempts.submittedAt })
        .from(attempts)
        .where(and(eq(attempts.quizId, quizId), eq(attempts.participantId, participantId)))
        .limit(1)
    )[0];

  const found = await existing();
  if (found) return found.submittedAt ? { ok: false, error: "ALREADY_SUBMITTED" } : { ok: true, attemptId: found.id };
  if (!quiz || getQuizStatus(quiz, now) !== "live") return { ok: false, error: "QUIZ_NOT_LIVE" };

  const weights = await db.select({ points: questions.points }).from(questions).where(eq(questions.quizId, quizId));
  await db
    .insert(attempts)
    .values({ quizId, participantId, startedAt: now, maxScore: maxScoreFor(weights.map((w) => w.points)) })
    .onConflictDoNothing({ target: [attempts.quizId, attempts.participantId] });

  // Re-read: covers the race where two tabs start at once (both get the same attempt).
  const created = await existing();
  if (!created) throw new Error("Attempt was not created");
  return created.submittedAt ? { ok: false, error: "ALREADY_SUBMITTED" } : { ok: true, attemptId: created.id };
}

/** Score and finalise an attempt. Every check runs server-side; the client only sends choices. */
export async function submitAttempt(
  input: SubmitAttemptInput,
  participantId: string,
  now = new Date(),
): Promise<SubmitAttemptResult> {
  return db.transaction(async (tx) => {
    const [attempt] = await tx
      .select()
      .from(attempts)
      .where(and(eq(attempts.id, input.attemptId), eq(attempts.participantId, participantId)))
      .for("update")
      .limit(1);
    if (!attempt) return { ok: false, error: "NOT_STARTED" } as const;
    if (attempt.submittedAt) return { ok: false, error: "ALREADY_SUBMITTED" } as const;

    const [quiz] = await tx.select().from(quizzes).where(eq(quizzes.id, attempt.quizId)).limit(1);
    if (!quiz?.timeLimitSeconds || !quiz.endsAt) throw new Error("Weekly quiz is missing its window");
    if (now > attemptDeadline(attempt.startedAt, quiz.timeLimitSeconds, quiz.endsAt)) {
      return { ok: false, error: "TIME_UP" } as const;
    }

    const quizOptions = await tx
      .select({ questionId: questions.id, points: questions.points, optionId: options.id, isCorrect: options.isCorrect })
      .from(questions)
      .innerJoin(options, eq(options.questionId, questions.id))
      .where(eq(questions.quizId, quiz.id));

    const optionToQuestion = new Map(quizOptions.map((o) => [o.optionId, o.questionId]));
    if (input.answers.some((a) => optionToQuestion.get(a.optionId) !== a.questionId)) {
      return { ok: false, error: "INVALID_ANSWERS" } as const;
    }

    const scorable = [...new Map(quizOptions.map((o) => [o.questionId, o])).values()].map((q) => ({
      id: q.questionId,
      points: q.points,
      correctOptionId: quizOptions.find((o) => o.questionId === q.questionId && o.isCorrect)!.optionId,
    }));
    const elapsedMs = Math.max(0, now.getTime() - attempt.startedAt.getTime());
    const result = scoreWeeklyAttempt({
      questions: scorable,
      answers: new Map(input.answers.map((a) => [a.questionId, a.optionId])),
      elapsedMs,
      timeLimitMs: quiz.timeLimitSeconds * 1000,
    });

    const updated = await tx
      .update(attempts)
      .set({ submittedAt: now, elapsedMs, correctCount: result.correctCount, score: result.score })
      .where(and(eq(attempts.id, attempt.id), isNull(attempts.submittedAt)))
      .returning({ id: attempts.id });
    if (updated.length === 0) return { ok: false, error: "ALREADY_SUBMITTED" } as const;

    const answered = result.perQuestion.filter((a) => a.chosenOptionId !== null);
    if (answered.length > 0) {
      await tx.insert(responses).values(
        answered.map((a) => ({
          attemptId: attempt.id,
          questionId: a.questionId,
          optionId: a.chosenOptionId!,
          isCorrect: a.isCorrect,
          points: a.points,
        })),
      );
    }
    return { ok: true, attemptId: attempt.id } as const;
  });
}
