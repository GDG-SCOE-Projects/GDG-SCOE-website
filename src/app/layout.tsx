import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { SmoothScroll } from "@/components/motion/SmoothScroll";
import { SoundProvider } from "@/components/sound/SoundProvider";
import { site } from "@/content/site";
import "@/styles/globals.css";

// Google Sans Flex, weight 1–1000 and width 25–151 (OFL). Latin subset, self-hosted.
const flex = localFont({
  src: "./fonts/GoogleSansFlex-wdth.woff2",
  variable: "--font-flex",
  weight: "1 1000",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "25% 151%" }],
});

export const metadata: Metadata = {
  title: site.name,
  description: `${site.vision} ${site.promise}`,
};

export const viewport: Viewport = { themeColor: "#000000" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: browser extensions (password managers, ad blockers) add attributes
    // to <html> before React loads. This only silences attribute mismatches on this one element.
    <html lang="en" className={flex.variable} suppressHydrationWarning>
      <body id="top">
        <SoundProvider>
          <SmoothScroll>
            <Header />
            {children}
            <Footer />
          </SmoothScroll>
        </SoundProvider>
      </body>
    </html>
  );
}
