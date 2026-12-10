import { socials } from "@/content/community";
import { site } from "@/content/site";

export function Footer() {
  return (
    <footer className="px-gutter flex flex-col gap-6 border-t border-rule py-10 text-sm text-graphite md:flex-row md:items-center md:justify-between">
      <div>
        <p className="text-white">{site.name}</p>
        <p>{site.college}</p>
      </div>
      <ul className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Find us on">
        {socials.map((s) => (
          <li key={s.name}>
            <a href={s.href} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-white">
              {s.name}
            </a>
          </li>
        ))}
      </ul>
    </footer>
  );
}
