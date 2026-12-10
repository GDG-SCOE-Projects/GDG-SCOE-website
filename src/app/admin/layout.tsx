import type { Metadata } from "next";

/** Staff area. Protected by sign-in on every page and action; also kept out of search engines. */
export const metadata: Metadata = {
  title: "Staff — GDG On Campus SCOE",
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
