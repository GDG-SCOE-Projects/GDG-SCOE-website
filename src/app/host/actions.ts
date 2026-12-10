"use server";

import { HostCommandInputSchema, HostLoginInputSchema } from "@/lib/schemas";
import { z } from "zod";
import type { CreateRoomResult, HostCommandResult } from "@/lib/types";
import { createRoom } from "@/server/rooms/create";
import { authenticateHost, runHostCommand } from "@/server/rooms/host";
import { clearHostSession, getHostId, setHostSession } from "@/server/rooms/session";

export async function hostLoginAction(input: unknown): Promise<{ ok: boolean }> {
  const parsed = HostLoginInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const hostId = await authenticateHost(parsed.data.username, parsed.data.password);
  if (!hostId) return { ok: false };
  await setHostSession(hostId);
  return { ok: true };
}

export async function hostLogoutAction(): Promise<void> {
  await clearHostSession();
}

/** start · next · reveal · auto · manual · end — validated against the room's current phase. */
export async function hostCommandAction(input: unknown): Promise<HostCommandResult> {
  const hostId = await getHostId();
  if (!hostId) return { ok: false, error: "UNAUTHORIZED" };
  const parsed = HostCommandInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID_COMMAND" };
  return runHostCommand(parsed.data, hostId);
}

/** Coordinators open a room on the spot from the host dashboard; the join code is shown on the projector. */
export async function createRoomAction(quizSlug: unknown): Promise<CreateRoomResult> {
  const hostId = await getHostId();
  if (!hostId) return { ok: false, error: "UNAUTHORIZED" };
  const slug = z.string().min(1).max(100).safeParse(quizSlug);
  if (!slug.success) return { ok: false, error: "QUIZ_NOT_FOUND" };
  try {
    const room = await createRoom({ quizSlug: slug.data, hostId });
    return { ok: true, code: room.code };
  } catch {
    return { ok: false, error: "QUIZ_NOT_FOUND" };
  }
}
