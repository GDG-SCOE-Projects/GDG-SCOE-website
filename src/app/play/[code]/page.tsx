import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PlayerRoom } from "@/components/live/PlayerRoom";
import { RoomCodeSchema } from "@/lib/schemas";

export const metadata: Metadata = { title: "Live room — GDG On Campus SCOE" };

export default async function PlayPage({ params }: { params: Promise<{ code: string }> }) {
  const parsed = RoomCodeSchema.safeParse((await params).code);
  if (!parsed.success) notFound();
  return <PlayerRoom code={parsed.data} />;
}
