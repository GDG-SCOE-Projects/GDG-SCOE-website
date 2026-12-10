"use client";

import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef, useState } from "react";
import { DotField } from "@/components/interactive/DotField";
import { pillars } from "@/content/pillars";

const LAST = pillars.length - 1;

/**
 * The hero's adjectives, plus "Lasting". While pinned, the four words glide upward as one
 * column and the one on the line lights up. Only transform and opacity animate (GPU-composited),
 * so it stays smooth even at this size.
 */
export function Pillars() {
  const section = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (p) => setActive(Math.round(Math.min(1, Math.max(0, p)) * LAST)));
  const y = useTransform(scrollYProgress, (p) => `${-Math.min(1, Math.max(0, p)) * LAST * 1.02}em`);

  return (
    <section ref={section} aria-labelledby="pillars-title" className="relative border-t border-rule" style={{ height: `${pillars.length * 55 + 25}vh` }}>
      <div className="sticky top-0 h-svh overflow-hidden">
        <DotField />
        <div className="px-gutter relative flex h-full flex-col justify-center gap-10 pt-(--header-h) md:flex-row md:items-center md:justify-between md:gap-16">
          <h2 id="pillars-title" className="sr-only">
            Our vision, in four words
          </h2>
          {/* One line tall window; the column of words slides through it. */}
          <div className="relative h-[3.06em] text-[clamp(3.25rem,10vw,9rem)] leading-[1.02] font-semibold tracking-[-0.045em] [mask-image:linear-gradient(180deg,transparent,#000_22%,#000_78%,transparent)]">
            <motion.ol style={{ y }} className="pt-[1.02em] will-change-transform" aria-hidden>
              {pillars.map((p, i) => (
                <Word key={p.word} word={p.word} index={i} progress={scrollYProgress} />
              ))}
            </motion.ol>
          </div>

          <div className="w-full max-w-[36ch] shrink-0 md:w-[36ch] md:pb-2">
            <div className="relative min-h-[5.5em] text-lg md:text-xl">
              {pillars.map((p, i) => (
                <p
                  key={p.word}
                  aria-hidden={i !== active}
                  className="absolute inset-0 transition-[opacity,transform] duration-500 ease-(--ease-out-expo)"
                  style={{ opacity: i === active ? 1 : 0, transform: `translateY(${i === active ? 0 : i < active ? -10 : 10}px)` }}
                >
                  <span className="sr-only">{p.word}: </span>
                  {p.line}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Word({ word, index, progress }: { word: string; index: number; progress: MotionValue<number> }) {
  const opacity = useTransform(progress, (p) => 1 - Math.min(1, Math.abs(Math.min(1, Math.max(0, p)) * LAST - index)) * 0.82);
  return (
    <motion.li style={{ opacity }} className="will-change-[opacity]">
      {word}
    </motion.li>
  );
}
