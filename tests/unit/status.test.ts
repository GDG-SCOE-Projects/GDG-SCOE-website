import { describe, expect, it } from "vitest";
import { getQuizStatus } from "@/server/quiz/status";

describe("weekly quiz status", () => {
  it("is derived from the published flag and window, inclusive at the start, exclusive at the end", () => {
    const quiz = { isPublished: true, startsAt: new Date("2026-12-15T00:00:00Z"), endsAt: new Date("2026-12-22T00:00:00Z") };
    expect(getQuizStatus({ ...quiz, isPublished: false }, quiz.startsAt)).toBe("draft");
    expect(getQuizStatus(quiz, new Date(quiz.startsAt.getTime() - 1))).toBe("scheduled");
    expect(getQuizStatus(quiz, quiz.startsAt)).toBe("live");
    expect(getQuizStatus(quiz, quiz.endsAt)).toBe("closed");
  });
});
