"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteEventAction, duplicateEventAction } from "@/app/admin/actions";
import type { EventSummary } from "@/lib/types";

/** One quiz row in the admin dashboard: edit, duplicate, delete. Rooms are opened from "Start a room". */
export function EventRow({ event }: { event: EventSummary }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const duplicate = () =>
    start(async () => {
      const r = await duplicateEventAction(event.id);
      if (r.ok) router.push(`/admin/quizzes/${r.id}`);
    });
  const remove = () => {
    if (!confirmDelete) return setConfirmDelete(true);
    start(async () => {
      const r = await deleteEventAction(event.id);
      setConfirmDelete(false);
      if (!r.ok) setMessage(r.error === "HAS_ROOMS" ? "This quiz has been played, so it’s kept with its results." : "Couldn’t delete.");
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
        {event.locked ? (
          <button type="button" onClick={duplicate} disabled={pending} className={btn}>
            Duplicate to edit
          </button>
        ) : (
          <Link href={`/admin/quizzes/${event.id}`} className={btn}>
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
