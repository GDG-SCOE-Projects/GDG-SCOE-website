"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { answerAction } from "@/app/play/actions";
import { site } from "@/content/site";
import type { RoomPlayerView, RoomPublicState } from "@/lib/types";
import { JoinRoomForm } from "./JoinRoomForm";
import { optionStyle } from "./options";
import { RankList } from "./RankList";
import { Timer } from "./Timer";
import { usePoll, useRemaining, useServerOffset } from "./useRoomClock";

type Me = RoomPlayerView;

/**
 * The player's phone. Polls the room's shared state about once a second (cached at the edge),
 * and fetches its own score only when something about it can have changed.
 */
export function PlayerRoom({ code }: { code: string }) {
  const { offset, update } = useServerOffset();
  const [me, setMe] = useState<Me | null>(null);
  const [joined, setJoined] = useState<boolean | null>(null); // null = checking
  const [picked, setPicked] = useState<Record<string, string>>({}); // questionId → optionId
  const [answerError, setAnswerError] = useState<string | null>(null);

  const fetchMe = useCallback(async () => {
    const sentAt = Date.now();
    const res = await fetch(`/api/rooms/${code}/me`, { cache: "no-store" });
    if (res.status === 401) return setJoined(false);
    if (!res.ok) return;
    const view = (await res.json()) as Me;
    update(view.serverNow, sentAt, Date.now());
    setMe(view);
    setJoined(true);
    if (view.current) setPicked((p) => ({ ...p, [view.current!.questionId]: view.current!.optionId }));
  }, [code, update]);

  useEffect(() => {
    // State is only set after the awaited request inside fetchMe, never synchronously here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchMe();
  }, [fetchMe]);

  const { data: state, error } = usePoll<RoomPublicState>(`/api/rooms/${code}/state`, { offset });

  // Refresh my own score when the phase or question changes (reveal shows my result).
  const phaseKey = state ? `${state.phase}:${state.index}` : "";
  const lastKey = useRef("");
  useEffect(() => {
    if (!phaseKey || phaseKey === lastKey.current || !joined) return;
    lastKey.current = phaseKey;
    // As above: fetchMe sets state only after its network request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (state?.phase === "reveal" || state?.phase === "ended" || state?.phase === "question") void fetchMe();
  }, [phaseKey, joined, state?.phase, fetchMe]);

  if (error === 404) {
    return (
      <Shell>
        <h1 className="type-display text-(length:--text-display-s)">No room with code {code}.</h1>
        <p className="mt-4 text-graphite">Check the code on the host’s screen and try again.</p>
        <a href={site.quizUrl} className="mt-8 inline-block rounded-full bg-white px-6 py-3.5 font-medium text-black">
          Enter a different code
        </a>
      </Shell>
    );
  }

  if (!state || joined === null) {
    return (
      <Shell>
        <p className="text-graphite">Connecting to room {code}…</p>
      </Shell>
    );
  }

  // Not a player yet: join (or, if the room has finished, just see the results).
  if (!joined) {
    if (state.phase === "ended") return <Final state={state} me={null} />;
    return (
      <Shell>
        <RoomBadge code={code} title={state.title} />
        <h1 className="mt-6 type-display text-(length:--text-display-s)">Pick your name</h1>
        <p className="mt-3 mb-8 text-graphite">It’s how you’ll appear on the leaderboard.</p>
        <JoinRoomForm fixedCode={code} onJoined={() => void fetchMe()} />
      </Shell>
    );
  }

  const submit = async (questionId: string, optionId: string) => {
    if (picked[questionId]) return;
    setPicked((p) => ({ ...p, [questionId]: optionId }));
    setAnswerError(null);
    const result = await answerAction({ code, questionId, optionId });
    if (!result.ok) {
      setAnswerError(result.error === "LATE" ? "Time was up before your answer arrived." : "That answer didn’t go through.");
      if (result.error !== "LATE") setPicked((p) => ({ ...p, [questionId]: "" }));
    }
  };

  switch (state.phase) {
    case "lobby":
      return (
        <Shell>
          <RoomBadge code={code} title={state.title} />
          <h1 className="mt-6 type-display text-(length:--text-display-s)">You’re in, {me?.displayName}.</h1>
          <p className="mt-4 text-lg text-graphite">Waiting for the host to start.</p>
          <p className="mt-10 text-sm text-graphite">
            {state.playerCount} {state.playerCount === 1 ? "player" : "players"} in the room · {state.questionCount} questions
          </p>
          <Pulse />
        </Shell>
      );
    case "countdown":
      return <Countdown state={state} offset={offset} />;
    case "question": {
      const q = state.question!;
      const mine = picked[q.id];
      return (
        <Shell wide>
          <div className="flex items-center justify-between text-sm text-graphite">
            <span>
              Question {state.index + 1} of {state.questionCount}
            </span>
            <span>{q.points > 1 ? `${q.points}× points` : ""}</span>
          </div>
          <div className="mt-4">
            <Timer closesAt={state.closesAt} totalSeconds={q.timeLimitSeconds} offset={offset} />
          </div>
          <h1 className="mt-8 text-2xl leading-snug font-medium tracking-tight sm:text-3xl">{q.prompt}</h1>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {q.options.map((o, i) => {
              const s = optionStyle(i);
              const chosen = mine === o.id;
              const dimmed = !!mine && !chosen;
              return (
                <button
                  key={o.id}
                  type="button"
                  disabled={!!mine}
                  onClick={() => void submit(q.id, o.id)}
                  className={`flex min-h-20 items-center gap-4 rounded-2xl px-5 py-4 text-left text-lg font-medium transition-[transform,opacity] active:scale-[0.98] ${s.bg} ${s.text} ${
                    dimmed ? "opacity-25" : ""
                  } ${chosen ? "ring-4 ring-white ring-offset-4 ring-offset-black" : ""}`}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-black/15 text-base font-semibold">{s.letter}</span>
                  <span className="min-w-0">{o.label}</span>
                </button>
              );
            })}
          </div>
          <p aria-live="polite" className="mt-6 min-h-6 text-center text-graphite">
            {answerError ?? (mine ? "Answer locked in. Results after the timer." : "")}
          </p>
        </Shell>
      );
    }
    case "reveal": {
      const q = state.question!;
      const r = state.reveal!;
      const mine = me?.current?.questionId === q.id ? me.current : null;
      return (
        <Shell wide>
          <p className="text-sm text-graphite">
            Question {state.index + 1} of {state.questionCount}
          </p>
          <div
            className={`mt-4 rounded-3xl p-6 ${!mine ? "border border-rule" : mine.isCorrect ? "bg-green text-white" : "bg-red text-white"}`}
          >
            <p className="text-2xl font-semibold">{!mine ? "No answer this time" : mine.isCorrect ? "Correct!" : "Not quite"}</p>
            <p className="mt-1 opacity-85">
              {mine?.isCorrect ? `+${mine.points?.toLocaleString("en-IN")} points` : `The answer was ${optionStyle(q.options.findIndex((o) => o.id === r.correctOptionId)).letter}.`}
            </p>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-4">
            <Stat label="Your score" value={(me?.score ?? 0).toLocaleString("en-IN")} />
            <Stat label="Your rank" value={me?.rank ? `#${me.rank}` : "—"} />
          </div>
          <h2 className="mt-10 mb-3 text-sm text-graphite">Leaderboard</h2>
          <RankList rows={state.leaderboard ?? []} highlightName={me?.displayName} />
        </Shell>
      );
    }
    case "ended":
      return <Final state={state} me={me} />;
  }
}

