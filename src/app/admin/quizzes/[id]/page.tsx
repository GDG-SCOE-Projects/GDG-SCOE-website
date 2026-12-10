import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { emptyEvent } from "@/components/host/blankEvent";
import { EventEditor } from "@/components/host/EventEditor";
import { getEvent } from "@/server/rooms/events";
import { getStaff } from "@/server/rooms/session";

export const dynamic = "force-dynamic";

/** Quiz editor. Admin only: outreach accounts are sent back to the dashboard. */
export default async function QuizEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await getStaff();
  if (staff?.role !== "admin") redirect("/admin");
  const { id } = await params;

  if (id === "new") {
    return (
      <main className="px-gutter pt-[calc(var(--header-h)+2rem)]">
        <EventEditor initial={emptyEvent()} locked={false} />
      </main>
    );
  }
  if (!z.uuid().safeParse(id).success) notFound();
  const event = await getEvent(id);
  if (!event) notFound();
  return (
    <main className="px-gutter pt-[calc(var(--header-h)+2rem)]">
      <EventEditor id={id} initial={event.input} locked={event.locked} />
    </main>
  );
}
