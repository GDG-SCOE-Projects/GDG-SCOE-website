import type { Metadata } from "next";
import Link from "next/link";
import { JoinRoomForm } from "@/components/live/JoinRoomForm";

export const metadata: Metadata = { title: "Take the quiz — GDG On Campus SCOE" };

/** The quiz hub: join a live room with a code, host an event, or take the weekly quiz. */
export default function QuizHubPage() {
  return (
    <main className="px-gutter pt-[calc(var(--header-h)+2.5rem)] pb-24">
      <h1 className="type-display text-(length:--text-display-m)">Take the quiz</h1>
      <p className="mt-5 max-w-[46ch] text-lg text-graphite">
        Live rooms run at our events: the host puts a code on screen, you join from your phone, and every answer
        scores the moment it lands — faster correct answers score more.
      </p>

      <div className="mt-12 grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <section aria-labelledby="join-title" className="rounded-3xl border border-rule p-6 sm:p-9">
          <h2 id="join-title" className="flex items-center gap-2.5 text-xl font-medium tracking-tight">
            <span className="size-2.5 rounded-full bg-green" aria-hidden />
            Join a room
          </h2>
          <p className="mt-2 mb-7 max-w-[40ch] text-graphite">Got a room code from your host? Enter it with your name.</p>
          <JoinRoomForm />
        </section>

        <div className="grid gap-4">
          <section aria-labelledby="host-title" className="flex flex-col justify-between gap-8 rounded-3xl border border-rule p-6 sm:p-9">
            <div>
              <h2 id="host-title" className="flex items-center gap-2.5 text-xl font-medium tracking-tight">
                <span className="size-2.5 rounded-full bg-blue" aria-hidden />
                Host an event
              </h2>
              <p className="mt-2 max-w-[40ch] text-graphite">
                Write your questions, go live, and run the room from the projector. For GDG coordinators.
              </p>
            </div>
            <Link href="/host" className="self-start rounded-full border border-rule px-6 py-3.5 font-medium transition-colors hover:border-graphite">
              Open host dashboard
            </Link>
          </section>

          <section aria-labelledby="weekly-title" className="flex flex-col justify-between gap-8 rounded-3xl border border-rule p-6 sm:p-9">
            <div>
              <h2 id="weekly-title" className="flex items-center gap-2.5 text-xl font-medium tracking-tight">
                <span className="size-2.5 rounded-full bg-yellow" aria-hidden />
                Weekly quiz
              </h2>
              <p className="mt-2 max-w-[40ch] text-graphite">Four or five questions a week, on your own time, with a weekly leaderboard.</p>
            </div>
            <Link href="/quiz/weekly" className="self-start rounded-full border border-rule px-6 py-3.5 font-medium transition-colors hover:border-graphite">
              See this week’s quiz
            </Link>
          </section>
        </div>
      </div>
    </main>
  );
}
