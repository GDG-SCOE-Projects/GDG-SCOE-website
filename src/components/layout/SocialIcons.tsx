import { socials } from "@/content/community";

type Name = (typeof socials)[number]["name"];

/** Simple line glyphs (24×24, currentColor) for the chapter's four channels. */
const glyphs: Record<Name, React.ReactNode> = {
  WhatsApp: (
    <>
      <path d="M4.5 19.5l1.2-3.6A8 8 0 1 1 8.4 18.5z" />
      <path d="M9.2 8.4c.3-.5.8-.5 1 0l.6 1.4c.1.3 0 .6-.2.8l-.4.4c.5 1.1 1.4 2 2.5 2.5l.4-.4c.2-.2.5-.3.8-.2l1.4.6c.5.2.5.7 0 1-.7.6-1.6.9-2.5.6a7 7 0 0 1-4.2-4.2c-.3-.9 0-1.8.6-2.5z" fill="currentColor" stroke="none" />
    </>
  ),
  Discord: (
    <>
      <path d="M8.5 6.5c-1.5.3-2.8.8-3.9 1.5C3 10.6 2.6 13.5 2.8 16.3c1.4 1.1 2.9 1.8 4.5 2.2l1-1.6M15.5 6.5c1.5.3 2.8.8 3.9 1.5 1.6 2.6 2 5.5 1.8 8.3-1.4 1.1-2.9 1.8-4.5 2.2l-1-1.6" />
      <path d="M7 16c3.3 1.4 6.7 1.4 10 0M8.5 6.5l.6 1.2c1.9-.4 3.9-.4 5.8 0l.6-1.2" />
      <circle cx="9.3" cy="12.6" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="14.7" cy="12.6" r="1.3" fill="currentColor" stroke="none" />
    </>
  ),
  Instagram: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  LinkedIn: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path d="M8 10.5V16.5M12 16.5v-3.5a2 2 0 0 1 4 0v3.5M12 10.5v6" />
      <circle cx="8" cy="7.6" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
};

export function SocialIcons({ className = "" }: { className?: string }) {
  return (
    <ul aria-label="Find us on" className={`flex items-center ${className}`}>
      {socials.map((s) => (
        <li key={s.name}>
          <a
            href={s.href}
            target="_blank"
            rel="noreferrer"
            aria-label={s.name}
            title={s.name}
            className="grid size-9 place-items-center rounded-full text-graphite transition-colors hover:bg-white/10 hover:text-white"
          >
            <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              {glyphs[s.name]}
            </svg>
          </a>
        </li>
      ))}
    </ul>
  );
}
