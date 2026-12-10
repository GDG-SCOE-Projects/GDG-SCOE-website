import { z } from "zod";
import { isNameAllowed } from "./moderation";
import { ROOM_RULES, WEEKLY_RULES } from "./rules";

/**
 * Runtime validation contracts, shared by server actions and scripts.
 * They mirror the database constraints so bad data is rejected before it reaches SQL.
 */

const nonEmpty = z.string().trim().min(1);
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase words separated by hyphens");
const isoWithOffset = z.iso.datetime({ offset: true });

const optionsSchema = (min: number, max: number) =>
  z
    .array(z.object({ label: nonEmpty, correct: z.boolean().optional().default(false) }))
    .min(min)
    .max(max)
    .refine((o) => o.filter((x) => x.correct).length === 1, "Each question must have exactly one correct option")
    .refine((o) => new Set(o.map((x) => x.label.toLowerCase())).size === o.length, "Option labels must be unique");

// ─── Quiz files (quizzes/*.json) ─────────────────────────────────────────────

export const WeeklyQuizFileSchema = z
  .object({
    kind: z.literal("weekly"),
    slug,
    title: nonEmpty,
    description: nonEmpty,
    instructions: nonEmpty.optional(),
    startsAt: isoWithOffset,
    endsAt: isoWithOffset,
    timeLimitSeconds: z.int().min(WEEKLY_RULES.minTimeLimitSeconds).max(WEEKLY_RULES.maxTimeLimitSeconds),
    published: z.boolean().optional().default(true),
    questions: z
      .array(
        z.object({
          prompt: nonEmpty,
          points: z.int().positive().optional().default(1),
          options: optionsSchema(WEEKLY_RULES.minOptions, WEEKLY_RULES.maxOptions),
        }),
      )
      .min(WEEKLY_RULES.minQuestions)
      .max(WEEKLY_RULES.maxQuestions),
  })
  .refine((q) => new Date(q.endsAt) > new Date(q.startsAt), { message: "endsAt must be after startsAt", path: ["endsAt"] });

export const LiveQuizFileSchema = z.object({
  kind: z.literal("live"),
  slug,
  title: nonEmpty,
  description: nonEmpty,
  instructions: nonEmpty.optional(),
  questions: z
    .array(
      z.object({
        prompt: nonEmpty,
        points: z.int().positive().optional().default(1),
        timeLimitSeconds: z
          .int()
          .min(ROOM_RULES.minQuestionSeconds)
          .max(ROOM_RULES.maxQuestionSeconds)
          .optional()
          .default(ROOM_RULES.defaultQuestionSeconds),
        options: optionsSchema(ROOM_RULES.minOptions, ROOM_RULES.maxOptions),
      }),
    )
    .min(ROOM_RULES.minQuestions)
    .max(ROOM_RULES.maxQuestions),
});

export const QuizFileSchema = z.discriminatedUnion("kind", [WeeklyQuizFileSchema, LiveQuizFileSchema]);
export type WeeklyQuizFile = z.infer<typeof WeeklyQuizFileSchema>;
export type LiveQuizFile = z.infer<typeof LiveQuizFileSchema>;
export type QuizFile = z.infer<typeof QuizFileSchema>;

// ─── Weekly actions ──────────────────────────────────────────────────────────

/** Unanswered questions are simply omitted; they score zero. */
export const SubmitAttemptInputSchema = z.object({
  attemptId: z.uuid(),
  answers: z
    .array(z.object({ questionId: z.uuid(), optionId: z.uuid() }))
    .max(WEEKLY_RULES.maxQuestions)
    .refine((a) => new Set(a.map((x) => x.questionId)).size === a.length, "Each question can be answered only once"),
});
export type SubmitAttemptInput = z.infer<typeof SubmitAttemptInputSchema>;

// ─── Room actions ────────────────────────────────────────────────────────────

export const RoomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .length(ROOM_RULES.codeLength)
  .regex(/^[A-HJKMNP-Z2-9]+$/, "Invalid room code");

/** Issue message used to tell an offensive name apart from a badly formatted one. */
export const NAME_NOT_ALLOWED = "NAME_NOT_ALLOWED";

export const DisplayNameSchema = z
  .string()
  .trim()
  .transform((s) => s.replace(/\s+/g, " "))
  .pipe(z.string().min(ROOM_RULES.minNameLength).max(ROOM_RULES.maxNameLength))
  .refine((s) => !/[\p{Cc}<>]/u.test(s), "Name contains invalid characters")
  .refine(isNameAllowed, NAME_NOT_ALLOWED);

export const JoinRoomInputSchema = z.object({ code: RoomCodeSchema, name: DisplayNameSchema });
export type JoinRoomInput = z.infer<typeof JoinRoomInputSchema>;

export const RoomAnswerInputSchema = z.object({
  code: RoomCodeSchema,
  questionId: z.uuid(),
  optionId: z.uuid(),
});
export type RoomAnswerInput = z.infer<typeof RoomAnswerInputSchema>;

export const HostLoginInputSchema = z.object({
  username: z.string().trim().toLowerCase().min(1).max(32),
  password: z.string().min(1).max(200),
});

export const HostCommandInputSchema = z.object({
  code: RoomCodeSchema,
  command: z.enum(["start", "next", "reveal", "auto", "manual", "end"]),
  /** The room version the host's screen was showing; stale commands are refused. */
  expectedVersion: z.int().nonnegative().optional(),
});
export type HostCommandInput = z.infer<typeof HostCommandInputSchema>;

// ─── Script inputs ───────────────────────────────────────────────────────────

export const CreateHostInputSchema = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_.-]{3,32}$/, "3–32 chars: a-z 0-9 _ . -"),
  displayName: nonEmpty.max(60),
  password: z.string().min(10, "Use at least 10 characters").max(200),
});

// ─── Host: events (live quizzes edited in the app) ───────────────────────────

export const EventQuestionSchema = z
  .object({
    prompt: nonEmpty.max(300),
    options: z.array(nonEmpty.max(120)).min(ROOM_RULES.minOptions).max(ROOM_RULES.maxOptions),
    correctIndex: z.int().nonnegative(),
    timeLimitSeconds: z.int().min(ROOM_RULES.minQuestionSeconds).max(ROOM_RULES.maxQuestionSeconds),
    points: z.int().min(1).max(5),
  })
  .refine((q) => q.correctIndex < q.options.length, { message: "Mark one of the options as correct", path: ["correctIndex"] })
  .refine((q) => new Set(q.options.map((o) => o.trim().toLowerCase())).size === q.options.length, {
    message: "Options must be different from each other",
    path: ["options"],
  });

export const EventInputSchema = z.object({
  title: nonEmpty.max(120),
  description: z.string().trim().max(300),
  questions: z.array(EventQuestionSchema).min(ROOM_RULES.minQuestions).max(ROOM_RULES.maxQuestions),
});
export type EventInput = z.infer<typeof EventInputSchema>;
export type EventQuestion = z.infer<typeof EventQuestionSchema>;

const username = z.string().trim().toLowerCase().regex(/^[a-z0-9_.-]{3,32}$/, "Use 3–32 characters: letters, numbers, _ . -");
export const StaffPasswordSchema = z.string().min(10, "Use at least 10 characters").max(200);

export const OutreachAccountInputSchema = z.object({
  username,
  displayName: nonEmpty.max(60),
  password: StaffPasswordSchema,
});

export const CreateRoomInputSchema = z.object({
  quizId: z.uuid(),
  label: z.string().trim().min(1, "Enter which class this room is for").max(40, "Keep it under 40 characters"),
});
