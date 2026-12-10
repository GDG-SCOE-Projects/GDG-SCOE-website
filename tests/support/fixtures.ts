import type { LiveQuizFile, WeeklyQuizFile } from "@/lib/schemas";

const q = (prompt: string, correct: number) => ({
  prompt,
  points: 1,
  options: ["A", "B", "C", "D"].map((label, i) => ({ label: `${prompt} ${label}`, correct: i === correct })),
});

export const weeklyQuiz = (overrides: Partial<WeeklyQuizFile> = {}): WeeklyQuizFile => ({
  kind: "weekly",
  slug: "2026-w51-git-basics",
  title: "Git Basics",
  description: "Test",
  startsAt: "2026-12-15T00:00:00+05:30",
  endsAt: "2026-12-22T00:00:00+05:30",
  timeLimitSeconds: 300,
  published: true,
  questions: [q("Q1", 0), q("Q2", 1), q("Q3", 2), q("Q4", 3)],
  ...overrides,
});

export const liveQuiz = (overrides: Partial<LiveQuizFile> = {}): LiveQuizFile => ({
  kind: "live",
  slug: "ai-or-real-live",
  title: "AI or Real?",
  description: "Live",
  questions: [
    { ...q("L1", 0), timeLimitSeconds: 20 },
    { ...q("L2", 1), timeLimitSeconds: 10 },
    { ...q("L3", 2), timeLimitSeconds: 15 },
  ],
  ...overrides,
});
