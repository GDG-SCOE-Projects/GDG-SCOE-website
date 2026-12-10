"use server";

import { JoinRoomInputSchema, NAME_NOT_ALLOWED, RoomAnswerInputSchema } from "@/lib/schemas";
import type { JoinRoomResult, RoomAnswerResult } from "@/lib/types";
import { submitRoomAnswer } from "@/server/rooms/answer";
import { joinRoom } from "@/server/rooms/join";
import { getPlayerSession, setPlayerSession } from "@/server/rooms/session";

/** Join a room with a code + name. The browser keeps a private rejoin key so a refresh resumes. */
export async function joinRoomAction(input: unknown): Promise<JoinRoomResult> {
  const parsed = JoinRoomInputSchema.safeParse(input);
  if (!parsed.success) {
    const issues = parsed.error.issues;
    if (issues.some((i) => i.path[0] === "code")) return { ok: false, error: "ROOM_NOT_FOUND" };
    if (issues.some((i) => i.message === NAME_NOT_ALLOWED)) return { ok: false, error: "NAME_NOT_ALLOWED" };
    return { ok: false, error: "INVALID_NAME" };
  }
  const { code, name } = parsed.data;
  const result = await joinRoom({ code, name, existing: await getPlayerSession(code) });
  if (!result.ok) return result;
  await setPlayerSession(code, result.playerId, result.rejoinKey);
  return { ok: true, playerId: result.playerId, displayName: result.displayName };
}

export async function answerAction(input: unknown): Promise<RoomAnswerResult> {
  const parsed = RoomAnswerInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID_OPTION" };
  const session = await getPlayerSession(parsed.data.code);
  if (!session) return { ok: false, error: "NOT_A_PLAYER" };
  return submitRoomAnswer({ ...parsed.data, ...session });
}
