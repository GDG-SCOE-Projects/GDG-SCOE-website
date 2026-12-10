import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Database schema — the source of truth for every table.
 * Change it only deliberately, then run `npm run db:generate` and commit the migration.
 *
 * Two independent features share one question bank:
 *  - weekly: self-paced quiz, one attempt per participant, scored by time left on the attempt
 *  - live:   host-run rooms on a projector, scored per question by time left on that question
 * Quiz status (draft/scheduled/live/closed) and room phase are derived from timestamps, never stored.
 */

export const quizKind = pgEnum("quiz_kind", ["weekly", "live"]);
export const roomStatus = pgEnum("room_status", ["lobby", "running", "ended"]);
/** admin: everything (quizzes, all rooms, accounts). outreach: open and run rooms only. */
export const staffRole = pgEnum("staff_role", ["admin", "outreach"]);

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const createdAt = () => ts("created_at").notNull().defaultNow();

// ─── Question bank ───────────────────────────────────────────────────────────

/** A question set. Weekly quizzes need a window and a time limit; live quizzes are run in rooms. */
export const quizzes = pgTable(
  "quizzes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    kind: quizKind("kind").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    instructions: text("instructions"),
    startsAt: ts("starts_at"),
    endsAt: ts("ends_at"),
    timeLimitSeconds: integer("time_limit_seconds"),
    isPublished: boolean("is_published").notNull().default(false),
    /** Live events created in the app belong to the host who wrote them. Null for quizzes loaded from files. */
    hostId: uuid("host_id").references((): AnyPgColumn => hosts.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("quizzes_host_idx").on(t.hostId),
    check(
      "quizzes_weekly_fields_required",
      sql`${t.kind} <> 'weekly' OR (${t.startsAt} IS NOT NULL AND ${t.endsAt} IS NOT NULL AND ${t.timeLimitSeconds} IS NOT NULL)`,
    ),
    check("quizzes_window_valid", sql`${t.startsAt} IS NULL OR ${t.endsAt} IS NULL OR ${t.endsAt} > ${t.startsAt}`),
    check("quizzes_time_limit_positive", sql`${t.timeLimitSeconds} IS NULL OR ${t.timeLimitSeconds} > 0`),
    // Lets attempts and rooms reference (id, kind) so the DB guarantees the right kind of quiz.
    unique("quizzes_id_kind_uq").on(t.id, t.kind),
    index("quizzes_kind_window_idx").on(t.kind, t.isPublished, t.startsAt, t.endsAt),
  ],
);

/** A question in a quiz, in `position` order. points is a weight (1 = basePoints). */
export const questions = pgTable(
  "questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    quizId: uuid("quiz_id")
      .notNull()
      .references(() => quizzes.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    prompt: text("prompt").notNull(),
    points: integer("points").notNull().default(1),
    /** Live quizzes only: this question's timer. */
    timeLimitSeconds: integer("time_limit_seconds"),
  },
  (t) => [
    unique("questions_quiz_position_uq").on(t.quizId, t.position),
    check("questions_points_positive", sql`${t.points} > 0`),
    check("questions_time_limit_positive", sql`${t.timeLimitSeconds} IS NULL OR ${t.timeLimitSeconds} > 0`),
  ],
);

/**
 * An answer choice. is_correct is SERVER-ONLY until a reveal.
 * (id, question_id) is unique so answers can reference the pair: the DB itself
 * guarantees a chosen option belongs to the question being answered.
 */
export const options = pgTable(
  "options",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    label: text("label").notNull(),
    isCorrect: boolean("is_correct").notNull().default(false),
  },
  (t) => [
    unique("options_question_position_uq").on(t.questionId, t.position),
    unique("options_id_question_uq").on(t.id, t.questionId),
    // At most one correct option per question; "at least one" is enforced by the quiz loader.
    uniqueIndex("options_one_correct_per_question_uq").on(t.questionId).where(sql`${t.isCorrect}`),
  ],
);

// ─── Weekly quiz ─────────────────────────────────────────────────────────────

