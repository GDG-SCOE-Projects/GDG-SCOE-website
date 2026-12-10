import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, db } from "@/server/db/client";
import { submitRoomAnswer } from "@/server/rooms/answer";
import { createRoom } from "@/server/rooms/create";
import { deleteEvent, duplicateEvent, getEvent, listHostEvents, saveEvent } from "@/server/rooms/events";
import { runHostCommand, signupHost } from "@/server/rooms/host";
import { joinRoom } from "@/server/rooms/join";
import { getRoomPublicState } from "@/server/rooms/queries";
import type { EventInput } from "@/lib/schemas";
import { resetDb } from "../support/test-db";

vi.mock("@/server/db/client", async () => (await import("../support/test-db")).createTestDb());

const event = (title = "Prompt Engineering Battle"): EventInput => ({
  title,
  description: "Live round",
  questions: [
    { prompt: "Best prompt?", options: ["A", "B", "C", "D"], correctIndex: 2, timeLimitSeconds: 20, points: 1 },
    { prompt: "Second?", options: ["Yes", "No"], correctIndex: 0, timeLimitSeconds: 10, points: 2 },
  ],
});

beforeEach(async () => resetDb(db as never));
afterAll(async () => closeDb());

describe("hosts and events", () => {
  it("sign up with the host code, write and edit an event, run it, then it locks", async () => {
    expect(await signupHost({ username: "aryan", displayName: "Aryan", password: "password-123", code: "x" }, undefined)).toEqual({
      ok: false,
      error: "SIGNUP_DISABLED",
    });
    expect(await signupHost({ username: "aryan", displayName: "Aryan", password: "password-123", code: "wrong!" }, "gdg-2026")).toEqual({
      ok: false,
      error: "BAD_CODE",
    });
    const host = await signupHost({ username: "aryan", displayName: "Aryan", password: "password-123", code: "gdg-2026" }, "gdg-2026");
    if (!host.ok) throw new Error(host.error);
    expect(await signupHost({ username: "aryan", displayName: "A", password: "password-123", code: "gdg-2026" }, "gdg-2026")).toEqual({
      ok: false,
      error: "USERNAME_TAKEN",
    });
    const other = await signupHost({ username: "other", displayName: "O", password: "password-123", code: "gdg-2026" }, "gdg-2026");
    if (!other.ok) throw new Error();

    // Create, then edit: the editor round-trips exactly what was saved.
    const created = await saveEvent(host.hostId, event());
    if (!created.ok) throw new Error(created.error);
    const edited = { ...event("Prompt Battle — final"), questions: [...event().questions, { prompt: "Third?", options: ["X", "Y", "Z"], correctIndex: 1, timeLimitSeconds: 15, points: 1 }] };
    expect(await saveEvent(host.hostId, edited, created.id)).toEqual({ ok: true, id: created.id });
    expect((await getEvent(created.id, host.hostId))?.input).toEqual(edited);
    expect(await getEvent(created.id, other.hostId)).toBeNull(); // private to its host
    expect(await saveEvent(other.hostId, event(), created.id)).toEqual({ ok: false, error: "NOT_FOUND" });

    // Go live and receive one answer → the event locks; duplicating gives an editable copy.
    const room = await createRoom({ quizId: created.id, hostId: host.hostId });
    await expect(createRoom({ quizId: created.id, hostId: other.hostId })).rejects.toThrow();
    const T0 = new Date("2026-12-20T10:00:00Z");
    const p = await joinRoom({ code: room.code, name: "Asha", now: T0 });
    if (!p.ok) throw new Error();
    await runHostCommand({ code: room.code, command: "start" }, host.hostId, T0);
    const now = new Date(T0.getTime() + 4000);
    const q = (await getRoomPublicState(room.code, now))!.question!;
    expect((await submitRoomAnswer({ code: room.code, playerId: p.playerId, rejoinKey: p.rejoinKey, questionId: q.id, optionId: q.options[2]!.id, now })).ok).toBe(true);

    expect(await saveEvent(host.hostId, event(), created.id)).toEqual({ ok: false, error: "LOCKED" });
    expect((await listHostEvents(host.hostId)).map((e) => [e.title, e.locked, e.questionCount])).toEqual([["Prompt Battle — final", true, 3]]);
    const copy = await duplicateEvent(host.hostId, created.id);
    expect(copy.ok && (await getEvent(copy.id, host.hostId))?.locked).toBe(false);
    expect(await deleteEvent(host.hostId, created.id)).toEqual({ ok: false, error: "HAS_ROOMS" });
    expect(copy.ok && (await deleteEvent(host.hostId, copy.id))).toEqual({ ok: true });
  });
});
