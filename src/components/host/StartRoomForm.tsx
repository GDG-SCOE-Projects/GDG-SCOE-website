"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createRoomAction } from "@/app/admin/actions";

type QuizChoice = { id: string; title: string; questionCount: number };

/** Pick a quiz, name the class, get a room code. */
export function StartRoomForm({ quizzes }: { quizzes: QuizChoice[] }) {
  const router = useRouter();
  const [quizId, setQuizId] = useState(quizzes[0]?.id ?? "");
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (quizzes.length === 0) {
    return <p className="text-graphite">No quizzes with questions yet. The admin adds them.</p>;
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await createRoomAction({ quizId, label });
      if (r.ok) return router.push(`/admin/room/${r.code}`);
      setError(r.message ?? (r.error === "NO_QUESTIONS" ? "That quiz has no questions yet." : "Couldn’t create the room."));
    });
  };

  const field = "w-full rounded-2xl border border-rule bg-black px-4 py-3.5 outline-none transition-colors placeholder:text-ash focus:border-white";
  return (
    <form onSubmit={submit} className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
      <label>
        <span className="mb-2 block text-sm text-graphite">Quiz</span>
        <select value={quizId} onChange={(e) => setQuizId(e.target.value)} className={`${field} appearance-none`}>
          {quizzes.map((q) => (
            <option key={q.id} value={q.id}>
              {q.title} ({q.questionCount} questions)
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="mb-2 block text-sm text-graphite">Class or group</span>
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. SE Comp A" maxLength={40} required className={field} />
      </label>
      <button type="submit" disabled={pending} className="rounded-full bg-white px-7 py-3.5 font-medium text-black disabled:opacity-50">
        {pending ? "Creating…" : "Create room"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red md:col-span-3">
          {error}
        </p>
      )}
    </form>
  );
}
