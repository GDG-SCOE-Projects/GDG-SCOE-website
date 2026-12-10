import { describe, expect, it } from "vitest";
import { pointsFor, scoreWeeklyAttempt, timeFactor } from "@/server/scoring";

describe("time-left scoring", () => {
  it("runs linearly from 1.0 (full time) to 0.5 (none), clamped, scaled by weight; wrong = 0", () => {
    expect([timeFactor(10_000, 10_000), timeFactor(5_000, 10_000), timeFactor(0, 10_000)]).toEqual([1, 0.75, 0.5]);
    expect([timeFactor(-500, 10_000), timeFactor(20_000, 10_000)]).toEqual([0.5, 1]);
    expect(() => timeFactor(0, 0)).toThrow();
    expect(pointsFor({ correct: true, weight: 2, timeLeftMs: 5_000, totalMs: 10_000 })).toBe(1500);
    expect(pointsFor({ correct: false, weight: 1, timeLeftMs: 10_000, totalMs: 10_000 })).toBe(0);
  });

  it("scores a weekly attempt with one factor for the whole attempt", () => {
    const questions = [
      { id: "q1", points: 1, correctOptionId: "a" },
      { id: "q2", points: 1, correctOptionId: "b" },
      { id: "q3", points: 2, correctOptionId: "c" },
    ];
    const r = scoreWeeklyAttempt({ questions, answers: new Map([["q1", "a"], ["q3", "x"]]), elapsedMs: 150_000, timeLimitMs: 300_000 });
    expect([r.score, r.correctCount, r.maxScore]).toEqual([750, 1, 4000]);
    expect(r.perQuestion.find((p) => p.questionId === "q2")!.chosenOptionId).toBeNull(); // skipped

    const perfect = new Map(questions.map((q) => [q.id, q.correctOptionId]));
    expect(scoreWeeklyAttempt({ questions, answers: perfect, elapsedMs: 0, timeLimitMs: 300_000 }).score).toBe(4000);
  });
});
