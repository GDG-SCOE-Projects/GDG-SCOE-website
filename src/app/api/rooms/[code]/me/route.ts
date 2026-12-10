import { RoomCodeSchema } from "@/lib/schemas";
import { getRoomPlayerView } from "@/server/rooms/queries";
import { getPlayerSession } from "@/server/rooms/session";

export const dynamic = "force-dynamic";

/** The calling player's own score, rank and answer. Personal, so never cached. */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const noStore = { "Cache-Control": "private, no-store" };
  const parsed = RoomCodeSchema.safeParse((await ctx.params).code);
  if (!parsed.success) return Response.json({ error: "ROOM_NOT_FOUND" }, { status: 404, headers: noStore });

  const session = await getPlayerSession(parsed.data);
  if (!session) return Response.json({ error: "NOT_A_PLAYER" }, { status: 401, headers: noStore });

  const view = await getRoomPlayerView(parsed.data, session.playerId, session.rejoinKey);
  if (!view) return Response.json({ error: "NOT_A_PLAYER" }, { status: 401, headers: noStore });
  return Response.json(view, { headers: noStore });
}
