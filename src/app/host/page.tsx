import type { Metadata } from "next";
import Link from "next/link";
import { hostLogoutAction } from "@/app/host/actions";
import { EventRow } from "@/components/host/EventActions";
import { HostAuth } from "@/components/host/HostAuth";
import { getHostId } from "@/server/rooms/session";

export const metadata: Metadata = { title: "Host dashboard — GDG On Campus SCOE" };
export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { lobby: "Waiting to start", running: "Live now", ended: "Finished" };
const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export default async function HostPage() {
  const hostId = await getHostId();

  if (!hostId) {
    return (
      <main className="px-gutter pt-[calc(var(--header-h)+2.5rem)] pb-24">
        <div className="mx-auto max-w-md text-center">
          <h1 className="type-display text-(length:--text-display-s)">Host an event</h1>
          <p className="mt-4 mb-10 text-graphite">Sign in to write questions and run live rooms.</p>
        </div>
        <HostAuth signupEnabled={!!process.env.HOST_SIGNUP_CODE} />
      </main>
    );
  }

  let data;
  try {
    const [{ listHostEvents }, { listHostRooms, getHostProfile }] = await Promise.all([import("@/server/rooms/events"), import("@/server/rooms/host")]);
    const [profile, events, rooms] = await Promise.all([getHostProfile(hostId), listHostEvents(hostId), listHostRooms(hostId, 12)]);
    data = { profile, events, rooms };
  } catch {
    return (
      <main className="px-gutter pt-[calc(var(--header-h)+2.5rem)] pb-24">
        <h1 className="type-display text-(length:--text-display-s)">The database isn’t reachable.</h1>
        <p className="mt-4 max-w-[52ch] text-graphite">Check DATABASE_URL in the environment settings, then reload this page.</p>
      </main>
    );
  }

  return (
    <main className="px-gutter pt-[calc(var(--header-h)+2.5rem)] pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-graphite">Signed in as {data.profile?.displayName ?? "host"}</p>
          <h1 className="mt-1 type-display text-(length:--text-display-s)">Your events</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/host/events/new" className="rounded-full bg-white px-6 py-3 font-medium text-black">
            New event
          </Link>
          <form action={hostLogoutAction}>
            <button type="submit" className="rounded-full border border-rule px-5 py-3 text-graphite transition-colors hover:text-white">
              Sign out
            </button>
          </form>
        </div>
      </div>

      {data.events.length ? (
        <ul className="mt-10 space-y-3">
          {data.events.map((e) => (
            <EventRow key={e.id} event={e} />
          ))}
        </ul>
      ) : (
        <div className="mt-10 rounded-3xl border border-dashed border-rule p-10 text-center">
          <p className="text-lg">No events yet.</p>
          <p className="mt-2 text-graphite">Create one, add your questions, then go live.</p>
          <Link href="/host/events/new" className="mt-6 inline-block rounded-full bg-white px-6 py-3 font-medium text-black">
            Create your first event
          </Link>
        </div>
      )}

      {data.rooms.length > 0 && (
        <section className="mt-16">
          <h2 className="text-xl font-medium">Your rooms</h2>
          <ul className="mt-4 divide-y divide-rule rounded-3xl border border-rule">
            {data.rooms.map((r) => (
              <li key={r.code} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="font-medium">
                    <span className="mr-3 tracking-[0.2em]">{r.code}</span>
                    <span className="text-graphite">{r.quizTitle}</span>
                  </p>
                  <p className="text-sm text-graphite">
                    {STATUS[r.status]}, {r.playerCount} players, opened {dateFmt.format(new Date(r.createdAt))}
                  </p>
                </div>
                <Link href={`/host/room/${r.code}`} className="rounded-full border border-rule px-4 py-2 text-sm transition-colors hover:border-graphite">
                  {r.status === "ended" ? "See results" : "Open console"}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
