import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, db } from "@/server/db/client";
import { submitRoomAnswer } from "@/server/rooms/answer";
import { createRoom } from "@/server/rooms/create";
import { deleteEvent, duplicateEvent, getEvent, listEvents, saveEvent } from "@/server/rooms/events";
import { getHostRoomView, listHostRooms, runHostCommand } from "@/server/rooms/host";
import { joinRoom } from "@/server/rooms/join";
import { getRoomPublicState } from "@/server/rooms/queries";
import {
  LOCKOUT,
  authenticateStaff,
  createOutreachAccount,
  ensureAdmin,
  isLockedOut,
  listOutreachAccounts,
  recordLoginFailure,
  resetOutreachPassword,
  setOutreachAccess,
  type Staff,
} from "@/server/rooms/staff";
import type { EventInput } from "@/lib/schemas";
import { resetDb } from "../support/test-db";

vi.mock("@/server/db/client", async () => (await import("../support/test-db")).createTestDb());

const event = (title = "AI Basics"): EventInput => ({
  title,
  description: "Live round",
  questions: [
    { prompt: "Best prompt?", options: ["A", "B", "C", "D"], correctIndex: 2, timeLimitSeconds: 20, points: 1 },
    { prompt: "Second?", options: ["Yes", "No"], correctIndex: 0, timeLimitSeconds: 10, points: 2 },
  ],
});
const T0 = new Date("2026-12-20T10:00:00Z");

beforeEach(async () => resetDb(db as never));
afterAll(async () => closeDb());

describe("staff", () => {
  it("admin comes from the environment, creates outreach accounts, and only the admin edits quizzes", async () => {
    // Admin bootstrap is idempotent and follows a password change.
    expect(await ensureAdmin("admin", "admin-password-1")).toBe("created");
    expect(await ensureAdmin("admin", "admin-password-1")).toBe("unchanged");
    expect(await ensureAdmin("admin", "admin-password-2")).toBe("updated");
    expect(await authenticateStaff("admin", "admin-password-1")).toBeNull();
    const admin = (await authenticateStaff("admin", "admin-password-2")) as Staff;
    expect(admin.role).toBe("admin");

    // Outreach accounts: created by the admin only (actions check the role), unique usernames.
    expect(await createOutreachAccount({ username: "riya", displayName: "Riya", password: "riya-password" })).toEqual({ ok: true });
    expect(await createOutreachAccount({ username: "riya", displayName: "R", password: "riya-password" })).toEqual({ ok: false, error: "USERNAME_TAKEN" });
    await createOutreachAccount({ username: "omkar", displayName: "Omkar", password: "om-password-1" });
    const riya = (await authenticateStaff("Riya", "riya-password")) as Staff;
    const om = (await authenticateStaff("omkar", "om-password-1")) as Staff;
    expect([riya.role, om.role]).toEqual(["outreach", "outreach"]);

    // Quizzes: outreach can see them but not change them.
    expect(await saveEvent(riya, event())).toEqual({ ok: false, error: "UNAUTHORIZED" });
    const created = await saveEvent(admin, event());
    if (!created.ok) throw new Error(created.error);
    const edited = { ...event("AI Basics — final"), questions: [...event().questions, { prompt: "Third?", options: ["X", "Y", "Z"], correctIndex: 1, timeLimitSeconds: 15, points: 1 }] };
    expect(await saveEvent(riya, edited, created.id)).toEqual({ ok: false, error: "UNAUTHORIZED" });
    expect(await saveEvent(admin, edited, created.id)).toEqual({ ok: true, id: created.id });
    expect((await getEvent(created.id))?.input).toEqual(edited);
    expect(await deleteEvent(riya, created.id)).toEqual({ ok: false, error: "UNAUTHORIZED" });
    expect((await listEvents()).map((e) => e.title)).toEqual(["AI Basics — final"]);

    // Each class gets its own room. Outreach sees and runs only their own; the admin sees and runs all.
    const roomA = await createRoom({ quizId: created.id, hostId: riya.id, label: "SE Comp A" });
    const roomB = await createRoom({ quizId: created.id, hostId: om.id, label: "TE IT B" });
    expect((await listHostRooms(riya)).map((r) => r.label)).toEqual(["SE Comp A"]);
    expect((await listHostRooms(admin)).map((r) => r.label).sort()).toEqual(["SE Comp A", "TE IT B"]);
    expect(await runHostCommand({ code: roomB.code, command: "start" }, riya, T0)).toEqual({ ok: false, error: "UNAUTHORIZED" });
    expect(await getHostRoomView(roomB.code, admin, T0)).not.toBeNull();

    // One answer locks the quiz; the room list shows the winner; duplicating gives an editable copy.
    const p = await joinRoom({ code: roomA.code, name: "Asha", now: T0 });
    if (!p.ok) throw new Error();
    expect((await runHostCommand({ code: roomA.code, command: "start" }, riya, T0)).ok).toBe(true);
    const now = new Date(T0.getTime() + 4000);
    const q = (await getRoomPublicState(roomA.code, now))!.question!;
    expect((await submitRoomAnswer({ code: roomA.code, playerId: p.playerId, rejoinKey: p.rejoinKey, questionId: q.id, optionId: q.options[2]!.id, now })).ok).toBe(true);
    expect((await listHostRooms(riya))[0]!.winner?.name).toBe("Asha");
    expect(await saveEvent(admin, event(), created.id)).toEqual({ ok: false, error: "LOCKED" });
    const copy = await duplicateEvent(admin, created.id);
    expect(copy.ok && (await getEvent(copy.id))?.locked).toBe(false);
    expect(await deleteEvent(admin, created.id)).toEqual({ ok: false, error: "HAS_ROOMS" });

    // Removing access ends sign-in at once and keeps the account's rooms; password reset works.
    expect(await setOutreachAccess(om.id, false)).toBe(true);
    expect(await authenticateStaff("omkar", "om-password-1")).toBeNull();
    expect(await setOutreachAccess(admin.id, false)).toBe(false); // the admin can't be switched off from the UI
    expect(await resetOutreachPassword(riya.id, "new-password-1")).toBe(true);
    expect(await authenticateStaff("riya", "new-password-1")).not.toBeNull();
    expect((await listOutreachAccounts()).map((a) => [a.username, a.active, a.roomCount]).sort()).toEqual([
      ["omkar", false, 1],
      ["riya", true, 1],
    ]);
  });

  it("locks sign-in from an address after too many failures, for the window only", async () => {
    for (let i = 0; i < LOCKOUT.maxFailures - 1; i++) await recordLoginFailure("1.2.3.4", T0);
    expect(await isLockedOut("1.2.3.4", T0)).toBe(false);
    await recordLoginFailure("1.2.3.4", T0);
    expect(await isLockedOut("1.2.3.4", T0)).toBe(true);
    expect(await isLockedOut("5.6.7.8", T0)).toBe(false);
    expect(await isLockedOut("1.2.3.4", new Date(T0.getTime() + LOCKOUT.windowMs + 1))).toBe(false);
  });
});
