"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  CreateRoomInputSchema,
  EventInputSchema,
  HostCommandInputSchema,
  HostLoginInputSchema,
  OutreachAccountInputSchema,
  StaffPasswordSchema,
} from "@/lib/schemas";
import type { AccountResult, CreateRoomResult, HostAuthResult, HostCommandResult, SaveEventResult } from "@/lib/types";
import { RoomError, createRoom } from "@/server/rooms/create";
import { deleteEvent, duplicateEvent, saveEvent } from "@/server/rooms/events";
import { runHostCommand } from "@/server/rooms/host";
import { clearHostSession, getStaff, setHostSession } from "@/server/rooms/session";
import {
  authenticateStaff,
  createOutreachAccount,
  isLockedOut,
  recordLoginFailure,
  resetOutreachPassword,
  setOutreachAccess,
} from "@/server/rooms/staff";

/**
 * Every staff action re-checks the session and role on the server. The pages hide what a role
 * can't do, but these checks are what actually enforce it.
 */

const firstIssue = (e: z.ZodError) => e.issues[0]?.message;
const isUuid = (v: unknown): v is string => z.uuid().safeParse(v).success;

/** Vercel sets x-forwarded-for to the real client address. */
async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

export async function staffLoginAction(input: unknown): Promise<HostAuthResult> {
  try {
    return await staffLogin(input);
  } catch (error) {
    console.error("Staff sign-in failed:", error);
    return {
      ok: false,
      error: "INVALID",
      message:
        process.env.NODE_ENV === "production"
          ? "Sign-in isn’t available right now. Try again in a minute."
          : "The database isn’t set up. Stop the dev server, run npm run db:local, then start it again.",
    };
  }
}

async function staffLogin(input: unknown): Promise<HostAuthResult> {
  const ip = await clientIp();
  if (await isLockedOut(ip)) {
    return { ok: false, error: "LOCKED_OUT", message: "Too many wrong attempts. Try again in 15 minutes." };
  }
  const parsed = HostLoginInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID", message: "Enter your username and password." };
  const staff = await authenticateStaff(parsed.data.username, parsed.data.password);
  if (!staff) {
    await recordLoginFailure(ip);
    return { ok: false, error: "INVALID", message: "That username and password don’t match." };
  }
  await setHostSession(staff.id);
  return { ok: true };
}

export async function logoutAction(): Promise<void> {
  await clearHostSession();
  redirect("/admin");
}

// ─── Quizzes (admin) ─────────────────────────────────────────────────────────

export async function saveEventAction(input: unknown, id?: string): Promise<SaveEventResult> {
  const staff = await getStaff();
  if (!staff) return { ok: false, error: "UNAUTHORIZED" };
  const parsed = EventInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID", message: firstIssue(parsed.error) };
  if (id !== undefined && !isUuid(id)) return { ok: false, error: "NOT_FOUND" };
  const result = await saveEvent(staff, parsed.data, id);
  if (result.ok) revalidatePath("/admin");
  return result;
}

export async function duplicateEventAction(id: unknown): Promise<SaveEventResult> {
  const staff = await getStaff();
  if (!staff) return { ok: false, error: "UNAUTHORIZED" };
  if (!isUuid(id)) return { ok: false, error: "NOT_FOUND" };
  const result = await duplicateEvent(staff, id);
  if (result.ok) revalidatePath("/admin");
  return result;
}

export async function deleteEventAction(id: unknown): Promise<{ ok: boolean; error?: string }> {
  const staff = await getStaff();
  if (!staff) return { ok: false, error: "UNAUTHORIZED" };
  if (!isUuid(id)) return { ok: false, error: "NOT_FOUND" };
  const result = await deleteEvent(staff, id);
  if (result.ok) revalidatePath("/admin");
  return result;
}

// ─── Rooms (admin + outreach) ────────────────────────────────────────────────

/** Open a room (lobby) for a quiz and a class. The code goes to the class. */
export async function createRoomAction(input: unknown): Promise<CreateRoomResult> {
  const staff = await getStaff();
  if (!staff) return { ok: false, error: "UNAUTHORIZED" };
  const parsed = CreateRoomInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID", message: firstIssue(parsed.error) };
  try {
    const room = await createRoom({ quizId: parsed.data.quizId, label: parsed.data.label, hostId: staff.id });
    revalidatePath("/admin");
    return { ok: true, code: room.code };
  } catch (error) {
    if (error instanceof RoomError) return { ok: false, error: error.code };
    throw error;
  }
}

/** start · next · reveal · auto · manual · end — validated against the room's current phase. */
export async function hostCommandAction(input: unknown): Promise<HostCommandResult> {
  const staff = await getStaff();
  if (!staff) return { ok: false, error: "UNAUTHORIZED" };
  const parsed = HostCommandInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID_COMMAND" };
  return runHostCommand(parsed.data, staff);
}

// ─── Outreach accounts (admin) ───────────────────────────────────────────────

async function requireAdmin() {
  const staff = await getStaff();
  return staff?.role === "admin" ? staff : null;
}

export async function createOutreachAction(input: unknown): Promise<AccountResult> {
  if (!(await requireAdmin())) return { ok: false, error: "UNAUTHORIZED" };
  const parsed = OutreachAccountInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID", message: firstIssue(parsed.error) };
  const result = await createOutreachAccount(parsed.data);
  if (result.ok) revalidatePath("/admin");
  return result;
}

export async function resetPasswordAction(id: unknown, password: unknown): Promise<AccountResult> {
  if (!(await requireAdmin())) return { ok: false, error: "UNAUTHORIZED" };
  const parsed = StaffPasswordSchema.safeParse(password);
  if (!parsed.success) return { ok: false, error: "INVALID", message: firstIssue(parsed.error) };
  if (!isUuid(id) || !(await resetOutreachPassword(id, parsed.data))) return { ok: false, error: "NOT_FOUND" };
  return { ok: true };
}

export async function setAccessAction(id: unknown, active: unknown): Promise<AccountResult> {
  if (!(await requireAdmin())) return { ok: false, error: "UNAUTHORIZED" };
  if (!isUuid(id) || typeof active !== "boolean" || !(await setOutreachAccess(id, active))) return { ok: false, error: "NOT_FOUND" };
  revalidatePath("/admin");
  return { ok: true };
}
