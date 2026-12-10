import Link from "next/link";
import { logoutAction } from "@/app/admin/actions";
import { Accounts } from "@/components/host/Accounts";
import { EventRow } from "@/components/host/EventActions";
import { SignInForm } from "@/components/host/SignInForm";
import { StartRoomForm } from "@/components/host/StartRoomForm";
import { listEvents } from "@/server/rooms/events";
import { listHostRooms } from "@/server/rooms/host";
import { getStaff } from "@/server/rooms/session";
import { listOutreachAccounts } from "@/server/rooms/staff";

export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { lobby: "Waiting", running: "Live", ended: "Finished" };
const STATUS_DOT: Record<string, string> = { lobby: "bg-yellow", running: "bg-green", ended: "bg-ash" };
const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export default async function AdminPage() {
  let staff;
  try {
    staff = await getStaff();
  } catch {
    return <DatabaseDown />;
  }

  if (!staff) {
    return (
      <main className="px-gutter pt-[calc(var(--header-h)+3rem)] pb-24">
        <div className="mx-auto mb-10 max-w-md">
          <h1 className="type-display text-(length:--text-display-s)">Staff sign-in</h1>
          <p className="mt-3 text-graphite">For GDG coordinators. Accounts are given out by the tech lead.</p>
        </div>
        <SignInForm />
      </main>
    );
  }

  const isAdmin = staff.role === "admin";
  let data;
  try {
    const [events, rooms, accounts] = await Promise.all([listEvents(), listHostRooms(staff, isAdmin ? 50 : 30), isAdmin ? listOutreachAccounts() : Promise.resolve([])]);
    data = { events, rooms, accounts };
  } catch {
    return <DatabaseDown />;
  }
  const playable = data.events.filter((e) => e.questionCount > 0);

  return (
    <main className="px-gutter pt-[calc(var(--header-h)+2.5rem)] pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-graphite">{isAdmin ? "Signed in as admin" : `${staff.displayName}, outreach`}</p>
          <h1 className="mt-1 type-display text-(length:--text-display-s)">{isAdmin ? "Dashboard" : "Your rooms"}</h1>
        </div>
        <form action={logoutAction}>
          <button type="submit" className="rounded-full border border-rule px-5 py-3 text-graphite transition-colors hover:text-white">
            Sign out
          </button>
        </form>
      </div>

      <section aria-labelledby="start-title" className="mt-10 rounded-3xl border border-rule p-5 sm:p-8">
        <h2 id="start-title" className="mb-1 text-xl font-medium">
          Start a room
        </h2>
        <p className="mb-6 text-graphite">Each class gets its own room, code and leaderboard.</p>
        <StartRoomForm quizzes={playable.map((e) => ({ id: e.id, title: e.title, questionCount: e.questionCount }))} />
      </section>

      <section aria-labelledby="rooms-title" className="mt-14">
        <h2 id="rooms-title" className="text-xl font-medium">
          {isAdmin ? "All rooms" : "Rooms you opened"}
        </h2>
        {data.rooms.length ? (
          <ul className="mt-4 divide-y divide-rule rounded-3xl border border-rule">
            {data.rooms.map((r) => (
              <li key={r.code} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-medium tracking-[0.2em]">{r.code}</span>
                    <span className="font-medium">{r.label ?? "No class name"}</span>
                    <span className="text-graphite">{r.quizTitle}</span>
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-graphite">
                    <span className={`size-2 rounded-full ${STATUS_DOT[r.status]}`} aria-hidden />
                    <span>
                      {STATUS[r.status]}, {r.playerCount} {r.playerCount === 1 ? "player" : "players"}
                      {r.winner ? `, won by ${r.winner.name} (${r.winner.score.toLocaleString("en-IN")})` : ""}
                      {isAdmin ? `, opened by ${r.createdBy}` : ""}, {dateFmt.format(new Date(r.createdAt))}
                    </span>
                  </p>
                </div>
                <Link href={`/admin/room/${r.code}`} className="justify-self-start rounded-full border border-rule px-4 py-2 text-sm transition-colors hover:border-graphite">
                  {r.status === "ended" ? "Leaderboard" : "Open console"}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-3xl border border-dashed border-rule p-8 text-graphite">No rooms yet. Start one above.</p>
        )}
      </section>

      {isAdmin && (
        <>
          <section aria-labelledby="quizzes-title" className="mt-14">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="quizzes-title" className="text-xl font-medium">
                Quizzes
              </h2>
              <Link href="/admin/quizzes/new" className="rounded-full bg-white px-5 py-2.5 font-medium text-black">
                New quiz
              </Link>
            </div>
            <ul className="mt-4 space-y-3">
              {data.events.map((e) => (
                <EventRow key={e.id} event={e} />
              ))}
            </ul>
          </section>

          <section aria-labelledby="accounts-title" className="mt-14">
            <h2 id="accounts-title" className="mb-1 text-xl font-medium">
              Outreach accounts
            </h2>
            <p className="mb-5 text-graphite">They can open and run rooms. They can’t edit quizzes or see other people’s rooms.</p>
            <Accounts accounts={data.accounts} />
          </section>
        </>
      )}
    </main>
  );
}

function DatabaseDown() {
  return (
    <main className="px-gutter pt-[calc(var(--header-h)+2.5rem)] pb-24">
      <h1 className="type-display text-(length:--text-display-s)">The database isn’t reachable.</h1>
      <p className="mt-4 max-w-[52ch] text-graphite">Check DATABASE_URL in the environment settings, then reload this page.</p>
    </main>
  );
}
