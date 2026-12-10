import QRCode from "qrcode";
import { community } from "@/content/community";
import { site } from "@/content/site";

/** Joining is the point of the page: WhatsApp (with a QR for phones and projectors), Discord, then where to follow us. */
export async function Join() {
  const qr = await QRCode.toString(community.whatsappUrl, { type: "svg", margin: 0, color: { dark: "#000000", light: "#ffffff" } });

  return (
    <section id="join" aria-labelledby="join-title" className="px-gutter scroll-mt-(--header-h) border-t border-rule py-24 md:py-32">
      <h2 id="join-title" className="type-display max-w-[12ch] text-(length:--text-display-m) text-balance">
        {site.closing}
      </h2>
      <p className="mt-6 max-w-[40ch] text-lg text-graphite">{site.promise}</p>

      <div className="mt-14 grid gap-4 md:grid-cols-2">
        <div className="flex flex-col justify-between gap-10 rounded-3xl border border-rule p-7 md:p-9">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h3 className="flex items-center gap-2.5 text-xl font-medium tracking-tight">
                <span className="size-2.5 rounded-full bg-green" aria-hidden />
                WhatsApp community
              </h3>
              <p className="mt-2 max-w-[30ch] text-graphite">Event announcements, the weekly quiz the moment it opens, and reminders.</p>
            </div>
            <span
              role="img"
              aria-label="QR code that opens the WhatsApp community invite"
              className="block size-32 shrink-0 rounded-xl bg-white p-2.5 sm:size-28 [&>svg]:size-full"
              dangerouslySetInnerHTML={{ __html: qr }}
            />
          </div>
          <a href={community.whatsappUrl} target="_blank" rel="noopener noreferrer" className="self-start rounded-full bg-white px-6 py-3.5 font-medium text-black transition-transform hover:scale-[1.03]">
            Join on WhatsApp
          </a>
        </div>

        <div className="flex flex-col justify-between gap-10 rounded-3xl border border-rule p-7 md:p-9">
          <div>
            <h3 className="flex items-center gap-2.5 text-xl font-medium tracking-tight">
              <span className="size-2.5 rounded-full bg-blue" aria-hidden />
              Discord server
            </h3>
            <p className="mt-2 max-w-[34ch] text-graphite">Ask questions, share what you’re building, and find people to build with.</p>
          </div>
          <a href={community.discordUrl} target="_blank" rel="noopener noreferrer" className="self-start rounded-full bg-white px-6 py-3.5 font-medium text-black transition-transform hover:scale-[1.03]">
            Join on Discord
          </a>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <a
          href={community.instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex items-center justify-between rounded-3xl border border-rule px-7 py-6 transition-colors hover:border-graphite md:px-9"
        >
          <span>
            <span className="block text-xl font-medium tracking-tight">Instagram</span>
            <span className="text-graphite">{community.instagramHandle} — posters, reels and event recaps</span>
          </span>
          <span aria-hidden className="text-2xl text-graphite transition-transform group-hover:translate-x-1">↗</span>
        </a>
        <a
          href={community.linkedinUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex items-center justify-between rounded-3xl border border-rule px-7 py-6 transition-colors hover:border-graphite md:px-9"
        >
          <span>
            <span className="block text-xl font-medium tracking-tight">LinkedIn</span>
            <span className="text-graphite">GDG SCOE — announcements, speakers and recaps</span>
          </span>
          <span aria-hidden className="text-2xl text-graphite transition-transform group-hover:translate-x-1">↗</span>
        </a>
      </div>
    </section>
  );
}
