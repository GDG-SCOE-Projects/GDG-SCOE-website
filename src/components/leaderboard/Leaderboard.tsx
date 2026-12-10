"use client";

import { useState } from "react";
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

      {rows.length ? (
        <ol className="mt-6">
          {rows.map((r, i) => (
            <li key={`${r.displayName}-${i}`} className="flex items-baseline gap-4 border-b border-rule py-3 last:border-0">
              <span className="w-6 text-right text-graphite tabular-nums">{r.rank}</span>
              <span className="flex-1 truncate">{r.displayName}</span>
              <span className="tabular-nums">{r.score.toLocaleString("en-IN")}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-6 text-graphite">No scores yet. Names appear here as soon as people finish the quiz.</p>
      )}
    </div>
  );
}
