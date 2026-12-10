import "server-only";
import { eq } from "drizzle-orm";
import type { JoinRoomResult } from "@/lib/types";
import { db } from "@/server/db/client";
import { isUniqueViolation } from "@/server/db/errors";
import { roomPlayers } from "@/server/db/schema";
import { generateRejoinKey, hashRejoinKey, rejoinKeyMatches } from "./crypto";
import { derive, loadRoomByCode } from "./load";

export type JoinOutcome =
  | (Extract<JoinRoomResult, { ok: true }> & { rejoinKey: string })
  | Extract<JoinRoomResult, { ok: false }>;

/**
 * Join a room with a display name, or resume with an existing rejoin key (same browser).
 * There is no player cap. Name uniqueness is enforced by the database, so simultaneous
 * joins with the same name can't both succeed. The name has already passed the profanity filter.
 */
export async function joinRoom(params: {
  code: string;
  name: string;
  existing?: { playerId: string; rejoinKey: string } | null;
  now?: Date;
}): Promise<JoinOutcome> {
  const now = params.now ?? new Date();
  try {
    return await db.transaction(async (tx) => {
      const loaded = await loadRoomByCode(params.code, tx);
      if (!loaded) return { ok: false, error: "ROOM_NOT_FOUND" } as const;
      if (derive(loaded, now).phase === "ended") return { ok: false, error: "ROOM_ENDED" } as const;

      if (params.existing) {
        const [player] = await tx.select().from(roomPlayers).where(eq(roomPlayers.id, params.existing.playerId)).limit(1);
        if (player && player.roomId === loaded.room.id && rejoinKeyMatches(params.existing.rejoinKey, player.rejoinKeyHash)) {
          return { ok: true, playerId: player.id, displayName: player.displayName, rejoinKey: params.existing.rejoinKey } as const;
        }
      }

      const rejoinKey = generateRejoinKey();
      const [player] = await tx
        .insert(roomPlayers)
        .values({ roomId: loaded.room.id, displayName: params.name, rejoinKeyHash: hashRejoinKey(rejoinKey), joinedAt: now })
        .returning();
      return { ok: true, playerId: player!.id, displayName: player!.displayName, rejoinKey } as const;
    });
  } catch (error) {
    if (isUniqueViolation(error, "room_players_name_uq")) return { ok: false, error: "NAME_TAKEN" };
    throw error;
  }
}
