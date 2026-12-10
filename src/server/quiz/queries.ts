import "server-only";
import { and, asc, count, desc, eq, gt, isNotNull, lte } from "drizzle-orm";
import { WEEKLY_RULES } from "@/lib/rules";
import type { AttemptInProgress, AttemptResult, QuestionReview, WeeklyQuizSummary } from "@/lib/types";
import { db } from "@/server/db/client";
import { attempts, options, questions, quizzes, responses, type QuizRow } from "@/server/db/schema";
import { maxScoreFor } from "@/server/scoring";
import { getQuizStatus } from "./status";

/** The latest weekly quiz that is open right now, without its questions. */
export async function getLiveWeeklyQuiz(now = new Date()): Promise<WeeklyQuizSummary | null> {
  const [quiz] = await db
    .select()
    .from(quizzes)
    .where(
      and(eq(quizzes.kind, "weekly"), eq(quizzes.isPublished, true), lte(quizzes.startsAt, now), gt(quizzes.endsAt, now)),
    )
    .orderBy(desc(quizzes.startsAt))
    .limit(1);
  return quiz ? summarize(quiz, now) : null;
}

export async function getWeeklyQuizBySlug(slug: string, now = new Date()): Promise<WeeklyQuizSummary | null> {
  const [quiz] = await db
    .select()
    .from(quizzes)
    .where(and(eq(quizzes.slug, slug), eq(quizzes.kind, "weekly"), eq(quizzes.isPublished, true)))
    .limit(1);
  return quiz ? summarize(quiz, now) : null;
}

async function summarize(quiz: QuizRow, now: Date): Promise<WeeklyQuizSummary> {
  const weights = await db.select({ points: questions.points }).from(questions).where(eq(questions.quizId, quiz.id));
  return {
    id: quiz.id,
    slug: quiz.slug,
    title: quiz.title,
    description: quiz.description,
    instructions: quiz.instructions,
    startsAt: quiz.startsAt!.toISOString(),
    endsAt: quiz.endsAt!.toISOString(),
    timeLimitSeconds: quiz.timeLimitSeconds!,
    questionCount: weights.length,
    maxScore: maxScoreFor(weights.map((w) => w.points)),
    status: getQuizStatus(quiz, now),
  };
}

/** Last moment a submission for this attempt is accepted: the earlier of its time limit and the quiz close, plus grace. */
export function attemptDeadline(startedAt: Date, timeLimitSeconds: number, quizEndsAt: Date): Date {
  const limitEnd = startedAt.getTime() + timeLimitSeconds * 1000;
  return new Date(Math.min(limitEnd, quizEndsAt.getTime()) + WEEKLY_RULES.submitGraceMs);
}

export async function getAttemptForUser(quizId: string, participantId: string) {
  const [row] = await db
    .select({ id: attempts.id, submittedAt: attempts.submittedAt })
    .from(attempts)
    .where(and(eq(attempts.quizId, quizId), eq(attempts.participantId, participantId)))
    .limit(1);
  return row ? { id: row.id, submitted: row.submittedAt !== null } : null;
}

/** Questions for an unsubmitted attempt owned by this participant. Never selects is_correct. */
export async function getAttemptInProgress(
  attemptId: string,
  participantId: string,
  now = new Date(),
): Promise<AttemptInProgress | null> {
  const [row] = await db
    .select({ attempt: attempts, quiz: quizzes })
    .from(attempts)
    .innerJoin(quizzes, eq(quizzes.id, attempts.quizId))
    .where(and(eq(attempts.id, attemptId), eq(attempts.participantId, participantId)))
    .limit(1);
  if (!row || row.attempt.submittedAt) return null;

  const qs = await db
    .select({ id: questions.id, position: questions.position, prompt: questions.prompt, points: questions.points })
    .from(questions)
    .where(eq(questions.quizId, row.quiz.id))
    .orderBy(asc(questions.position));
  const opts = await db
    .select({ id: options.id, label: options.label, questionId: options.questionId })
    .from(options)
    .innerJoin(questions, eq(questions.id, options.questionId))
    .where(eq(questions.quizId, row.quiz.id))
    .orderBy(asc(options.position));

  return {
    attemptId: row.attempt.id,
    quiz: { id: row.quiz.id, title: row.quiz.title, timeLimitSeconds: row.quiz.timeLimitSeconds! },
    startedAt: row.attempt.startedAt.toISOString(),
    deadline: attemptDeadline(row.attempt.startedAt, row.quiz.timeLimitSeconds!, row.quiz.endsAt!).toISOString(),
    serverNow: now.toISOString(),
    questions: qs.map((q) => ({
      ...q,
      options: opts.filter((o) => o.questionId === q.id).map(({ id, label }) => ({ id, label })),
    })),
  };
}

/** A submitted attempt's result, for its owner only. The answer review appears once the quiz closes. */
export async function getAttemptResult(
  attemptId: string,
  participantId: string,
  now = new Date(),
): Promise<AttemptResult | null> {
  const [row] = await db
    .select({ attempt: attempts, quiz: quizzes })
    .from(attempts)
    .innerJoin(quizzes, eq(quizzes.id, attempts.quizId))
    .where(and(eq(attempts.id, attemptId), eq(attempts.participantId, participantId)))
    .limit(1);
  if (!row) return null;
  const { attempt, quiz } = row;
  const { score, submittedAt } = attempt;
  if (submittedAt === null || score === null) return null;
  const status = getQuizStatus(quiz, now);

  const total =
    (
      await db
        .select({ n: count() })
        .from(attempts)
        .where(and(eq(attempts.quizId, quiz.id), isNotNull(attempts.submittedAt)))
    )[0]?.n ?? 0;
  const above =
    (
      await db
        .select({ n: count() })
        .from(attempts)
        .where(and(eq(attempts.quizId, quiz.id), isNotNull(attempts.submittedAt), gt(attempts.score, score)))
    )[0]?.n ?? 0;

  const qs = await db
    .select({ id: questions.id, prompt: questions.prompt })
    .from(questions)
    .where(eq(questions.quizId, quiz.id))
    .orderBy(asc(questions.position));

  let review: QuestionReview[] | null = null;
  if (status === "closed") {
    const correct = await db
      .select({ questionId: options.questionId, optionId: options.id })
      .from(options)
      .innerJoin(questions, eq(questions.id, options.questionId))
      .where(and(eq(questions.quizId, quiz.id), eq(options.isCorrect, true)));
    const chosen = await db.select().from(responses).where(eq(responses.attemptId, attempt.id));
    review = qs.map((q) => {
      const r = chosen.find((c) => c.questionId === q.id);
      return {
        questionId: q.id,
        prompt: q.prompt,
        chosenOptionId: r?.optionId ?? null,
        correctOptionId: correct.find((c) => c.questionId === q.id)!.optionId,
        isCorrect: r?.isCorrect ?? false,
        points: r?.points ?? 0,
      };
    });
  }

  return {
    attemptId: attempt.id,
    quiz: { id: quiz.id, title: quiz.title, status },
    score,
    maxScore: attempt.maxScore,
    correctCount: attempt.correctCount!,
    questionCount: qs.length,
    elapsedMs: attempt.elapsedMs!,
    submittedAt: submittedAt.toISOString(),
    rank: above + 1,
    totalParticipants: total,
    review,
  };
}
