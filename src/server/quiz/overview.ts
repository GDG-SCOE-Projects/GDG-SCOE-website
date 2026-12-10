import "server-only";
import type { QuizOverview } from "@/lib/types";

const EMPTY: QuizOverview = { quiz: null, weekly: [], allTime: [] };
/** The homepage never waits longer than this for quiz data. */
const TIMEOUT_MS = 4000;

/** False when DATABASE_URL is missing or still the placeholder from .env.example. */
function databaseConfigured(): boolean {
  const url = process.env.DATABASE_URL;
  if (!url) return false;
  if (url.startsWith("pglite:")) return true;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host !== "" && host !== "host";
  } catch {
    return false;
  }
}

/**
 * The current weekly quiz and both leaderboards, for the homepage and /quiz.
 * Never throws and never hangs: with no database configured it returns immediately,
 * and an unreachable database gives up after a few seconds. Pages then show their
 * "next quiz soon" state instead of an error or an endless load.
 */
export async function loadQuizOverview(): Promise<QuizOverview> {
  if (!databaseConfigured()) return EMPTY;

  const load = async (): Promise<QuizOverview> => {
    const [{ getLiveWeeklyQuiz }, { getWeeklyLeaderboard, getAllTimeLeaderboard }] = await Promise.all([
      import("@/server/quiz/queries"),
      import("@/server/leaderboard/queries"),
    ]);
    const quiz = await getLiveWeeklyQuiz();
    const [weekly, allTime] = await Promise.all([quiz ? getWeeklyLeaderboard(quiz.id, 10) : [], getAllTimeLeaderboard(10)]);
    return { quiz, weekly, allTime };
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`database did not respond within ${TIMEOUT_MS / 1000}s`)), TIMEOUT_MS);
  });
  try {
    return await Promise.race([load(), timeout]);
  } catch (error) {
    console.error("Quiz data unavailable:", error instanceof Error ? error.message : error);
    return EMPTY;
  } finally {
    clearTimeout(timer);
  }
}
