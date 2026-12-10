"use client";

// Placeholder — styled error state is built with the design system.
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main>
      <p>Something went wrong.</p>
      <button type="button" onClick={reset}>Try again</button>
    </main>
  );
}
