import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ROOM_RULES } from "@/lib/rules";
import { closeDb, db } from "@/server/db/client";
import { hosts } from "@/server/db/schema";
import { submitRoomAnswer } from "@/server/rooms/answer";
import { createRoom } from "@/server/rooms/create";
import { hashPassword } from "@/server/rooms/crypto";
import { authenticateHost, getHostRoomView, listHostRooms, listLiveQuizzes, runHostCommand } from "@/server/rooms/host";
import { joinRoom } from "@/server/rooms/join";
import { getRoomPlayerView, getRoomPublicState } from "@/server/rooms/queries";
import { loadQuizFile } from "@/server/quiz/load";
import { liveQuiz } from "../support/fixtures";
import { resetDb } from "../support/test-db";

vi.mock("@/server/db/client", async () => (await import("../support/test-db")).createTestDb());

const T0 = new Date("2026-12-20T10:00:00Z");
const at = (ms: number) => new Date(T0.getTime() + ms);
const { leadInMs: lead, autoRevealMs: revealMs } = ROOM_RULES;
let hostId: string;
let code: string;

const join = async (name: string, now = T0) => {
  const r = await joinRoom({ code, name, now });
  if (!r.ok) throw new Error(r.error);
  return { playerId: r.playerId, rejoinKey: r.rejoinKey };
};
const command = (cmd: Parameters<typeof runHostCommand>[0]["command"], now: Date) => runHostCommand({ code, command: cmd }, hostId, now);
const state = async (now: Date) => (await getRoomPublicState(code, now))!;

beforeEach(async () => {
  await resetDb(db as never);
  await loadQuizFile(liveQuiz());
  const [host] = await db.insert(hosts).values({ username: "aryan", displayName: "Aryan", passwordHash: hashPassword("password-123") }).returning();
  hostId = host!.id;
  code = (await createRoom({ quizSlug: "ai-or-real-live", hostId })).code;
});
afterAll(async () => closeDb());

describe("hosts", () => {
  it("log in, see their quizzes and rooms, and can only control their own room with a current version", async () => {
    expect([await authenticateHost("aryan", "password-123"), await authenticateHost("aryan", "wrong"), await authenticateHost("nobody", "x")]).toEqual([
      hostId,
      null,
      null,
    ]);
    expect(await listLiveQuizzes()).toEqual([{ slug: "ai-or-real-live", title: "AI or Real?", questionCount: 3 }]);
    expect((await listHostRooms(hostId)).map((r) => [r.code, r.status])).toEqual([[code, "lobby"]]);

    const [other] = await db.insert(hosts).values({ username: "other", displayName: "O", passwordHash: hashPassword("x".repeat(12)) }).returning();
    expect(await runHostCommand({ code, command: "start" }, other!.id, T0)).toEqual({ ok: false, error: "UNAUTHORIZED" });
    expect(await getHostRoomView(code, other!.id, T0)).toBeNull();
    expect(await runHostCommand({ code, command: "start", expectedVersion: 7 }, hostId, T0)).toEqual({ ok: false, error: "CONFLICT" });
  });
});

describe("joining", () => {
  it("has no player cap, resumes with the rejoin key, and keeps names unique per room", async () => {
    for (let i = 0; i < 250; i++) await join(`Player ${i}`);
    expect((await state(T0)).playerCount).toBe(250);

    const p = await join("Asha");
    const again = await joinRoom({ code, name: "anything", existing: p, now: T0 });
    expect(again.ok && again.playerId).toBe(p.playerId);
    expect(await joinRoom({ code, name: "asha", now: T0 })).toEqual({ ok: false, error: "NAME_TAKEN" });
    expect(await joinRoom({ code: "ZZZZZZ", name: "x", now: T0 })).toEqual({ ok: false, error: "ROOM_NOT_FOUND" });
  });
});

