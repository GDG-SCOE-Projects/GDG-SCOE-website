import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { emptyEvent } from "@/components/host/blankEvent";
import { EventEditor } from "@/components/host/EventEditor";
import { getEvent } from "@/server/rooms/events";
import { getHostId } from "@/server/rooms/session";

export const metadata: Metadata = { title: "Edit event — GDG On Campus SCOE" };
export const dynamic = "force-dynamic";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const hostId = await getHostId();
  if (!hostId) redirect("/host");
  const { id } = await params;

  if (id === "new") {
    return (
      <main className="px-gutter pt-[calc(var(--header-h)+2rem)]">
        <EventEditor initial={emptyEvent()} locked={false} />
      </main>
    );
  }
  if (!z.uuid().safeParse(id).success) notFound();
  const event = await getEvent(id, hostId);
  if (!event) notFound();
  return (
    <main className="px-gutter pt-[calc(var(--header-h)+2rem)]">
      <EventEditor id={id} initial={event.input} locked={event.locked} />
    </main>
  );
}
