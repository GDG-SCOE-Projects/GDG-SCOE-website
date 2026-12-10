import "server-only";
import { and, asc, count, desc, eq, isNotNull, sql } from "drizzle-orm";
import type { LeaderboardEntry } from "@/lib/types";
import { db } from "@/server/db/client";
import { attempts, participants } from "@/server/db/schema";

/**
 * Weekly-quiz leaderboards. Ranking is by score alone: equal scores share a rank (RANK()),
 * the next rank skips accordingly. Rows with equal scores are listed by name only for stable display.
 * Live-room scores are separate and never appear here.
 */

export async function getWeeklyLeaderboard(quizId: string, limit = 10): Promise<LeaderboardEntry[]> {
  return db
    .select({
      rank: sql<number>`rank() over (order by ${attempts.score} desc)`.mapWith(Number),
      displayName: participants.displayName,
      score: sql<number>`${attempts.score}`.mapWith(Number),
    })
    .from(attempts)
    .innerJoin(participants, eq(participants.id, attempts.participantId))
    .where(and(eq(attempts.quizId, quizId), isNotNull(attempts.submittedAt)))
    .orderBy(desc(attempts.score), asc(participants.displayName))
    .limit(limit);
}

export async function getAllTimeLeaderboard(limit = 10): Promise<LeaderboardEntry[]> {
  const total = sql<number>`sum(${attempts.score})`;
  return db
    .select({
      rank: sql<number>`rank() over (order by sum(${attempts.score}) desc)`.mapWith(Number),
      displayName: participants.displayName,
      score: total.mapWith(Number),
      quizzesTaken: count(attempts.id),
    })
    .from(attempts)
    .innerJoin(participants, eq(participants.id, attempts.participantId))
    .where(isNotNull(attempts.submittedAt))
    .groupBy(participants.id, participants.displayName)
    .orderBy(desc(total), asc(participants.displayName))
    .limit(limit);
}
