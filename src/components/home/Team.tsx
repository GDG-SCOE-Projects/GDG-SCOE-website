"use client";

import { useInView, useScroll } from "motion/react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useRef, useState } from "react";
import { useLenis } from "@/components/motion/SmoothScroll";
import { useSound } from "@/components/sound/SoundProvider";
import { colorOf, groups, hexOf, roster, wheel, wheelIndexOf } from "@/components/team/data";
import { MemberPanel } from "@/components/team/MemberPanel";
import { useCan3D } from "@/components/three/useWebGL";
import { initials } from "@/content/team";

const TeamScene = dynamic(() => import("@/components/three/TeamScene"), { ssr: false });

const INTRO = {
  title: "30 people across four domains.",
  body: "Three organizers and twenty-seven students who run the chapter — from the lab content to the recap reel.",
};

const dot = (color: string) => (color === "white" ? "#fff" : `var(--color-${color})`);

export function Team() {
  const can3D = useCan3D(900);
  return can3D ? <TeamWheel /> : <TeamGrid />;
}

/** Which person's panel is open (by roster index), with wrap-around stepping over people only. */
function useSelection() {
  const [selected, setSelected] = useState<number | null>(null);
  const { play } = useSound();
  const open = useCallback(
    (rosterIndex: number) => {
      setSelected(rosterIndex);
      play("select", colorOf(roster[rosterIndex]!));
    },
    [play],
  );
  const close = useCallback(() => {
    setSelected(null);
    play("back");
  }, [play]);
  const next = (s: number, d: number) => (s + d + roster.length) % roster.length;
  return { selected, open, close, next };
}

// ─── Desktop: the 3D wheel ───────────────────────────────────────────────────

