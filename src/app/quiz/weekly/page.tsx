import type { Metadata } from "next";
import Link from "next/link";
import { Leaderboard } from "@/components/leaderboard/Leaderboard";
import { quizDateFmt } from "@/components/home/ThisWeek";
import { community } from "@/content/community";
import { SCORING } from "@/lib/rules";
import { getCurrentParticipantId } from "@/server/auth";
import { loadQuizOverview } from "@/server/quiz/overview";

export const metadata: Metadata = { title: "Weekly quiz — GDG On Campus SCOE" };
export const revalidate = 60;

/**
 * The weekly quiz's front door: what it is, how it's scored, the leaderboard, and the start button.
 * Starting needs Google sign-in (one attempt per person); until that's switched on, the page says so plainly.
 */
export default async function QuizPage() {
  const [{ quiz, weekly, allTime }, participantId] = await Promise.all([loadQuizOverview(), getCurrentParticipantId()]);
  const live = quiz?.status === "live";
  const signInReady = participantId !== null;

  return (
    <main className="px-gutter pt-[calc(var(--header-h)+3rem)] pb-24">
      <Link href="/quiz" className="text-sm text-graphite transition-colors hover:text-white">
        All quizzes
      </Link>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <h1 className="type-display text-(length:--text-display-m) text-balance">{quiz?.title ?? "Weekly quiz"}</h1>
          <p className="mt-6 max-w-[52ch] text-lg text-graphite">
            {quiz?.description ?? "A new set of questions every week. The next one opens soon — join the WhatsApp community to hear the moment it does."}
          </p>

          {quiz && (
            <dl className="mt-10 grid max-w-xl grid-cols-2 gap-y-6 border-t border-rule pt-8 sm:grid-cols-3">
              <div>
                <dt className="text-sm text-graphite">Questions</dt>
                <dd className="mt-1 text-xl">{quiz.questionCount}</dd>
              </div>
              <div>
                <dt className="text-sm text-graphite">Time</dt>
                <dd className="mt-1 text-xl">{Math.round(quiz.timeLimitSeconds / 60)} minutes</dd>
              </div>
              <div>
                <dt className="text-sm text-graphite">{live ? "Closes" : "Opens"}</dt>
                <dd className="mt-1 text-xl">{quizDateFmt.format(new Date(live ? quiz.endsAt : quiz.startsAt))}</dd>
              </div>
            </dl>
          )}

          <div className="mt-10 max-w-xl rounded-3xl border border-rule p-7">
            <h2 className="font-medium">How scoring works</h2>
            <ul className="mt-4 space-y-2 text-graphite">
              <li>Each correct answer is worth up to {SCORING.basePoints.toLocaleString("en-IN")} points.</li>
              <li>The clock starts when you open the quiz. The more time you have left when you submit, the more each correct answer earns — never less than half.</li>
              <li>Wrong or skipped answers score nothing. You get one attempt, so take a breath before you start.</li>
            </ul>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            {live && signInReady ? (
              <Link href="/quiz/start" className="rounded-full bg-white px-7 py-4 font-medium text-black transition-transform hover:scale-[1.03]">
                Start the quiz
              </Link>
            ) : live ? (
              <>
                <span aria-disabled className="rounded-full border border-rule px-7 py-4 text-graphite">
                  Start the quiz
                </span>
                <p className="max-w-[36ch] text-sm text-graphite">
                  Signing in with Google opens soon — it’s how we keep it to one attempt per person.
                </p>
              </>
            ) : (
              <a href={community.whatsappUrl} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white px-7 py-4 font-medium text-black transition-transform hover:scale-[1.03]">
                Get notified on WhatsApp
              </a>
            )}
          </div>
        </div>

        <div className="lg:pt-4">
          <Leaderboard weekly={weekly} allTime={allTime} />
        </div>
      </div>
    </main>
  );
}
