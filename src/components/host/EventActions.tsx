"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createRoomAction, deleteEventAction, duplicateEventAction } from "@/app/host/actions";
import type { EventSummary } from "@/lib/types";

/** One event row in the dashboard: go live, edit, duplicate, delete. */
export function EventRow({ event }: { event: EventSummary }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const goLive = () =>
    start(async () => {
      const r = await createRoomAction(event.id);
      if (r.ok) router.push(`/host/room/${r.code}`);
      else setMessage(r.error === "NO_QUESTIONS" ? "Add at least one question first." : "Couldn’t open a room.");
    });
  const duplicate = () =>
    start(async () => {
      const r = await duplicateEventAction(event.id);
      if (r.ok) router.push(`/host/events/${r.id}`);
    });
  const remove = () => {
    if (!confirmDelete) return setConfirmDelete(true);
    start(async () => {
      const r = await deleteEventAction(event.id);
      setConfirmDelete(false);
      if (!r.ok) setMessage(r.error === "HAS_ROOMS" ? "This event has been run, so its results are kept." : "Couldn’t delete.");
      else router.refresh();
    });
  };

  const btn = "rounded-full border border-rule px-4 py-2 text-sm transition-colors hover:border-graphite disabled:opacity-50";
  return (
    <li className="flex flex-col gap-4 rounded-3xl border border-rule p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="min-w-0">
        <p className="truncate text-lg font-medium">{event.title}</p>
        <p className="mt-1 text-sm text-graphite">
          {event.questionCount} {event.questionCount === 1 ? "question" : "questions"}
          {event.locked ? " — already run, questions locked" : ""}
        </p>
        {message && <p className="mt-2 text-sm text-red">{message}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={goLive} disabled={pending} className="rounded-full bg-white px-5 py-2 text-sm font-medium text-black disabled:opacity-50">
          Go live
        </button>
        {event.locked ? (
          <button type="button" onClick={duplicate} disabled={pending} className={btn}>
            Duplicate to edit
          </button>
        ) : (
          <Link href={`/host/events/${event.id}`} className={btn}>
            Edit questions
          </Link>
        )}
        {!event.locked && (
          <button type="button" onClick={duplicate} disabled={pending} className={btn}>
            Duplicate
          </button>
        )}
        <button type="button" onClick={remove} disabled={pending} className={`${btn} ${confirmDelete ? "border-red text-red" : ""}`}>
          {confirmDelete ? "Click again to delete" : "Delete"}
        </button>
      </div>
    </li>
  );
}
