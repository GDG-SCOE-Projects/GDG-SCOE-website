import { Leaderboard } from "@/components/leaderboard/Leaderboard";
import Link from "next/link";
import type { QuizOverview } from "@/lib/types";

export const quizDateFmt = new Intl.DateTimeFormat("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

/** The weekly quiz, placed right after the hero so it's one scroll (or one click) from landing. */
export function ThisWeek({ quiz, weekly, allTime }: QuizOverview) {
  const live = quiz?.status === "live";
  return (
    <section id="quiz" aria-labelledby="quiz-title" className="px-gutter scroll-mt-(--header-h) border-t border-rule py-24 md:py-32">
      <div className="grid gap-4 md:grid-cols-[1fr_1.4fr] md:items-end">
        <h2 id="quiz-title" className="type-display text-(length:--text-display-s)">
          Weekly quiz
        </h2>
        <p className="max-w-[48ch] text-graphite">
          Four or five questions every week, done in a few minutes. Correct answers score more the more time you have
          left — so be right, and be quick.
        </p>
      </div>

      <div className="mt-12 grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <div className="flex flex-col justify-between gap-10 rounded-3xl border border-rule p-7 md:p-9">
          {quiz ? (
            <div>
              <p className={`flex items-center gap-2 text-sm ${live ? "text-green" : "text-graphite"}`}>
                {live && <span className="size-2 rounded-full bg-green" aria-hidden />}
                {live ? `Open now, until ${quizDateFmt.format(new Date(quiz.endsAt))}` : `Opens ${quizDateFmt.format(new Date(quiz.startsAt))}`}
              </p>
              <h3 className="mt-3 text-(length:--text-xl) leading-tight font-medium tracking-tight">{quiz.title}</h3>
              <p className="mt-3 max-w-[48ch] text-graphite">{quiz.description}</p>
              <p className="mt-6 text-sm text-graphite">
                {quiz.questionCount} questions in {Math.round(quiz.timeLimitSeconds / 60)} minutes. One attempt each.
              </p>
            </div>
          ) : (
            <div>
              <h3 className="text-(length:--text-xl) leading-tight font-medium tracking-tight">At an event? Join the live room.</h3>
              <p className="mt-3 max-w-[44ch] text-graphite">
                Enter the code on the screen and play from your phone. The weekly quiz opens soon — join the WhatsApp
                community to hear when.
              </p>
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <Link href={live ? "/quiz/weekly" : "/quiz"} className="rounded-full bg-white px-6 py-3.5 font-medium text-black transition-transform hover:scale-[1.03]">
              {live ? "Take the weekly quiz" : "Join a live room"}
            </Link>
            {!live && (
              <a href="#join" className="rounded-full border border-rule px-6 py-3.5 font-medium transition-colors hover:border-graphite">
                Get notified
              </a>
            )}
          </div>
        </div>
        <Leaderboard weekly={weekly} allTime={allTime} />
      </div>
    </section>
  );
}
