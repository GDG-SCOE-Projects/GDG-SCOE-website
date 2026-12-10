import "server-only";
import { ROOM_RULES } from "@/lib/rules";
import type { RoomPhase } from "@/lib/types";

/**
 * Room phase derivation — pure, no DB, no clock.
 *
 * The DB stores only the anchor: the current question index and its open/close/early-reveal times,
 * plus whether auto-run is on. Everything else follows from the clock:
 *   countdown (lead-in) → question (timer) → reveal → [auto-run: next countdown … → ended]
 * In manual mode the room stays in reveal until the host sends "next".
 * Because auto-run is a pure function of time, no background process is needed on Vercel.
 */

export type RoomTiming = {
  status: "lobby" | "running" | "ended";
  currentIndex: number;
  opensAt: Date | null;
  closesAt: Date | null;
  /** Set only when the host revealed early; otherwise the reveal happens at closesAt. */
  revealedAt: Date | null;
  autoRun: boolean;
  autoRevealMs: number;
};

export type DerivedRoom = {
  phase: RoomPhase;
  index: number;
  opensAt: Date | null;
  closesAt: Date | null;
  /** When answering stopped / will stop. */
  revealAt: Date | null;
  /** When the phase changes by itself, if it will. */
  nextChangeAt: Date | null;
  /** True when auto-run has run past the last question but the row still says running. */
  autoEnded: boolean;
};

const at = (ms: number) => new Date(ms);

export function deriveRoomState(room: RoomTiming, questionDurationsMs: readonly number[], now: Date): DerivedRoom {
  const base = { opensAt: null, closesAt: null, revealAt: null, nextChangeAt: null, autoEnded: false };
  if (room.status === "lobby") return { ...base, phase: "lobby", index: -1 };
  if (room.status === "ended") return { ...base, phase: "ended", index: room.currentIndex };
  if (!room.opensAt || !room.closesAt) throw new Error("Running room without question timing");

  const t = now.getTime();
  let index = room.currentIndex;
  let opens = room.opensAt.getTime();
  let closes = room.closesAt.getTime();
  let reveal = (room.revealedAt ?? room.closesAt).getTime();

  // Bounded: at most one iteration per remaining question.
  for (let guard = 0; guard <= questionDurationsMs.length; guard++) {
    const timing = { index, opensAt: at(opens), closesAt: at(closes), revealAt: at(reveal), autoEnded: false };
    if (t < opens) return { ...timing, phase: "countdown", nextChangeAt: at(opens) };
    if (t < reveal) return { ...timing, phase: "question", nextChangeAt: at(reveal) };
    if (!room.autoRun) return { ...timing, phase: "reveal", nextChangeAt: null };

    const revealEnds = reveal + room.autoRevealMs;
    if (t < revealEnds) return { ...timing, phase: "reveal", nextChangeAt: at(revealEnds) };

    const isLast = index >= questionDurationsMs.length - 1;
    if (isLast) return { ...base, phase: "ended", index, autoEnded: true };

    index += 1;
    opens = revealEnds + ROOM_RULES.leadInMs;
    closes = opens + (questionDurationsMs[index] ?? 0);
    reveal = closes;
  }
  throw new Error("Room state derivation did not converge");
}

/** Timing for opening question `index` now (after the lead-in). */
export function openQuestion(index: number, questionDurationsMs: readonly number[], now: Date) {
  const opensAt = at(now.getTime() + ROOM_RULES.leadInMs);
  const duration = questionDurationsMs[index];
  if (duration === undefined) throw new RangeError(`No question at index ${index}`);
  return { currentIndex: index, opensAt, closesAt: at(opensAt.getTime() + duration), revealedAt: null };
}

/** Columns that pin a derived state back into the row (used before changing mode). */
export function anchorOf(d: DerivedRoom) {
  if (!d.opensAt || !d.closesAt || !d.revealAt) return null;
  return {
    currentIndex: d.index,
    opensAt: d.opensAt,
    closesAt: d.closesAt,
    revealedAt: d.revealAt.getTime() === d.closesAt.getTime() ? null : d.revealAt,
  };
}

/**
 * Whether an answer to the derived current question is accepted at `now`:
 * during the question, or within the grace window after a natural (not early) close.
 */
export function answerWindow(d: DerivedRoom, earlyReveal: boolean, now: Date): "open" | "not_open" | "late" {
  if (d.phase === "question") return "open";
  if (d.phase === "countdown" || d.phase === "lobby") return "not_open";
  if (d.phase === "reveal" && d.closesAt && !earlyReveal && now.getTime() <= d.closesAt.getTime() + ROOM_RULES.answerGraceMs) {
    return "open";
  }
  return "late";
}
