/**
 * Product rules shared by server, scripts and UI. Change a value here and every
 * consumer (validation, scoring, timers) follows.
 */

export const SCORING = {
  /** Points for a correct answer with a weight of 1, before the time factor. */
  basePoints: 1000,
  /** Time factor at zero time left. Full time left = 1.0, linear in between. */
  minFactor: 0.5,
} as const;

export const WEEKLY_RULES = {
  minQuestions: 4,
  maxQuestions: 5,
  minOptions: 2,
  maxOptions: 6,
  minTimeLimitSeconds: 30,
  maxTimeLimitSeconds: 60 * 30,
  /** Network allowance after the attempt's time limit before a submission is refused. */
  submitGraceMs: 10_000,
} as const;

export const ROOM_RULES = {
  minQuestions: 1,
  maxQuestions: 50,
  minOptions: 2,
  maxOptions: 6,
  minQuestionSeconds: 5,
  maxQuestionSeconds: 120,
  defaultQuestionSeconds: 20,
  /** "Get ready" countdown before each question becomes answerable. */
  leadInMs: 3_000,
  /** Network allowance after a question's timer ends. */
  answerGraceMs: 1_500,
  /** In auto-run, how long the reveal stays up before the next question. */
  autoRevealMs: 6_000,
  codeLength: 6,
  /** No 0/O, 1/I/L: codes are read off a projector. */
  codeAlphabet: "ABCDEFGHJKMNPQRSTUVWXYZ23456789",
  minNameLength: 1,
  maxNameLength: 24,
  /** Polled public state is cached at the edge for this long. */
  stateCacheSeconds: 1,
} as const;
