"use client";

import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useState, useTransition } from "react";
import { hostCommandAction } from "@/app/admin/actions";
import { optionStyle } from "@/components/live/options";
import { RankList } from "@/components/live/RankList";
import { Timer } from "@/components/live/Timer";
import { usePoll, useRemaining, useServerOffset } from "@/components/live/useRoomClock";
import { useSound } from "@/components/sound/SoundProvider";
import type { HostCommand, HostRoomView } from "@/lib/types";

/**
 * The host's console — built to be shown on a projector. Big code and QR in the lobby,
 * the question and timer while live, answer distribution and leaderboard at each reveal.
 */
export function HostConsole({ code, initial }: { code: string; initial: HostRoomView }) {
  const { offset, update } = useServerOffset();
  const { play } = useSound();
  const { data } = usePoll<HostRoomView>(`/api/rooms/${code}/host`, {
    offset,
    onData: (v, sent, received) => update(v.serverNow, sent, received),
  });
  const [override, setOverride] = useState<HostRoomView | null>(null);
  // Show whichever is newer: the result of our last command, or the latest poll. Timers move the
  // phase on without a version change, so compare server time, not version.
  const newer = (x: HostRoomView, y: HostRoomView) => new Date(x.serverNow).getTime() >= new Date(y.serverNow).getTime();
  const view = override && (!data || newer(override, data)) ? override : (data ?? initial);
  const { state } = view;
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const send = (command: HostCommand) =>
    start(async () => {
      setMessage(null);
      const r = await hostCommandAction({ code, command, expectedVersion: view.version });
      if (r.ok) {
        setOverride(r.view);
        play(command === "end" ? "back" : "select", command === "reveal" ? "green" : "blue");
      } else setMessage(r.error === "CONFLICT" ? "The room changed in another window — try again." : r.error === "INVALID_COMMAND" ? "That isn’t possible right now." : "Command failed.");
      setConfirmEnd(false);
    });

  const btn = "rounded-full px-6 py-3.5 font-medium transition-[transform,opacity] active:scale-[0.97] disabled:opacity-40";
  const primary = `${btn} bg-white text-black`;
  const secondary = `${btn} border border-rule hover:border-graphite`;

  return (
    <main className="px-gutter min-h-svh pt-[calc(var(--header-h)+1rem)] pb-10">
      {/* Top bar: room, mode, controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-4">
        <div className="min-w-0">
          <Link href="/admin" className="text-sm text-graphite hover:text-white">
            Dashboard
          </Link>
          <p className="truncate text-lg font-medium">
            {state.title} <span className="ml-2 tracking-[0.2em] text-graphite">{code}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {state.phase !== "ended" && (
            <button type="button" onClick={() => send(view.autoRun ? "manual" : "auto")} disabled={pending} className={secondary} aria-pressed={view.autoRun}>
              {view.autoRun ? "Auto-run on" : "Auto-run off"}
            </button>
          )}
          {state.phase === "lobby" && (
            <button type="button" onClick={() => send("start")} disabled={pending || state.playerCount === 0} className={primary}>
              Start quiz
            </button>
          )}
          {state.phase === "question" && (
            <button type="button" onClick={() => send("reveal")} disabled={pending} className={primary}>
              Reveal answer
            </button>
          )}
          {state.phase === "reveal" && !view.autoRun && (
            <button type="button" onClick={() => send("next")} disabled={pending} className={primary}>
              {state.index + 1 >= state.questionCount ? "Show final results" : "Next question"}
            </button>
          )}
          {state.phase !== "ended" && state.phase !== "lobby" && (
            <button
              type="button"
              onClick={() => (confirmEnd ? send("end") : setConfirmEnd(true))}
              disabled={pending}
              className={`${secondary} ${confirmEnd ? "border-red text-red" : ""}`}
            >
              {confirmEnd ? "Click again to end" : "End"}
            </button>
          )}
        </div>
      </div>
      {message && (
        <p role="alert" className="mt-3 text-sm text-red">
          {message}
        </p>
      )}

      {state.phase === "lobby" && <Lobby code={code} view={view} />}
      {state.phase === "countdown" && <ConsoleCountdown opensAt={state.opensAt} index={state.index} total={state.questionCount} offset={offset} />}

      {(state.phase === "question" || state.phase === "reveal") && state.question && (
        <section className="mt-8 grid gap-8 xl:grid-cols-[1.6fr_1fr]">
          <div>
            <div className="flex items-center justify-between text-graphite">
              <span>
                Question {state.index + 1} of {state.questionCount}
              </span>
              <span>
                {state.phase === "question" ? `${view.answered} of ${state.playerCount} answered` : `${state.reveal?.answeredCount ?? 0} answered`}
              </span>
            </div>
            {state.phase === "question" && (
              <div className="mt-4">
                <Timer closesAt={state.closesAt} totalSeconds={state.question.timeLimitSeconds} offset={offset} size="lg" />
              </div>
            )}
            <h1 className="mt-6 text-3xl leading-tight font-semibold tracking-tight md:text-5xl">{state.question.prompt}</h1>
            <div className="mt-8 grid gap-3 md:grid-cols-2">
              {state.question.options.map((o, i) => {
                const s = optionStyle(i);
                const tally = state.reveal?.tally.find((t) => t.optionId === o.id)?.count ?? 0;
                const total = Math.max(1, state.reveal?.answeredCount ?? 0);
                const correct = state.reveal?.correctOptionId === o.id;
                const revealed = state.phase === "reveal";
                return (
                  <div
                    key={o.id}
                    className={`relative overflow-hidden rounded-2xl p-5 text-xl font-medium transition-opacity ${s.bg} ${s.text} ${revealed && !correct ? "opacity-30" : ""} ${
                      correct ? "ring-4 ring-white" : ""
                    }`}
                  >
                    <div className="relative flex items-center gap-4">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-black/15 font-semibold">{correct ? "✓" : s.letter}</span>
                      <span className="min-w-0 flex-1">{o.label}</span>
                      {revealed && <span className="shrink-0 tabular-nums">{tally}</span>}
                    </div>
                    {revealed && (
                      <span aria-hidden className="absolute inset-x-0 bottom-0 h-1.5 origin-left bg-black/35" style={{ transform: `scaleX(${tally / total})` }} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          {state.phase === "reveal" && (
            <div>
              <h2 className="mb-3 text-graphite">Leaderboard</h2>
              <RankList rows={state.leaderboard ?? []} />
            </div>
          )}
        </section>
      )}

      {state.phase === "ended" && (
        <section className="mx-auto mt-10 max-w-3xl">
          <h1 className="type-display text-(length:--text-display-m)">Final results</h1>
          <p className="mt-3 text-graphite">
            {state.playerCount} players, {state.questionCount} questions.
          </p>
          <div className="mt-8">
            <RankList rows={state.leaderboard ?? []} size="lg" empty="No one answered in this room." />
          </div>
        </section>
      )}
    </main>
  );
}

function Lobby({ code, view }: { code: string; view: HostRoomView }) {
  const [qr, setQr] = useState<string | null>(null);
  const [joinUrl, setJoinUrl] = useState("");
  useEffect(() => {
    const url = `${window.location.origin}/play/${code}`;
    QRCode.toString(url, { type: "svg", margin: 0, color: { dark: "#000000", light: "#ffffff" } }).then((svg) => {
      setQr(svg);
      setJoinUrl(url);
    });
  }, [code]);

  return (
    <section className="mt-10 grid gap-10 lg:grid-cols-[1fr_auto] lg:items-center">
      <div>
        <p className="text-xl text-graphite">Join at {joinUrl ? new URL(joinUrl).host : "…"}/quiz with the code</p>
        <p className="mt-2 text-[clamp(4rem,14vw,11rem)] leading-none font-semibold tracking-[0.12em]">{code}</p>
        <p className="mt-8 text-xl">
          {view.state.playerCount} {view.state.playerCount === 1 ? "player" : "players"} joined
        </p>
        <ul className="mt-4 flex max-h-[30vh] flex-wrap gap-2 overflow-y-auto">
          {view.players.map((name) => (
            <li key={name} className="rounded-full bg-panel px-4 py-2" style={{ animation: "panel-in 400ms var(--ease-out-expo) both" }}>
              {name}
            </li>
          ))}
        </ul>
        {view.state.playerCount === 0 && <p className="mt-2 text-graphite">Waiting for players. Start unlocks when someone joins.</p>}
      </div>
      <div className="justify-self-center rounded-3xl bg-white p-5">
        {qr ? (
          <span role="img" aria-label={`QR code that opens the room ${code}`} className="block size-56 md:size-72 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: qr }} />
        ) : (
          <span className="block size-56 md:size-72" />
        )}
      </div>
      <style>{`@keyframes panel-in { from { opacity: 0; transform: translateY(6px) scale(0.96); } }`}</style>
    </section>
  );
}

function ConsoleCountdown({ opensAt, index, total, offset }: { opensAt: string | null; index: number; total: number; offset: React.RefObject<number> }) {
  const ms = useRemaining(opensAt, offset);
  return (
    <section className="mt-16 text-center">
      <p className="text-xl text-graphite">
        Question {index + 1} of {total}
      </p>
      <p className="mt-6 text-[12rem] leading-none font-semibold tabular-nums">{ms === null ? "" : Math.max(1, Math.ceil(ms / 1000))}</p>
    </section>
  );
}