/** A person identified by Google sign-in (sign-in itself is built later). Email is never public. */
export const participants = pgTable("participants", {
  id: uuid("id").primaryKey().defaultRandom(),
  googleSub: text("google_sub").notNull().unique(),
  email: text("email").notNull().unique(),
  displayName: text("display_name").notNull(),
  createdAt: createdAt(),
});

/**
 * One attempt at a weekly quiz. Created when the participant starts (server clock),
 * completed on submit. (quiz_id, participant_id) is unique: starting uses up the one attempt.
 * id doubles as the unguessable results URL.
 */
export const attempts = pgTable(
  "attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    quizId: uuid("quiz_id").notNull(),
    quizKind: quizKind("quiz_kind").notNull().default("weekly"),
    participantId: uuid("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "restrict" }),
    startedAt: ts("started_at").notNull().defaultNow(),
    submittedAt: ts("submitted_at"),
    elapsedMs: integer("elapsed_ms"),
    correctCount: integer("correct_count"),
    score: integer("score"),
    maxScore: integer("max_score").notNull(),
  },
  (t) => [
    foreignKey({
      name: "attempts_weekly_quiz_fk",
      columns: [t.quizId, t.quizKind],
      foreignColumns: [quizzes.id, quizzes.kind],
    }).onDelete("restrict"),
    check("attempts_quiz_is_weekly", sql`${t.quizKind} = 'weekly'`),
    unique("attempts_one_per_participant_uq").on(t.quizId, t.participantId),
    // A submitted attempt has all result fields; an in-progress one has none.
    check(
      "attempts_result_complete",
      sql`(${t.submittedAt} IS NULL) = (${t.score} IS NULL) AND (${t.submittedAt} IS NULL) = (${t.elapsedMs} IS NULL) AND (${t.submittedAt} IS NULL) = (${t.correctCount} IS NULL)`,
    ),
    check("attempts_score_range", sql`${t.score} IS NULL OR (${t.score} >= 0 AND ${t.score} <= ${t.maxScore})`),
    check("attempts_elapsed_non_negative", sql`${t.elapsedMs} IS NULL OR ${t.elapsedMs} >= 0`),
    index("attempts_leaderboard_idx").on(t.quizId, t.score.desc()).where(sql`${t.submittedAt} IS NOT NULL`),
    index("attempts_participant_idx").on(t.participantId),
  ],
);

/** The option chosen for one question in one weekly attempt. Unanswered questions have no row. */
export const responses = pgTable(
  "responses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => attempts.id, { onDelete: "cascade" }),
    questionId: uuid("question_id").notNull(),
    optionId: uuid("option_id").notNull(),
    isCorrect: boolean("is_correct").notNull(),
    points: integer("points").notNull(),
  },
  (t) => [
    unique("responses_one_per_question_uq").on(t.attemptId, t.questionId),
    foreignKey({
      name: "responses_option_belongs_to_question_fk",
      columns: [t.optionId, t.questionId],
      foreignColumns: [options.id, options.questionId],
    }).onDelete("restrict"),
    check("responses_points_non_negative", sql`${t.points} >= 0`),
  ],
);

// ─── Live rooms ──────────────────────────────────────────────────────────────

/** A person allowed to run rooms. Created by scripts/create-host.ts. */
export const hosts = pgTable(
  "hosts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    username: text("username").notNull().unique(),
    displayName: text("display_name").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: staffRole("role").notNull().default("outreach"),
    /** Set when the admin removes an account's access; sessions stop working immediately. */
    disabledAt: ts("disabled_at"),
    createdAt: createdAt(),
  },
  (t) => [check("hosts_username_format", sql`${t.username} ~ '^[a-z0-9_.-]{3,32}$'`)],
);

/**
 * One live run of a live quiz. The current question's timing is stored as timestamps;
 * the phase (lobby/countdown/question/reveal/ended) is derived from them and the clock,
 * which is what lets auto-run work without a background process.
 * version increments on every host command (optimistic concurrency between host tabs).
 */
