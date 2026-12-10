/**
 * Shared contracts between the server layer and the UI.
 * These are the ONLY shapes that cross from src/server to pages and components.
 * Correctness never appears in a shape sent before the matching reveal.
 */

// ─── Common ──────────────────────────────────────────────────────────────────

export type PublicOption = { id: string; label: string };

/** A standings row. Equal scores share a rank (no tie-break). Never contains private data. */
export type LeaderboardEntry = {
  rank: number;
  displayName: string;
  score: number;
  /** All-time weekly board only. */
  quizzesTaken?: number;
};

// ─── Weekly quiz ─────────────────────────────────────────────────────────────

export type QuizStatus = "draft" | "scheduled" | "live" | "closed";

/** What anyone may see before starting: no questions. */
export type WeeklyQuizSummary = {
  id: string;
  slug: string;
  title: string;
  description: string;
  instructions: string | null;
  startsAt: string; // ISO 8601
  endsAt: string;
  timeLimitSeconds: number;
  questionCount: number;
  maxScore: number;
  status: QuizStatus;
};

export type WeeklyQuestion = {
  id: string;
  position: number;
  prompt: string;
  points: number;
  options: PublicOption[];
};

/** An attempt in progress: the questions plus the server deadline. */
export type AttemptInProgress = {
  attemptId: string;
  quiz: Pick<WeeklyQuizSummary, "id" | "title" | "timeLimitSeconds">;
  startedAt: string;
  /** Submissions after this are refused (grace included). */
  deadline: string;
  serverNow: string;
  questions: WeeklyQuestion[];
};

export type QuestionReview = {
  questionId: string;
  prompt: string;
  chosenOptionId: string | null;
  correctOptionId: string;
  isCorrect: boolean;
  points: number;
};

export type AttemptResult = {
  attemptId: string;
  quiz: { id: string; title: string; status: QuizStatus };
  score: number;
  maxScore: number;
  correctCount: number;
  questionCount: number;
  elapsedMs: number;
  submittedAt: string;
  rank: number;
  totalParticipants: number;
  /** null until the quiz closes. */
  review: QuestionReview[] | null;
};

/** The current weekly quiz plus both leaderboards (homepage and /quiz). */
export type QuizOverview = { quiz: WeeklyQuizSummary | null; weekly: LeaderboardEntry[]; allTime: LeaderboardEntry[] };

export type StartAttemptResult =
  | { ok: true; attemptId: string }
  | { ok: false; error: "UNAUTHENTICATED" | "QUIZ_NOT_LIVE" | "ALREADY_SUBMITTED" };

export type SubmitAttemptResult =
  | { ok: true; attemptId: string }
  | {
      ok: false;
      error: "UNAUTHENTICATED" | "NOT_STARTED" | "ALREADY_SUBMITTED" | "TIME_UP" | "INVALID_ANSWERS";
    };

// ─── Live rooms ──────────────────────────────────────────────────────────────

export type RoomPhase = "lobby" | "countdown" | "question" | "reveal" | "ended";

export type RoomQuestion = {
  id: string;
  index: number;
  prompt: string;
  points: number;
  timeLimitSeconds: number;
  options: PublicOption[];
};

export type OptionTally = { optionId: string; count: number };

/**
 * The public, cacheable state every player and the projector poll.
 * Identical for everyone in the room, so it contains nothing personal.
 */
export type RoomPublicState = {
  code: string;
  title: string;
  phase: RoomPhase;
  questionCount: number;
  playerCount: number;
  /** -1 in the lobby. */
  index: number;
  /** Present from the countdown on; ISO 8601 server times. */
  opensAt: string | null;
  closesAt: string | null;
  /** When the phase is expected to change by itself (auto-run, timers), if known. */
  nextChangeAt: string | null;
  serverNow: string;
  /** Present in question and reveal phases only. */
  question: RoomQuestion | null;
  /** Reveal phase only. */
  reveal: { correctOptionId: string; tally: OptionTally[]; answeredCount: number } | null;
  /** Reveal and ended phases only. Top 10. */
  leaderboard: LeaderboardEntry[] | null;
};

/** One player's private view, fetched uncached. */
export type RoomPlayerView = {
  /** Uncached server time, for correcting the device clock. */
  serverNow: string;
  playerId: string;
  displayName: string;
  score: number;
  rank: number | null;
  /** The player's answer to the current question, if any. Correctness only after reveal. */
  current: { questionId: string; optionId: string; isCorrect: boolean | null; points: number | null } | null;
};

export type HostCommand = "start" | "next" | "reveal" | "auto" | "manual" | "end";

export type JoinRoomResult =
  | { ok: true; playerId: string; displayName: string }
  | { ok: false; error: "ROOM_NOT_FOUND" | "ROOM_ENDED" | "NAME_TAKEN" | "NAME_NOT_ALLOWED" | "INVALID_NAME" };

export type RoomAnswerResult =
  | { ok: true; locked: true; resumed: boolean }
  | {
      ok: false;
      error: "ROOM_NOT_FOUND" | "NOT_A_PLAYER" | "NOT_OPEN" | "WRONG_QUESTION" | "LATE" | "INVALID_OPTION";
    };

/** What the host console polls (uncached, host only). */
export type HostRoomView = {
  state: RoomPublicState;
  /** Send back with commands; a stale value is refused so two host tabs can't clash. */
  version: number;
  autoRun: boolean;
  players: string[];
  /** Answers received for the current question (host only; not in the public state). */
  answered: number;
  serverNow: string;
};

/** A live quiz a host can open a room for. */
export type LiveQuizOption = { slug: string; title: string; questionCount: number };

/** A room in the host's dashboard. */
export type HostRoomSummary = {
  code: string;
  label: string | null;
  quizTitle: string;
  status: "lobby" | "running" | "ended";
  playerCount: number;
  createdBy: string;
  winner: { name: string; score: number } | null;
  createdAt: string;
};

export type CreateRoomResult = { ok: true; code: string } | { ok: false; error: "UNAUTHORIZED" | "QUIZ_NOT_FOUND" | "NO_QUESTIONS" | "INVALID"; message?: string };

export type HostCommandResult =
  | { ok: true; view: HostRoomView }
  | { ok: false; error: "UNAUTHORIZED" | "ROOM_NOT_FOUND" | "INVALID_COMMAND" | "CONFLICT" };

// ─── Host: events ────────────────────────────────────────────────────────────

export type EventSummary = {
  id: string;
  title: string;
  questionCount: number;
  updatedAt: string;
  /** True once any room for this event has received answers: questions can no longer change. */
  locked: boolean;
};

export type EventDetail = {
  id: string;
  locked: boolean;
  input: import("./schemas").EventInput;
};

export type SaveEventResult = { ok: true; id: string } | { ok: false; error: "UNAUTHORIZED" | "NOT_FOUND" | "LOCKED" | "INVALID"; message?: string };

export type HostAuthResult = { ok: true } | { ok: false; error: "INVALID" | "LOCKED_OUT"; message?: string };

// ─── Staff ───────────────────────────────────────────────────────────────────

export type StaffRole = "admin" | "outreach";
export type StaffAccount = { id: string; username: string; displayName: string; active: boolean; roomCount: number };
export type AccountResult = { ok: true } | { ok: false; error: "UNAUTHORIZED" | "INVALID" | "USERNAME_TAKEN" | "NOT_FOUND"; message?: string };
