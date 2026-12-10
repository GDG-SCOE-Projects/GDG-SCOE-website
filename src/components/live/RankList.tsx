import type { LeaderboardEntry } from "@/lib/types";

/**
 * Standings with the top 1, 3, 5 and 10 set apart. Tiers follow the rank (so shared ranks
 * land in the same tier): 1 is the winner, 2–3, 4–5 and 6–10 each get their own marker.
 */
type Tier = { max: number; label: string; bar: string };
const TIERS: Tier[] = [
  { max: 1, label: "Top 1", bar: "bg-yellow" },
  { max: 3, label: "Top 3", bar: "bg-blue" },
  { max: 5, label: "Top 5", bar: "bg-green" },
  { max: 10, label: "Top 10", bar: "bg-red" },
];
const tierOf = (rank: number) => TIERS.find((t) => rank <= t.max) ?? null;

export function RankList({
  rows,
  highlightName,
  size = "md",
  empty = "No scores yet.",
}: {
  rows: LeaderboardEntry[];
  /** The viewer's own name, outlined so they can find themselves. */
  highlightName?: string;
  size?: "md" | "lg";
  empty?: string;
}) {
  if (!rows.length) return <p className="text-graphite">{empty}</p>;
  const big = size === "lg";

  return (
    <ol className="space-y-1.5">
      {rows.map((r, i) => {
        const tier = tierOf(r.rank);
        const showLabel = tier !== null && (i === 0 || tierOf(rows[i - 1]!.rank) !== tier);
        const winner = r.rank === 1;
        const me = highlightName !== undefined && r.displayName === highlightName;
        return (
          <li key={`${r.displayName}-${i}`}>
            {showLabel && !winner && (
              <p className={`px-1 pb-1 text-xs text-graphite ${i > 0 ? "pt-3" : ""}`}>{tier!.label}</p>
            )}
            <div
              className={`relative flex items-center gap-3 overflow-hidden rounded-2xl ${big ? "px-5 py-4" : "px-4 py-3"} ${
                winner ? "bg-yellow text-black" : "bg-panel"
              } ${me ? "ring-2 ring-white" : ""}`}
            >
              {!winner && tier && <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${tier.bar}`} />}
              <span className={`w-8 shrink-0 text-right font-semibold tabular-nums ${winner ? "" : "text-graphite"} ${big ? "text-xl" : ""}`}>
                {r.rank}
              </span>
              <span className={`min-w-0 flex-1 truncate ${winner ? "font-semibold" : ""} ${big ? (winner ? "text-2xl" : "text-xl") : winner ? "text-lg" : ""}`}>
                {r.displayName}
                {winner && <span className="ml-2 text-sm font-medium opacity-70">Winner</span>}
              </span>
              <span className={`shrink-0 font-medium tabular-nums ${big ? "text-xl" : ""}`}>{r.score.toLocaleString("en-IN")}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
