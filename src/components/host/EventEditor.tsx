"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { createRoomAction, saveEventAction } from "@/app/host/actions";
import { optionStyle } from "@/components/live/options";
import { ROOM_RULES } from "@/lib/rules";
import type { EventInput, EventQuestion } from "@/lib/schemas";
import { blankQuestion } from "./blankEvent";

const TIMERS = [10, 15, 20, 30, 45, 60, 90];

/** Write an event's questions. Saves the whole event at once; the server validates everything again. */
export function EventEditor({ id, initial, locked }: { id?: string; initial: EventInput; locked: boolean }) {
  const router = useRouter();
  const [ev, setEv] = useState<EventInput>(initial);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();

  const update = (fn: (e: EventInput) => EventInput) => {
    setEv(fn);
    setDirty(true);
    setStatus(null);
  };
  const setQ = (qi: number, fn: (q: EventQuestion) => EventQuestion) =>
    update((e) => ({ ...e, questions: e.questions.map((q, i) => (i === qi ? fn(q) : q)) }));
  const move = (qi: number, d: number) =>
    update((e) => {
      const qs = [...e.questions];
      const j = qi + d;
      if (j < 0 || j >= qs.length) return e;
      [qs[qi], qs[j]] = [qs[j]!, qs[qi]!];
      return { ...e, questions: qs };
    });

  const save = useCallback(
    (thenGoLive = false) =>
      start(async () => {
        const result = await saveEventAction(ev, id);
        if (!result.ok) {
          setStatus({ kind: "error", text: result.message ?? (result.error === "LOCKED" ? "This event has already been run — duplicate it to edit." : "Couldn’t save.") });
          return;
        }
        setDirty(false);
        if (thenGoLive) {
          const room = await createRoomAction(result.id);
          if (room.ok) return router.push(`/host/room/${room.code}`);
          setStatus({ kind: "error", text: "Saved, but couldn’t open a room." });
        } else setStatus({ kind: "ok", text: "Saved." });
        if (!id) router.replace(`/host/events/${result.id}`);
      }),
    [ev, id, router],
  );

  // Ctrl/⌘+S saves; warn before leaving with unsaved changes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!locked) save();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [save, dirty, locked]);

  const field = "w-full rounded-2xl border border-rule bg-black px-4 py-3 outline-none transition-colors placeholder:text-ash focus:border-white disabled:opacity-60";
  const small = "rounded-full border border-rule px-3.5 py-1.5 text-sm transition-colors hover:border-graphite disabled:opacity-40";

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/host" className="text-sm text-graphite hover:text-white">
        All events
      </Link>
      {locked && (
        <p className="mt-6 rounded-2xl border border-yellow/40 bg-yellow/10 p-4 text-sm">
          This event has already been run, so its questions are locked to keep the results fair. Duplicate it from the
          dashboard to make an edited copy.
        </p>
      )}

      <fieldset disabled={locked} className="mt-6 space-y-4">
        <input
          value={ev.title}
          onChange={(e) => update((x) => ({ ...x, title: e.target.value }))}
          placeholder="Event title, e.g. Prompt Engineering Battle"
          aria-label="Event title"
          className="w-full bg-transparent text-(length:--text-display-s) leading-tight font-semibold tracking-tight outline-none placeholder:text-ash"
        />
        <input
          value={ev.description}
          onChange={(e) => update((x) => ({ ...x, description: e.target.value }))}
          placeholder="Short description (optional)"
          aria-label="Description"
          className={field}
        />

        <ol className="space-y-4 pt-4">
          {ev.questions.map((q, qi) => (
            <li key={qi} className="rounded-3xl border border-rule p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-medium">Question {qi + 1}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-2 text-sm text-graphite">
                    Timer
                    <select
                      value={q.timeLimitSeconds}
                      onChange={(e) => setQ(qi, (x) => ({ ...x, timeLimitSeconds: Number(e.target.value) }))}
                      className="rounded-full border border-rule bg-black px-3 py-1.5 text-white"
                    >
                      {TIMERS.map((t) => (
                        <option key={t} value={t}>
                          {t}s
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-2 text-sm text-graphite">
                    Points
                    <select
                      value={q.points}
                      onChange={(e) => setQ(qi, (x) => ({ ...x, points: Number(e.target.value) }))}
                      className="rounded-full border border-rule bg-black px-3 py-1.5 text-white"
                    >
                      {[1, 2, 3].map((p) => (
                        <option key={p} value={p}>
                          {p}×
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="button" onClick={() => move(qi, -1)} disabled={qi === 0} className={small} aria-label={`Move question ${qi + 1} up`}>
                    ↑
                  </button>
                  <button type="button" onClick={() => move(qi, 1)} disabled={qi === ev.questions.length - 1} className={small} aria-label={`Move question ${qi + 1} down`}>
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => update((e) => ({ ...e, questions: e.questions.filter((_, i) => i !== qi) }))}
                    disabled={ev.questions.length === 1}
                    className={`${small} hover:border-red hover:text-red`}
                  >
                    Remove
                  </button>
                </div>
              </div>

              <textarea
                value={q.prompt}
                onChange={(e) => setQ(qi, (x) => ({ ...x, prompt: e.target.value }))}
                placeholder="Type the question"
                rows={2}
                aria-label={`Question ${qi + 1} text`}
                className={`${field} mt-4 resize-y text-lg`}
              />

              <p className="mt-4 mb-2 text-sm text-graphite">Options — select the correct one</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((opt, oi) => {
                  const s = optionStyle(oi);
                  const correct = q.correctIndex === oi;
                  return (
                    <div key={oi} className={`flex items-center gap-2 rounded-2xl border p-2 ${correct ? "border-green bg-green/10" : "border-rule"}`}>
                      <button
                        type="button"
                        onClick={() => setQ(qi, (x) => ({ ...x, correctIndex: oi }))}
                        aria-pressed={correct}
                        aria-label={`Mark option ${s.letter} as correct`}
                        className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold ${s.bg} ${s.text} ${correct ? "ring-2 ring-white" : "opacity-70"}`}
                      >
                        {correct ? "✓" : s.letter}
                      </button>
                      <input
                        value={opt}
                        onChange={(e) => setQ(qi, (x) => ({ ...x, options: x.options.map((o, i) => (i === oi ? e.target.value : o)) }))}
                        placeholder={`Option ${s.letter}`}
                        aria-label={`Question ${qi + 1} option ${s.letter}`}
                        className="min-w-0 flex-1 bg-transparent px-1 py-1.5 outline-none placeholder:text-ash"
                      />
                      {q.options.length > ROOM_RULES.minOptions && (
                        <button
                          type="button"
                          onClick={() =>
                            setQ(qi, (x) => ({
                              ...x,
                              options: x.options.filter((_, i) => i !== oi),
                              correctIndex: x.correctIndex === oi ? 0 : x.correctIndex > oi ? x.correctIndex - 1 : x.correctIndex,
                            }))
                          }
                          aria-label={`Remove option ${s.letter}`}
                          className="px-2 text-graphite hover:text-red"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              {q.options.length < ROOM_RULES.maxOptions && (
                <button type="button" onClick={() => setQ(qi, (x) => ({ ...x, options: [...x.options, ""] }))} className={`${small} mt-3`}>
                  Add option
                </button>
              )}
            </li>
          ))}
        </ol>

        {ev.questions.length < ROOM_RULES.maxQuestions && (
          <button
            type="button"
            onClick={() => update((e) => ({ ...e, questions: [...e.questions, blankQuestion()] }))}
            className="w-full rounded-3xl border border-dashed border-rule py-5 text-graphite transition-colors hover:border-graphite hover:text-white"
          >
            Add a question
          </button>
        )}
      </fieldset>

      {!locked && (
        <div className="sticky bottom-0 z-10 -mx-(--gutter) mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-rule bg-black/85 px-(--gutter) py-4 backdrop-blur">
          <p aria-live="polite" className={`text-sm ${status?.kind === "error" ? "text-red" : "text-graphite"}`}>
            {status?.text ?? (dirty ? "Unsaved changes — Ctrl+S to save" : `${ev.questions.length} ${ev.questions.length === 1 ? "question" : "questions"}`)}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => save()} disabled={pending} className="rounded-full border border-rule px-5 py-3 font-medium transition-colors hover:border-graphite disabled:opacity-50">
              {pending ? "Saving…" : "Save"}
            </button>
            <button type="button" onClick={() => save(true)} disabled={pending} className="rounded-full bg-white px-5 py-3 font-medium text-black disabled:opacity-50">
              Save and go live
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