function TeamWheel() {
  const section = useRef<HTMLElement>(null);
  const inView = useInView(section, { margin: "200px 0px" });
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const lenis = useLenis();
  const { play } = useSound();
  const { selected, open, close, next } = useSelection();
  const [hovered, setHovered] = useState<number | null>(null);

  /** Turning the wheel = scrolling the page, so scroll stays the one source of truth. */
  const bringToFront = useCallback(
    (wheelIndex: number) => {
      const el = section.current;
      if (!el) return;
      const scrollable = el.offsetHeight - window.innerHeight;
      const top = el.getBoundingClientRect().top + window.scrollY + (wheelIndex / (wheel.length - 1)) * scrollable;
      if (lenis) lenis.scrollTo(top, { duration: 1.4 });
      else window.scrollTo({ top, behavior: "smooth" });
    },
    [lenis],
  );

  const openPerson = (rosterIndex: number) => {
    bringToFront(wheelIndexOf(rosterIndex));
    open(rosterIndex);
  };

  /** Clicking a person opens their panel; clicking a group title just brings that group round. */
  const onTile = (wheelIndex: number) => {
    const item = wheel[wheelIndex]!;
    if (item.kind === "member") openPerson(item.rosterIndex);
    else {
      bringToFront(wheelIndex);
      play("tick", item.group.color);
    }
  };

  const hoveredItem = hovered !== null ? wheel[hovered] : null;
  const member = selected !== null ? roster[selected] : null;

  return (
    <section ref={section} id="team" aria-labelledby="team-title" className="relative" style={{ height: `${wheel.length * 12 + 100}vh` }}>
      <div className="sticky top-0 h-svh overflow-hidden">
        <div className="absolute inset-0">
          <TeamScene
            active={inView}
            progress={scrollYProgress}
            selected={selected !== null ? wheelIndexOf(selected) : null}
            onSelect={onTile}
            onHover={(i) => {
              setHovered(i);
              const item = i !== null ? wheel[i] : null;
              if (item) play("tick", item.kind === "group" ? item.group.color : colorOf(item.member));
            }}
          />
        </div>

        {/* Keeps the heading legible over tiles passing behind it. */}
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-y-0 left-0 w-[46%] bg-[linear-gradient(90deg,#000_35%,transparent)] transition-opacity duration-700 ${member ? "opacity-0" : ""}`}
        />

        <div className="px-gutter pointer-events-none relative flex h-full flex-col justify-between pt-[calc(var(--header-h)+2rem)] pb-8">
          <div className={`max-w-md transition-opacity duration-700 ${member ? "opacity-0" : ""}`}>
            <h2 id="team-title" className="type-display text-(length:--text-display-s) text-balance">
              {INTRO.title}
            </h2>
            <p className="mt-4 max-w-[38ch] text-graphite">{INTRO.body}</p>
            <p className="mt-6 text-sm text-ash">Scroll to turn the wheel. Select anyone to see what they do.</p>
          </div>

          <div className="flex items-end justify-between gap-6">
            <nav aria-label="Jump to a group" className="pointer-events-auto flex flex-wrap gap-2">
              {groups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    bringToFront(g.wheelIndex);
                    play("tick", g.color);
                  }}
                  className="flex items-center gap-2 rounded-full border border-rule bg-black/50 px-4 py-2 text-sm backdrop-blur transition-colors hover:border-graphite"
                >
                  <span className="size-2 rounded-full" style={{ background: dot(g.color) }} aria-hidden />
                  {g.label}
                </button>
              ))}
            </nav>
            <p aria-live="polite" className="hidden min-h-6 text-right text-sm text-graphite lg:block">
              {hoveredItem && !member
                ? hoveredItem.kind === "member"
                  ? `${hoveredItem.member.name} — select to open`
                  : `${hoveredItem.group.label} — ${hoveredItem.group.members.length} people`
                : ""}
            </p>
          </div>
        </div>

        {member && selected !== null && (
          <div className="px-gutter pointer-events-none absolute inset-y-0 right-0 flex w-full max-w-[26rem] items-center py-[calc(var(--header-h)+1rem)]">
            <MemberPanel
              member={member}
              onClose={close}
              onPrev={() => openPerson(next(selected, -1))}
              onNext={() => openPerson(next(selected, 1))}
            />
          </div>
        )}

        {/* The wheel is drawn on a canvas; this list gives keyboard and screen-reader users the same access. */}
        <ul className="sr-only">
          {roster.map((m, i) => (
            <li key={m.slug}>
              <button
                type="button"
                onClick={() => openPerson(i)}
                className="focus:not-sr-only focus:fixed focus:top-24 focus:left-6 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-black"
              >
                {m.name}, {m.role}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ─── Phones, tablets, reduced motion, no WebGL: a grid ───────────────────────

function TeamGrid() {
  const { selected, open, close, next } = useSelection();
  const member = selected !== null ? roster[selected] : null;

  return (
    <section id="team" aria-labelledby="team-title" className="px-gutter py-28">
      <h2 id="team-title" className="type-display max-w-xl text-(length:--text-display-s) text-balance">
        {INTRO.title}
      </h2>
      <p className="mt-4 max-w-[38ch] text-graphite">{INTRO.body}</p>

      <div className="mt-14 space-y-12">
        {groups.map((g) => (
          <div key={g.id}>
            <h3 className="flex items-center gap-2.5 font-medium">
              <span className="size-2.5 rounded-full" style={{ background: dot(g.color) }} aria-hidden />
              {g.label}
            </h3>
            <p className="mt-1 text-sm text-graphite">{g.tagline}</p>
            <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {g.members.map((m) => {
                const i = roster.indexOf(m);
                return (
                  <li key={m.slug}>
                    <button
                      type="button"
                      onClick={() => open(i)}
                      className="w-full rounded-2xl border border-rule bg-panel p-2.5 text-left transition-colors hover:border-graphite"
                    >
                      <span
                        className="grid aspect-square w-full place-items-center overflow-hidden rounded-xl text-3xl font-semibold text-black"
                        style={{ background: hexOf(m) }}
                        aria-hidden
                      >
                        {m.photo ? (
                          <Image src={m.photo} alt="" width={320} height={320} sizes="(min-width: 1024px) 25vw, 50vw" className="size-full object-cover" />
                        ) : (
                          initials(m.name)
                        )}
                      </span>
                      <span className="mt-3 block px-1 leading-snug font-medium">{m.name}</span>
                      <span className="mt-0.5 block px-1 pb-1 text-sm leading-snug text-graphite">{m.role}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {member && selected !== null && (
        <div className="fixed inset-x-0 bottom-0 z-50 max-h-[85svh] p-3" onClick={(e) => e.target === e.currentTarget && close()}>
          <MemberPanel member={member} onClose={close} onPrev={() => open(next(selected, -1))} onNext={() => open(next(selected, 1))} />
        </div>
      )}
    </section>
  );
}