export const rooms = pgTable(
  "rooms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull().unique(),
    /** Which class or group this room is for, e.g. "SE Comp A". */
    label: text("label"),
    quizId: uuid("quiz_id").notNull(),
    quizKind: quizKind("quiz_kind").notNull().default("live"),
    hostId: uuid("host_id")
      .notNull()
      .references(() => hosts.id, { onDelete: "restrict" }),
    status: roomStatus("status").notNull().default("lobby"),
    currentIndex: integer("current_index").notNull().default(-1),
    opensAt: ts("opens_at"),
    closesAt: ts("closes_at"),
    revealedAt: ts("revealed_at"),
    autoRun: boolean("auto_run").notNull().default(false),
    autoRevealMs: integer("auto_reveal_ms").notNull().default(6000),
    version: integer("version").notNull().default(0),
    createdAt: createdAt(),
    startedAt: ts("started_at"),
    endedAt: ts("ended_at"),
  },
  (t) => [
    foreignKey({
      name: "rooms_live_quiz_fk",
      columns: [t.quizId, t.quizKind],
      foreignColumns: [quizzes.id, quizzes.kind],
    }).onDelete("restrict"),
    check("rooms_quiz_is_live", sql`${t.quizKind} = 'live'`),
    check("rooms_code_format", sql`${t.code} ~ '^[A-HJKMNP-Z2-9]{6}$'`),
    check(
      "rooms_running_has_question",
      sql`${t.status} <> 'running' OR (${t.currentIndex} >= 0 AND ${t.opensAt} IS NOT NULL AND ${t.closesAt} IS NOT NULL AND ${t.closesAt} > ${t.opensAt})`,
    ),
    check("rooms_auto_reveal_positive", sql`${t.autoRevealMs} > 0`),
    index("rooms_host_idx").on(t.hostId),
  ],
);

/** A player in a room. Names are unique per room (case-insensitive). Only a hash of the rejoin key is stored. */
export const roomPlayers = pgTable(
  "room_players",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    rejoinKeyHash: text("rejoin_key_hash").notNull(),
    joinedAt: ts("joined_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("room_players_name_uq").on(t.roomId, sql`lower(${t.displayName})`),
    unique("room_players_id_room_uq").on(t.id, t.roomId),
  ],
);

/** One answer by one player to one question in a room. Scored at the moment the server receives it. */
export const roomAnswers = pgTable(
  "room_answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    playerId: uuid("player_id").notNull(),
    questionId: uuid("question_id").notNull(),
    optionId: uuid("option_id").notNull(),
    isCorrect: boolean("is_correct").notNull(),
    points: integer("points").notNull(),
    /** Time from the question opening to the server receiving the answer. */
    responseMs: integer("response_ms").notNull(),
    answeredAt: ts("answered_at").notNull().defaultNow(),
  },
  (t) => [
    unique("room_answers_one_per_question_uq").on(t.playerId, t.questionId),
    foreignKey({
      name: "room_answers_player_in_room_fk",
      columns: [t.playerId, t.roomId],
      foreignColumns: [roomPlayers.id, roomPlayers.roomId],
    }).onDelete("cascade"),
    foreignKey({
      name: "room_answers_option_belongs_to_question_fk",
      columns: [t.optionId, t.questionId],
      foreignColumns: [options.id, options.questionId],
    }).onDelete("restrict"),
    check("room_answers_points_non_negative", sql`${t.points} >= 0`),
    check("room_answers_response_ms_non_negative", sql`${t.responseMs} >= 0`),
    index("room_answers_room_question_idx").on(t.roomId, t.questionId),
  ],
);

export type QuizRow = typeof quizzes.$inferSelect;
export type QuestionRow = typeof questions.$inferSelect;
export type OptionRow = typeof options.$inferSelect;
export type ParticipantRow = typeof participants.$inferSelect;
export type AttemptRow = typeof attempts.$inferSelect;
export type ResponseRow = typeof responses.$inferSelect;
export type HostRow = typeof hosts.$inferSelect;
export type RoomRow = typeof rooms.$inferSelect;
export type RoomPlayerRow = typeof roomPlayers.$inferSelect;
export type RoomAnswerRow = typeof roomAnswers.$inferSelect;

/** Failed staff sign-ins, for the lockout (too many from one address in a short window). */
export const loginFailures = pgTable(
  "login_failures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ip: text("ip").notNull(),
    at: ts("at").notNull().defaultNow(),
  },
  (t) => [index("login_failures_ip_at_idx").on(t.ip, t.at)],
);
