import { Activities } from "@/components/home/Activities";
import { Hero } from "@/components/home/Hero";
import { Join } from "@/components/home/Join";
import { Pillars } from "@/components/home/Pillars";
import { Team } from "@/components/home/Team";
import { ThisWeek } from "@/components/home/ThisWeek";
import { loadQuizOverview } from "@/server/quiz/overview";

// Quiz and leaderboard refresh at most once a minute (and immediately when a submission revalidates "leaderboard").
export const revalidate = 60;

/** Order: who we are → the quiz (the thing to do now) → why → who → what → join. */
export default async function HomePage() {
  const overview = await loadQuizOverview();
  return (
    <main>
      <Hero quiz={overview.quiz} />
      <ThisWeek {...overview} />
      <Pillars />
      <Team />
      <Activities />
      <Join />
    </main>
  );
}