describe("a host-paced game", () => {
  it("runs countdown → question → reveal → next → end, scoring by time left and hiding answers until reveal", async () => {
    const [fast, slow, wrong] = [await join("Fast"), await join("Slow"), await join("Wrong")];
    expect((await command("start", T0)).ok).toBe(true);
    expect([(await state(at(1))).phase, (await state(at(1))).question]).toEqual(["countdown", null]);

    const q = (await state(at(lead))).question!;
    const answer = (p: typeof fast, optionIdx: number, ms: number, questionId = q.id) =>
      submitRoomAnswer({ code, ...p, questionId, optionId: q.options[optionIdx]!.id, now: at(lead + ms) });
    expect(await submitRoomAnswer({ code, ...fast, questionId: q.id, optionId: q.options[0]!.id, now: at(1) })).toEqual({ ok: false, error: "NOT_OPEN" });
    expect(await answer(fast, 0, 2_000)).toEqual({ ok: true, locked: true, resumed: false });
    expect(await answer(fast, 1, 3_000)).toEqual({ ok: true, locked: true, resumed: true }); // can't change an answer
    await answer(slow, 0, 18_000);
    await answer(wrong, 2, 1_000);

    // Mid-question: nothing reveals correctness, and the player's own score hasn't moved.
    expect(JSON.stringify(await state(at(lead + 19_000)))).not.toMatch(/correct/i);
    const mid = (await getRoomPlayerView(code, fast.playerId, fast.rejoinKey, at(lead + 19_000)))!;
    expect([mid.score, mid.current?.isCorrect]).toEqual([0, null]);

    // Reveal: 20 s question, Fast had 18 s left → 950, Slow 2 s → 550.
    const reveal = await state(at(lead + 25_000));
    expect([reveal.phase, reveal.reveal?.correctOptionId, reveal.reveal?.answeredCount]).toEqual(["reveal", q.options[0]!.id, 3]);
    expect(reveal.leaderboard?.map((r) => [r.displayName, r.score])).toEqual([["Fast", 950], ["Slow", 550], ["Wrong", 0]]);
    const mine = (await getRoomPlayerView(code, fast.playerId, fast.rejoinKey, at(lead + 25_000)))!;
    expect([mine.score, mine.rank, mine.current?.isCorrect]).toEqual([950, 1, true]);
    expect(await answer(await join("Late", at(lead + 25_000)), 0, 25_000)).toEqual({ ok: false, error: "LATE" });

    // Next question; an early reveal stops answering immediately; stale question ids are refused.
    expect((await command("next", at(60_000))).ok).toBe(true);
    const q2 = (await state(at(60_000 + lead + 1))).question!;
    expect(await submitRoomAnswer({ code, ...fast, questionId: q.id, optionId: q.options[0]!.id, now: at(60_000 + lead + 1) })).toEqual({
      ok: false,
      error: "WRONG_QUESTION",
    });
    expect((await command("reveal", at(60_000 + lead + 2_000))).ok).toBe(true);
    expect(await submitRoomAnswer({ code, ...slow, questionId: q2.id, optionId: q2.options[1]!.id, now: at(60_000 + lead + 2_100) })).toEqual({
      ok: false,
      error: "LATE",
    });
    expect(await command("reveal", at(60_000 + lead + 3_000))).toEqual({ ok: false, error: "INVALID_COMMAND" });

    expect((await command("end", at(90_000))).ok).toBe(true);
    expect((await state(at(91_000))).phase).toBe("ended");
    expect(await joinRoom({ code, name: "After", now: at(91_000) })).toEqual({ ok: false, error: "ROOM_ENDED" });
  });
});

describe("auto-run", () => {
  it("advances and ends by itself, can be frozen with manual, and equal totals share a rank", async () => {
    const [a, b] = [await join("A"), await join("B")];
    const res = await command("auto", T0);
    expect(res.ok && res.view.autoRun).toBe(true);

    const q1 = (await state(at(lead))).question!;
    for (const p of [a, b]) await submitRoomAnswer({ code, ...p, questionId: q1.id, optionId: q1.options[0]!.id, now: at(lead + 5_000) });
    expect((await state(at(lead + 20_000 + 1))).leaderboard!.map((r) => r.rank)).toEqual([1, 1]);

    const q2Open = lead + 20_000 + revealMs + lead;
    const s = await state(at(q2Open + 1));
    expect([s.phase, s.index]).toEqual(["question", 1]);

    const total = 3 * (lead + revealMs) + 20_000 + 10_000 + 15_000;
    expect([(await state(at(total - 1))).phase, (await state(at(total))).phase]).toEqual(["reveal", "ended"]);

    // Switching to manual pins the room where auto-run had got to; it then waits for the host.
    const manual = await command("manual", at(q2Open + 2_000));
    expect(manual.ok && [manual.view.autoRun, manual.view.state.index, manual.view.state.phase]).toEqual([false, 1, "question"]);
    const stuck = await state(at(total + 60_000));
    expect([stuck.phase, stuck.index]).toEqual(["reveal", 1]);
  });
});
