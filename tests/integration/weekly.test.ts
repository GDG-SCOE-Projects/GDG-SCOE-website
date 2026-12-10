import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { WEEKLY_RULES } from "@/lib/rules";
import { closeDb, db } from "@/server/db/client";
import { participants } from "@/server/db/schema";
import { getAllTimeLeaderboard, getWeeklyLeaderboard } from "@/server/leaderboard/queries";
import { loadQuizFile } from "@/server/quiz/load";
import { getAttemptInProgress, getAttemptResult, getLiveWeeklyQuiz } from "@/server/quiz/queries";
import { startAttempt, submitAttempt } from "@/server/quiz/submit";
import { weeklyQuiz } from "../support/fixtures";
import { resetDb } from "../support/test-db";

vi.mock("@/server/db/client", async () => (await import("../support/test-db")).createTestDb());

const LIVE = new Date("2026-12-16T12:00:00+05:30");
const after = (ms: number) => new Date(LIVE.getTime() + ms);
const participant = async (name: string) =>
  (await db.insert(participants).values({ googleSub: `sub-${name}`, email: `${name}@x.test`, displayName: name }).returning())[0]!;

/** Fixture: question i's correct option is option i. */
async function answersFor(attemptId: string, participantId: string, correct: boolean[]) {
  const a = (await getAttemptInProgress(attemptId, participantId, LIVE))!;
  return a.questions.map((q, i) => ({ questionId: q.id, optionId: q.options[correct[i] ? i : (i + 1) % 4]!.id }));
}

beforeEach(async () => resetDb(db as never));
afterAll(async () => closeDb());

describe("weekly quiz", () => {
  it("full attempt: start only while live, resume, no answers leaked, score by time left, one submission, review after close", async () => {
    const { id: quizId } = await loadQuizFile(weeklyQuiz());
    const p = await participant("Asha");

    expect(await startAttempt(quizId, p.id, new Date("2026-12-14T00:00:00Z"))).toEqual({ ok: false, error: "QUIZ_NOT_LIVE" });
    const start = await startAttempt(quizId, p.id, LIVE);
    const resumed = await startAttempt(quizId, p.id, after(5_000));
    if (!start.ok || !resumed.ok) throw new Error("start failed");
    expect(resumed.attemptId).toBe(start.attemptId);
    expect((await getLiveWeeklyQuiz(LIVE))?.questionCount).toBe(4);
    expect(JSON.stringify(await getAttemptInProgress(start.attemptId, p.id, LIVE))).not.toMatch(/correct/i);

    // 150 of 300 s used → factor 0.75 → 3 correct × 750.
    const answers = await answersFor(start.attemptId, p.id, [true, true, true, false]);
    expect((await submitAttempt({ attemptId: start.attemptId, answers }, p.id, after(150_000))).ok).toBe(true);
    expect(await submitAttempt({ attemptId: start.attemptId, answers }, p.id, after(151_000))).toEqual({ ok: false, error: "ALREADY_SUBMITTED" });
    expect(await startAttempt(quizId, p.id, after(152_000))).toEqual({ ok: false, error: "ALREADY_SUBMITTED" });

    const open = (await getAttemptResult(start.attemptId, p.id, after(160_000)))!;
    expect([open.score, open.correctCount, open.maxScore, open.rank, open.review]).toEqual([2250, 3, 4000, 1, null]);
    const closed = (await getAttemptResult(start.attemptId, p.id, new Date("2026-12-23T00:00:00Z")))!;
    expect(closed.review?.filter((r) => r.isCorrect)).toHaveLength(3);
  });

  it("refuses someone else's attempt, mismatched options, late submissions, and reloading a quiz in use", async () => {
    const { id: quizId } = await loadQuizFile(weeklyQuiz());
    const [p, other] = [await participant("Asha"), await participant("Bilal")];
    const start = await startAttempt(quizId, p.id, LIVE);
    if (!start.ok) throw new Error("start failed");
    const answers = await answersFor(start.attemptId, p.id, [true, true, true, true]);
    const submit = (input: typeof answers, who: string, ms: number) => submitAttempt({ attemptId: start.attemptId, answers: input }, who, after(ms));

    expect(await submit(answers, other.id, 1_000)).toEqual({ ok: false, error: "NOT_STARTED" });
    expect(await submit([{ questionId: answers[0]!.questionId, optionId: answers[1]!.optionId }], p.id, 1_000)).toEqual({
      ok: false,
      error: "INVALID_ANSWERS",
    });
    expect(await submit(answers, p.id, 300_000 + WEEKLY_RULES.submitGraceMs + 1)).toEqual({ ok: false, error: "TIME_UP" });
    await expect(loadQuizFile(weeklyQuiz({ title: "Changed" }))).rejects.toThrow(/already has attempts/);
  });

  it("ranks by score alone — equal scores share a rank — on weekly and all-time boards", async () => {
    const { id: quizId } = await loadQuizFile(weeklyQuiz());
    const results = { Asha: [true, true, false, false], Bilal: [true, true, false, false], Chen: [true, false, false, false] };
    for (const [name, correct] of Object.entries(results)) {
      const p = await participant(name);
      const s = await startAttempt(quizId, p.id, LIVE);
      if (!s.ok) throw new Error("start failed");
      await submitAttempt({ attemptId: s.attemptId, answers: await answersFor(s.attemptId, p.id, correct) }, p.id, after(60_000));
    }
    expect((await getWeeklyLeaderboard(quizId)).map((r) => [r.rank, r.displayName])).toEqual([[1, "Asha"], [1, "Bilal"], [3, "Chen"]]);
    expect((await getAllTimeLeaderboard()).map((r) => [r.rank, r.quizzesTaken])).toEqual([[1, 1], [1, 1], [3, 1]]);
  });
});
