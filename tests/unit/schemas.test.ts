import { describe, expect, it } from "vitest";
import { isNameAllowed } from "@/lib/moderation";
import { DisplayNameSchema, QuizFileSchema, RoomCodeSchema, SubmitAttemptInputSchema } from "@/lib/schemas";
import { liveQuiz, weeklyQuiz } from "../support/fixtures";

describe("quiz files", () => {
  it("accept valid weekly/live files and reject every rule violation", () => {
    const w = weeklyQuiz();
    const ok = (data: unknown) => QuizFileSchema.safeParse(data).success;
    const setCorrect = (pick: (i: number) => boolean) => ({
      ...w.questions[0]!,
      options: w.questions[0]!.options.map((o, i) => ({ ...o, correct: pick(i) })),
    });

    expect(ok(w)).toBe(true);
    expect(ok({ ...w, questions: w.questions.slice(0, 3) })).toBe(false); // < 4 questions
    expect(ok({ ...w, questions: [...w.questions, ...w.questions] })).toBe(false); // > 5 questions
    expect(ok({ ...w, questions: [setCorrect(() => false), ...w.questions.slice(1)] })).toBe(false); // no correct
    expect(ok({ ...w, questions: [setCorrect((i) => i < 2), ...w.questions.slice(1)] })).toBe(false); // two correct
    expect(ok({ ...w, endsAt: "2026-12-14T00:00:00+05:30" })).toBe(false); // ends before start
    expect(ok({ ...w, startsAt: "2026-12-15T00:00:00" })).toBe(false); // no timezone offset
    expect(ok({ ...w, slug: "Git Basics!" })).toBe(false);

    // Live: per-question timers default to 20 s and are bounded.
    const l = liveQuiz();
    const parsed = QuizFileSchema.parse({ ...l, questions: l.questions.map(({ timeLimitSeconds: _, ...q }) => q) });
    expect(parsed.kind === "live" && parsed.questions[0]!.timeLimitSeconds).toBe(20);
    expect(ok({ ...l, questions: [{ ...l.questions[0]!, timeLimitSeconds: 2 }] })).toBe(false);
  });
});

describe("player input", () => {
  it("normalises codes and names, and blocks offensive names without blocking real ones", () => {
    expect(RoomCodeSchema.parse(" abc234 ")).toBe("ABC234");
    expect(RoomCodeSchema.safeParse("ABC0O1").success).toBe(false); // ambiguous 0/O/1 never issued
    expect(DisplayNameSchema.parse("  Aryan   B  ")).toBe("Aryan B");
    for (const bad of ["<script>", "x".repeat(25), "   "]) expect(DisplayNameSchema.safeParse(bad).success).toBe(false);

    const blocked = ["f4ck boy", "ch.u.t.i.y.a", "BHOSDIKE", "bc wala", "gaandu123", "l a v d a", "madarch0d", "zavadya"];
    const allowed = ["Aryan Balikondwar", "Gandhi", "Chodankar", "Dickson", "Assam Hassan", "Cassandra", "Randhir", "Lundgren"];
    expect(blocked.filter(isNameAllowed)).toEqual([]);
    expect(allowed.filter((n) => !isNameAllowed(n))).toEqual([]);

    const id = () => crypto.randomUUID();
    const q = id();
    expect(SubmitAttemptInputSchema.safeParse({ attemptId: id(), answers: [] }).success).toBe(true); // all skipped
    const twice = [{ questionId: q, optionId: id() }, { questionId: q, optionId: id() }];
    expect(SubmitAttemptInputSchema.safeParse({ attemptId: id(), answers: twice }).success).toBe(false);
  });
});
