"use client";

import Link from "next/link";

/** Shown when a page fails to render. The details go to the server log, not the screen. */
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="px-gutter flex min-h-svh flex-col justify-center pt-(--header-h) pb-20">
      <div className="mx-auto w-full max-w-xl">
        <h1 className="type-display text-(length:--text-display-s)">This page didn’t load.</h1>
        <p className="mt-4 max-w-[44ch] text-lg text-graphite">
          Something failed on our side. Try again; if it keeps happening, tell the GDG tech team what you were doing.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" onClick={reset} className="rounded-full bg-white px-6 py-3.5 font-medium text-black">
            Try again
          </button>
          <Link href="/" className="rounded-full border border-rule px-6 py-3.5 font-medium transition-colors hover:border-graphite">
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