function Final({ state, me }: { state: RoomPublicState; me: Me | null }) {
  return (
    <Shell wide>
      <p className="text-sm text-graphite">{state.title}</p>
      <h1 className="mt-2 type-display text-(length:--text-display-s)">Final standings</h1>
      {me && (
        <div className="mt-6 grid grid-cols-2 gap-4">
          <Stat label="Your score" value={me.score.toLocaleString("en-IN")} />
          <Stat label="Your rank" value={me.rank ? `#${me.rank} of ${state.playerCount}` : "—"} />
        </div>
      )}
      <div className="mt-8">
        <RankList rows={state.leaderboard ?? []} highlightName={me?.displayName} empty="No one answered in this room." />
      </div>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/#join" className="rounded-full bg-white px-6 py-3.5 font-medium text-black">
          Join the community
        </Link>
        <a href={site.quizUrl} className="rounded-full border border-rule px-6 py-3.5 font-medium">
          Join another room
        </a>
      </div>
    </Shell>
  );
}

function Countdown({ state, offset }: { state: RoomPublicState; offset: React.RefObject<number> }) {
  const ms = useRemaining(state.opensAt, offset);
  return (
    <Shell>
      <p className="text-graphite">
        Question {state.index + 1} of {state.questionCount}
      </p>
      <p className="mt-6 text-[8rem] leading-none font-semibold tabular-nums">{ms === null ? "" : Math.max(1, Math.ceil(ms / 1000))}</p>
      <p className="mt-6 text-lg text-graphite">Get ready…</p>
    </Shell>
  );
}

function Shell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <main className={`px-gutter mx-auto min-h-svh pt-[calc(var(--header-h)+1.5rem)] pb-16 ${wide ? "max-w-3xl" : "max-w-xl"}`}>{children}</main>
  );
}

function RoomBadge({ code, title }: { code: string; title: string }) {
  return (
    <p className="inline-flex items-center gap-2 rounded-full border border-rule px-4 py-2 text-sm">
      <span className="font-semibold tracking-[0.2em]">{code}</span>
      <span className="text-graphite">{title}</span>
    </p>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-rule p-4">
      <p className="text-sm text-graphite">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function Pulse() {
  return (
    <div aria-hidden className="mt-12 flex gap-2">
      {["bg-blue", "bg-red", "bg-yellow", "bg-green"].map((c, i) => (
        <span key={c} className={`size-3 rounded-full ${c} animate-bounce`} style={{ animationDelay: `${i * 120}ms` }} />
      ))}
    </div>
  );
}
