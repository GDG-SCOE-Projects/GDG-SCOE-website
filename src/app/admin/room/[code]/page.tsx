import { notFound, redirect } from "next/navigation";
import { HostConsole } from "@/components/host/HostConsole";
import { RoomCodeSchema } from "@/lib/schemas";
import { getHostRoomView } from "@/server/rooms/host";
import { getStaff } from "@/server/rooms/session";

export const dynamic = "force-dynamic";

/** Room console: the room's own host, or the admin. */
export default async function RoomConsolePage({ params }: { params: Promise<{ code: string }> }) {
  const staff = await getStaff();
  if (!staff) redirect("/admin");
  const parsed = RoomCodeSchema.safeParse((await params).code);
  if (!parsed.success) notFound();
  const view = await getHostRoomView(parsed.data, staff);
  if (!view) notFound();
  return <HostConsole code={parsed.data} initial={view} />;
}
