"use client";

import { useState } from "react";
import { RankList } from "@/components/live/RankList";
import type { LeaderboardEntry } from "@/lib/types";

/** Top 10, switchable between this week's quiz and all time. Equal scores share a rank. */
export function Leaderboard({ weekly, allTime }: { weekly: LeaderboardEntry[]; allTime: LeaderboardEntry[] }) {
  const [board, setBoard] = useState<"weekly" | "all-time">(weekly.length ? "weekly" : "all-time");
  const rows = board === "weekly" ? weekly : allTime;

  return (
    <div className="rounded-3xl border border-rule p-7 md:p-9">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-medium">Leaderboard</h3>
        <div role="tablist" aria-label="Leaderboard period" className="flex rounded-full border border-rule p-1 text-sm">
          {(["weekly", "all-time"] as const).map((b) => (
            <button
              key={b}
              role="tab"
              type="button"
              aria-selected={board === b}
              onClick={() => setBoard(b)}
              className={`rounded-full px-3.5 py-1.5 whitespace-nowrap transition-colors ${board === b ? "bg-white text-black" : "text-graphite hover:text-white"}`}
            >
              {b === "weekly" ? "This week" : "All time"}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <RankList rows={rows} empty="No scores yet. Names appear here as soon as people finish the quiz." />
      </div>
    </div>
  );
}
