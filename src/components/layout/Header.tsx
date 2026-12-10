"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { site } from "@/content/site";
import { useSound } from "@/components/sound/SoundProvider";
import { SocialIcons } from "./SocialIcons";

const nav = [
  { href: site.quizUrl, label: "Quiz", external: true },
  { href: "/#team", label: "Team" },
  { href: "/#what-we-do", label: "What we do" },
  { href: "/#join", label: "Join" },
];

export function Header() {
  const { enabled, toggle, play } = useSound();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`px-gutter fixed inset-x-0 top-0 z-50 flex h-(--header-h) items-center justify-between gap-2 sm:gap-4 transition-colors duration-500 ${
        scrolled ? "bg-black/75 backdrop-blur-md" : "bg-transparent"
      }`}
    >
      {/* Text wordmark: there is no official chapter logo file. */}
      <Link href="/" className="flex shrink-0 items-center gap-2.5 font-medium tracking-tight" aria-label={`${site.name} — home`}>
        <span aria-hidden className="grid grid-cols-2 gap-[3px]">
          <i className="block size-[7px] rounded-full bg-blue" />
          <i className="block size-[7px] rounded-full bg-red" />
          <i className="block size-[7px] rounded-full bg-yellow" />
          <i className="block size-[7px] rounded-full bg-green" />
        </span>
        <span className="hidden sm:inline">{site.name}</span>
        {/* Below 480px the four social icons need the room; the coloured dots still mark home. */}
        <span className="hidden min-[480px]:inline sm:hidden">{site.shortName}</span>
      </Link>

      <nav aria-label="Sections" className="flex shrink-0 items-center gap-1 text-sm">
        <ul className="hidden items-center gap-1 lg:flex">
          {nav.map((item) => (
            <li key={item.href}>
              {"external" in item && item.external ? (
                <a
                  href={item.href}
                  onMouseEnter={() => play("tick")}
                  className="rounded-full px-3.5 py-2 text-graphite transition-colors hover:text-white"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  href={item.href}
                  onMouseEnter={() => play("tick")}
                  className="rounded-full px-3.5 py-2 text-graphite transition-colors hover:text-white"
                >
                  {item.label}
                </Link>
              )}
            </li>
          ))}
        </ul>
        <SocialIcons className="mr-0.5 lg:ml-1 lg:border-l lg:border-rule lg:pl-2" />
        <a
          href={site.quizUrl}
          onMouseEnter={() => play("tick", "green")}
          className="ml-1 rounded-full bg-white px-3.5 py-2 font-medium whitespace-nowrap text-black transition-transform hover:scale-[1.03] sm:px-4"
        >
          Take the quiz
        </a>
        <button
          type="button"
          onClick={toggle}
          aria-pressed={enabled}
          aria-label={enabled ? "Sound on — turn off" : "Sound off — turn on"}
          className="flex items-center gap-2 rounded-full border border-rule px-2.5 py-2 text-graphite transition-colors hover:text-white sm:ml-1 sm:px-3"
        >
          <SoundBars on={enabled} />
          <span className="hidden md:inline">{enabled ? "Sound on" : "Sound off"}</span>
        </button>
      </nav>
    </header>
  );
}

/** Four bars in the domain colours: still when off, breathing when on. */
function SoundBars({ on }: { on: boolean }) {
  const colors = ["bg-blue", "bg-red", "bg-yellow", "bg-green"];
  return (
    <span aria-hidden className="flex h-3 items-end gap-[2px]">
      {colors.map((c, i) => (
        <i
          key={c}
          className={`block w-[2px] rounded-full ${on ? c : "bg-ash"}`}
          style={{
            height: on ? undefined : "3px",
            animation: on ? `sound-bar 900ms ${i * 120}ms ease-in-out infinite alternate` : "none",
          }}
        />
      ))}
      <style>{`@keyframes sound-bar { from { height: 3px } to { height: 12px } }`}</style>
    </span>
  );
}
