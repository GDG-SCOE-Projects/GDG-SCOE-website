"use client";

import { useRemaining } from "./useRoomClock";

/** Seconds left on a question, with a bar that empties. Server time, not the device clock. */
export function Timer({
  closesAt,
  totalSeconds,
  offset,
  size = "md",
}: {
  closesAt: string | null;
  totalSeconds: number;
  offset: React.RefObject<number>;
  size?: "md" | "lg";
}) {
  const ms = useRemaining(closesAt, offset);
  if (ms === null) return null;
  const fraction = Math.min(1, ms / (totalSeconds * 1000));
  const urgent = ms < 5000;
  return (
    <div className="flex items-center gap-4" role="timer" aria-live="off">
      <span className={`font-semibold tabular-nums ${size === "lg" ? "w-20 text-5xl" : "w-12 text-2xl"} ${urgent ? "text-red" : ""}`}>
        {Math.ceil(ms / 1000)}
      </span>
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-rule">
        <span
          className={`block h-full origin-left rounded-full ${urgent ? "bg-red" : "bg-white"}`}
          style={{ transform: `scaleX(${fraction})`, transition: "transform 100ms linear" }}
        />
      </span>
    </div>
  );
}
