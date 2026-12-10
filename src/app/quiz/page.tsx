import type { Metadata } from "next";
import { JoinRoomForm } from "@/components/live/JoinRoomForm";

export const metadata: Metadata = { title: "Take the quiz — GDG On Campus SCOE" };

/** Join a live room: the room code from the host, and a name for the leaderboard. */
export default function QuizPage() {
  return (
    <main className="px-gutter flex min-h-svh flex-col justify-center pt-[calc(var(--header-h)+2rem)] pb-20">
      <div className="mx-auto w-full max-w-xl">
        <h1 className="type-display text-(length:--text-display-m)">Take the quiz</h1>
        <p className="mt-4 mb-10 max-w-[42ch] text-lg text-graphite">
          Enter the room code your host gave your class. Answer fast: correct answers score more the quicker they land.
        </p>
        <JoinRoomForm />
      </div>
    </main>
  );
}
