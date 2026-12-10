import { RoomCodeSchema } from "@/lib/schemas";
import { getHostRoomView } from "@/server/rooms/host";
import { getHostId } from "@/server/rooms/session";

export const dynamic = "force-dynamic";

/** The host console's view: public state + version + player list. Host only, never cached. */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const noStore = { "Cache-Control": "private, no-store" };
  const hostId = await getHostId();
  if (!hostId) return Response.json({ error: "UNAUTHORIZED" }, { status: 401, headers: noStore });

  const parsed = RoomCodeSchema.safeParse((await ctx.params).code);
  const view = parsed.success ? await getHostRoomView(parsed.data, hostId) : null;
  if (!view) return Response.json({ error: "ROOM_NOT_FOUND" }, { status: 404, headers: noStore });
  return Response.json(view, { headers: noStore });
}
