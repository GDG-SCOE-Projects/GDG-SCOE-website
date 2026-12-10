import { ROOM_RULES } from "@/lib/rules";
import { RoomCodeSchema } from "@/lib/schemas";
import { getRoomPublicState } from "@/server/rooms/queries";

export const dynamic = "force-dynamic";

/**
 * Public room state, polled about once a second by every phone and the projector.
 * Identical for everyone in the room, so Vercel's edge caches it for a second:
 * 200 players cost roughly one database read per second per room.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const parsed = RoomCodeSchema.safeParse((await ctx.params).code);
  if (!parsed.success) return Response.json({ error: "ROOM_NOT_FOUND" }, { status: 404 });

  const state = await getRoomPublicState(parsed.data);
  if (!state) return Response.json({ error: "ROOM_NOT_FOUND" }, { status: 404 });

  const s = ROOM_RULES.stateCacheSeconds;
  return Response.json(state, {
    headers: { "Cache-Control": `public, max-age=0, s-maxage=${s}, stale-while-revalidate=${s}` },
  });
}
