"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { EventInputSchema, HostCommandInputSchema, HostLoginInputSchema, HostSignupInputSchema } from "@/lib/schemas";
import type { CreateRoomResult, HostAuthResult, HostCommandResult, SaveEventResult } from "@/lib/types";
import { env } from "@/server/env";
import { RoomError, createRoom } from "@/server/rooms/create";
import { deleteEvent, duplicateEvent, saveEvent } from "@/server/rooms/events";
import { authenticateHost, runHostCommand, signupHost } from "@/server/rooms/host";
import { clearHostSession, getHostId, setHostSession } from "@/server/rooms/session";

const firstIssue = (e: z.ZodError) => e.issues[0]?.message;

export async function hostLoginAction(input: unknown): Promise<HostAuthResult> {
  const parsed = HostLoginInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID", message: "Enter your username and password." };
  const hostId = await authenticateHost(parsed.data.username, parsed.data.password);
  if (!hostId) return { ok: false, error: "INVALID", message: "That username and password don’t match." };
  await setHostSession(hostId);
  return { ok: true };
}

export async function hostSignupAction(input: unknown): Promise<HostAuthResult> {
  const parsed = HostSignupInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID", message: firstIssue(parsed.error) };
  const result = await signupHost(parsed.data, env.HOST_SIGNUP_CODE || undefined);
  if (!result.ok) return result;
  await setHostSession(result.hostId);
  return { ok: true };
}

export async function hostLogoutAction(): Promise<void> {
  await clearHostSession();
  redirect("/host");
}

/** Create (no id) or update an event. */
export async function saveEventAction(input: unknown, id?: string): Promise<SaveEventResult> {
  const hostId = await getHostId();
  if (!hostId) return { ok: false, error: "UNAUTHORIZED" };
  const parsed = EventInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID", message: firstIssue(parsed.error) };
  if (id !== undefined && !z.uuid().safeParse(id).success) return { ok: false, error: "NOT_FOUND" };
  const result = await saveEvent(hostId, parsed.data, id);
  if (result.ok) revalidatePath("/host");
  return result;
}

export async function duplicateEventAction(id: string): Promise<SaveEventResult> {
  const hostId = await getHostId();
  if (!hostId) return { ok: false, error: "UNAUTHORIZED" };
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "NOT_FOUND" };
  const result = await duplicateEvent(hostId, id);
  if (result.ok) revalidatePath("/host");
  return result;
}

export async function deleteEventAction(id: string): Promise<{ ok: boolean; error?: string }> {
  const hostId = await getHostId();
  if (!hostId) return { ok: false, error: "UNAUTHORIZED" };
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "NOT_FOUND" };
  const result = await deleteEvent(hostId, id);
  if (result.ok) revalidatePath("/host");
  return result;
}

/** Go live: open a room (lobby) for an event. The join code goes on the projector. */
export async function createRoomAction(quizId: unknown): Promise<CreateRoomResult> {
  const hostId = await getHostId();
  if (!hostId) return { ok: false, error: "UNAUTHORIZED" };
  const id = z.uuid().safeParse(quizId);
  if (!id.success) return { ok: false, error: "QUIZ_NOT_FOUND" };
  try {
    const room = await createRoom({ quizId: id.data, hostId });
    revalidatePath("/host");
    return { ok: true, code: room.code };
  } catch (error) {
    if (error instanceof RoomError) return { ok: false, error: error.code };
    throw error;
  }
}

/** start · next · reveal · auto · manual · end — validated against the room's current phase. */
export async function hostCommandAction(input: unknown): Promise<HostCommandResult> {
  const hostId = await getHostId();
  if (!hostId) return { ok: false, error: "UNAUTHORIZED" };
  const parsed = HostCommandInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID_COMMAND" };
  return runHostCommand(parsed.data, hostId);
}
