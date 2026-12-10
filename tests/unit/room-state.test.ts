import { describe, expect, it } from "vitest";
import { ROOM_RULES } from "@/lib/rules";
import { anchorOf, answerWindow, deriveRoomState, openQuestion, type RoomTiming } from "@/server/rooms/state";

const durations = [20_000, 10_000, 15_000];
const T0 = new Date("2026-12-20T10:00:00Z").getTime();
const at = (ms: number) => new Date(T0 + ms);
const { leadInMs: lead, answerGraceMs: grace } = ROOM_RULES;
const revealMs = 6_000;
const running = (o: Partial<RoomTiming> = {}): RoomTiming => ({
  status: "running",
  autoRun: false,
  autoRevealMs: revealMs,
  ...openQuestion(0, durations, at(0)),
  ...o,
});
const phase = (room: RoomTiming, ms: number) => deriveRoomState(room, durations, at(ms)).phase;

describe("room phases (manual)", () => {
  it("go lobby → countdown → question → reveal-and-wait, with grace only after a natural close", () => {
    const room = running();
    const close = lead + 20_000;
    expect(phase({ ...room, status: "lobby" }, 0)).toBe("lobby");
    expect(phase({ ...room, status: "ended" }, 0)).toBe("ended");
    expect([phase(room, lead - 1), phase(room, lead), phase(room, close - 1), phase(room, close + 60_000)]).toEqual([
      "countdown",
      "question",
      "question",
      "reveal",
    ]);
    expect(deriveRoomState(room, durations, at(close + 60_000)).nextChangeAt).toBeNull(); // waits for host
    expect(phase(running({ revealedAt: at(lead + 5_000) }), lead + 5_000)).toBe("reveal"); // early reveal

    const window = (ms: number, early: boolean) => answerWindow(deriveRoomState(room, durations, at(ms)), early, at(ms));
    expect([window(1, false), window(close + grace, false), window(close + grace, true), window(close + grace + 1, false)]).toEqual([
      "not_open",
      "open",
      "late",
      "late",
    ]);
  });
});

describe("room phases (auto-run)", () => {
  it("advance through every question and end with no stored writes; anchoring reproduces the state", () => {
    const room = running({ autoRun: true });
    const q1Close = lead + 20_000;
    const q2Open = q1Close + revealMs + lead;
    const q3Close = q2Open + 10_000 + revealMs + lead + 15_000;

    const q2 = deriveRoomState(room, durations, at(q2Open + 1));
    expect([phase(room, q1Close + 1), phase(room, q1Close + revealMs + 1), q2.phase, q2.index, q2.closesAt?.getTime()]).toEqual([
      "reveal",
      "countdown",
      "question",
      1,
      T0 + q2Open + 10_000,
    ]);
    expect(phase(room, q3Close + revealMs - 1)).toBe("reveal");
    const end = deriveRoomState(room, durations, at(q3Close + revealMs));
    expect([end.phase, end.autoEnded]).toEqual(["ended", true]);

    // Pinning a derived state (used when switching to manual) re-derives identically.
    const now = at(q2Open + 2_000);
    const d = deriveRoomState(room, durations, now);
    const again = deriveRoomState({ ...room, ...anchorOf(d)!, autoRun: false }, durations, now);
    expect([again.phase, again.index, again.closesAt?.getTime()]).toEqual([d.phase, d.index, d.closesAt?.getTime()]);
  });
});
