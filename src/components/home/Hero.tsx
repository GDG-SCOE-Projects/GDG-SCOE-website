"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useCan3D } from "@/components/three/useWebGL";
import { site } from "@/content/site";
import type { WeeklyQuizSummary } from "@/lib/types";

const HeroScene = dynamic(() => import("@/components/three/HeroScene"), { ssr: false });

/** The vision sentence, broken where it reads best when set large. */
const LINES = ["Build a strong,", "active and inclusive", "developer community", "at SCOE."];

export function Hero({ quiz }: { quiz: WeeklyQuizSummary | null }) {
  const can3D = useCan3D(640);
  const section = useRef<HTMLElement>(null);
  const scroll = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const h = section.current?.offsetHeight ?? 1;
      scroll.current = Math.min(Math.max(window.scrollY / h, 0), 1);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <section ref={section} aria-labelledby="hero-title" className="relative flex min-h-svh flex-col justify-end overflow-hidden">
      <div className="pointer-events-none absolute inset-0 opacity-0 animate-[fade-in_1.6s_0.5s_var(--ease-out-expo)_forwards]">
        {can3D ? <HeroScene scrollRef={scroll} /> : <StaticCapsules />}
      </div>

      <div className="px-gutter relative pb-[max(2.5rem,6vh)] pt-28">
        {quiz && quiz.status === "live" && (
          <Link
            href="/quiz"
            className="mb-8 inline-flex items-center gap-3 rounded-full border border-rule bg-black/60 py-2 pl-2 pr-4 text-sm backdrop-blur transition-colors hover:border-graphite"
          >
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-green opacity-60" />
              <span className="relative inline-flex size-2.5 rounded-full bg-green" />
            </span>
            <span>
              This week’s quiz is open: <span className="text-graphite">{quiz.title}</span>
            </span>
          </Link>
        )}

        <h1 id="hero-title" className="type-display max-w-[14ch] text-(length:--text-display-l)">
          {LINES.map((line, i) => (
            <span
              key={line}
              className="block animate-[hero-line_1.5s_var(--ease-out-expo)_both]"
              style={{ animationDelay: `${120 + i * 110}ms` }}
            >
              {line}
            </span>
          ))}
        </h1>

        <div className="mt-8 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <p className="max-w-[34ch] text-lg text-graphite">{site.promise}</p>
          <div className="flex flex-wrap gap-3">
            <a href="#quiz" className="rounded-full bg-white px-6 py-3.5 font-medium text-black transition-transform hover:scale-[1.03]">
              {quiz?.status === "live" ? "Take this week’s quiz" : "Weekly quiz"}
            </a>
            <a href="#join" className="rounded-full border border-rule px-6 py-3.5 font-medium transition-colors hover:border-graphite">
              Join the community
            </a>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes hero-line {
          from { opacity: 0; font-variation-settings: "wdth" 30; transform: translateY(0.18em); filter: blur(6px); }
          to   { opacity: 1; font-variation-settings: "wdth" 84; transform: none; filter: none; }
        }
        @keyframes fade-in { to { opacity: 1; } }
      `}</style>
    </section>
  );
}

/** Small screens / no WebGL: the same four colours as soft, still shapes. */
function StaticCapsules() {
  const shapes = [
    { c: "bg-blue", s: "right-[18%] top-[9%] rotate-[38deg]" },
    { c: "bg-red", s: "right-[-3%] top-[14%] -rotate-[34deg]" },
    { c: "bg-yellow", s: "right-[34%] top-[13%] rotate-[26deg]" },
    { c: "bg-green", s: "right-[7%] top-[3%] -rotate-[18deg]" },
  ];
  return (
    <div aria-hidden className="absolute inset-0">
      {shapes.map((x) => (
        <span key={x.c} className={`absolute h-20 w-8 rounded-full sm:h-40 sm:w-16 opacity-90 shadow-[inset_-8px_-10px_24px_rgba(0,0,0,0.35)] ${x.c} ${x.s}`} />
      ))}
    </div>
  );
}
