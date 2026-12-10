import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { HostConsole } from "@/components/host/HostConsole";
import { RoomCodeSchema } from "@/lib/schemas";
import { getHostRoomView } from "@/server/rooms/host";
import { getHostId } from "@/server/rooms/session";

export const metadata: Metadata = { title: "Room console — GDG On Campus SCOE" };
export const dynamic = "force-dynamic";

export default async function RoomConsolePage({ params }: { params: Promise<{ code: string }> }) {
  const hostId = await getHostId();
  if (!hostId) redirect("/host");
  const parsed = RoomCodeSchema.safeParse((await params).code);
  if (!parsed.success) notFound();
  const view = await getHostRoomView(parsed.data, hostId);
  if (!view) notFound();
  return <HostConsole code={parsed.data} initial={view} />;
}
