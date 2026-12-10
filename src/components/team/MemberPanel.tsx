"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { domainById, organizerRole } from "@/content/domains";
import { initials, type Member } from "@/content/team";
import { hexOf } from "./data";

type Props = {
  member: Member;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
};

/** Details for one person: who they are, their domain, and what that domain does. */
export function MemberPanel({ member, onClose, onPrev, onNext }: Props) {
  const close = useRef<HTMLButtonElement>(null);
  const domain = member.domain ? domainById[member.domain] : null;
  const group = domain ?? organizerRole;

  useEffect(() => {
    close.current?.focus({ preventScroll: true });
  }, [member.slug]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onNext();
      if (e.key === "ArrowLeft") onPrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onNext, onPrev]);

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby="member-name"
      className="pointer-events-auto flex max-h-full w-full flex-col overflow-y-auto rounded-3xl border border-rule bg-panel/90 p-6 backdrop-blur-xl md:p-8"
      style={{ animation: "panel-in 500ms var(--ease-out-expo) both" }}
    >
      <div className="flex items-start justify-between gap-4">
        <span
          className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl text-xl font-semibold text-black"
          style={{ background: hexOf(member) }}
          aria-hidden
        >
          {member.photo ? <Image src={member.photo} alt="" width={128} height={128} sizes="64px" className="size-full object-cover" /> : initials(member.name)}
        </span>
        <button
          ref={close}
          type="button"
          onClick={onClose}
          className="rounded-full border border-rule px-4 py-2 text-sm text-graphite transition-colors hover:text-white"
        >
          Close
        </button>
      </div>

      <h3 id="member-name" className="mt-6 text-xl leading-tight font-medium tracking-tight">
        {member.name}
      </h3>
      <p className="mt-1 text-graphite">{member.role}</p>

      <div className="mt-8 border-t border-rule pt-6">
        <p className="flex items-center gap-2.5 font-medium">
          <span className="size-2.5 rounded-full" style={{ background: hexOf(member) }} aria-hidden />
          {group.name}
        </p>
        <p className="mt-1 text-sm text-graphite">{group.tagline}</p>
        <ul className="mt-5 space-y-2 text-sm">
          {group.owns.map((item) => (
            <li key={item} className="flex gap-3">
              <span aria-hidden className="mt-2 h-px w-3 shrink-0 bg-graphite" />
              {item}
            </li>
          ))}
        </ul>
        {domain && <p className="mt-5 text-sm text-graphite">At every event: {domain.inEveryEvent}</p>}
      </div>

      <div className="mt-auto flex gap-2 pt-8">
        <button type="button" onClick={onPrev} className="flex-1 rounded-full border border-rule py-2.5 text-sm transition-colors hover:border-graphite">
          Previous
        </button>
        <button type="button" onClick={onNext} className="flex-1 rounded-full border border-rule py-2.5 text-sm transition-colors hover:border-graphite">
          Next person
        </button>
      </div>
      <style>{`@keyframes panel-in { from { opacity: 0; transform: translateX(24px) scale(0.98); } }`}</style>
    </aside>
  );
}
