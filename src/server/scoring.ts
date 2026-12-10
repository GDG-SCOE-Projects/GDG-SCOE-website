import "server-only";
import { SCORING } from "@/lib/rules";

/**
 * Time-left scoring, shared by weekly attempts and live rooms.
 *   points = basePoints × weight × factor
 *   factor = minFactor + (1 − minFactor) × (timeLeft / total)   → 1.0 with full time left, minFactor at zero
 * A correct answer therefore always earns at least basePoints × weight × minFactor; a wrong one earns 0.
 * Pure functions: no DB, no clock.
 */

export function timeFactor(timeLeftMs: number, totalMs: number): number {
  if (!(totalMs > 0)) throw new RangeError("totalMs must be positive");
  const fraction = Math.min(Math.max(timeLeftMs / totalMs, 0), 1);
  return SCORING.minFactor + (1 - SCORING.minFactor) * fraction;
}

export function pointsFor(params: { correct: boolean; weight: number; timeLeftMs: number; totalMs: number }): number {
  if (!params.correct) return 0;
  return Math.round(SCORING.basePoints * params.weight * timeFactor(params.timeLeftMs, params.totalMs));
}

/** Highest possible score: every question correct with full time left. */
export function maxScoreFor(weights: number[]): number {
  return weights.reduce((sum, w) => sum + SCORING.basePoints * w, 0);
}

export type ScorableQuestion = { id: string; points: number; correctOptionId: string };

export type ScoredAnswer = {
  questionId: string;
  chosenOptionId: string | null;
  correctOptionId: string;
  isCorrect: boolean;
  points: number;
};

/**
 * Weekly attempt: one time factor for the whole attempt (time left on the attempt's limit),
 * applied to every correct answer. Unanswered questions score 0.
 */
export function scoreWeeklyAttempt(params: {
  questions: ScorableQuestion[];
  answers: ReadonlyMap<string, string>; // questionId → optionId
  elapsedMs: number;
  timeLimitMs: number;
}) {
  const timeLeftMs = params.timeLimitMs - params.elapsedMs;
  const perQuestion: ScoredAnswer[] = params.questions.map((q) => {
    const chosen = params.answers.get(q.id) ?? null;
    const isCorrect = chosen !== null && chosen === q.correctOptionId;
    return {
      questionId: q.id,
      chosenOptionId: chosen,
      correctOptionId: q.correctOptionId,
      isCorrect,
      points: pointsFor({ correct: isCorrect, weight: q.points, timeLeftMs, totalMs: params.timeLimitMs }),
    };
  });
  return {
    score: perQuestion.reduce((s, a) => s + a.points, 0),
    maxScore: maxScoreFor(params.questions.map((q) => q.points)),
    correctCount: perQuestion.filter((a) => a.isCorrect).length,
    perQuestion,
  };
}
