import { activities } from "@/content/activities";

/** Four kinds of events. Every one is free for attendees (playbook p. 18). */
export function Activities() {
  return (
    <section id="what-we-do" aria-labelledby="activities-title" className="px-gutter scroll-mt-(--header-h) border-t border-rule py-24 md:py-32">
      <div className="grid gap-6 md:grid-cols-[1fr_2fr]">
        <h2 id="activities-title" className="type-display text-(length:--text-display-s)">
          What we do
        </h2>
        <p className="max-w-[44ch] self-end text-graphite">
          Something meaningful every month and a major event every 90 days. Every event is free to attend.
        </p>
      </div>

      <ul className="mt-16 border-t border-rule">
        {activities.map((a) => (
          <li key={a.name} className="group grid gap-3 border-b border-rule py-8 md:grid-cols-[1fr_2fr] md:items-baseline md:gap-6 md:py-10">
            <p className="text-(length:--text-display-m) leading-none font-semibold tracking-[-0.04em] text-graphite transition-[color,transform] duration-500 ease-(--ease-out-expo) group-hover:translate-x-3 group-hover:text-white">
              {a.name}
            </p>
            <div className="max-w-[44ch]">
              <p className="text-lg">{a.outcome}</p>
              <p className="mt-1 text-graphite">{a.formats}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
