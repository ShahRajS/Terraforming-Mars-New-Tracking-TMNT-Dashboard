import type { Metadata } from "next";
import { Figtree, Saira_Condensed } from "next/font/google";
import { DemoBanner } from "@/components/DemoBanner";
import { Navbar } from "@/components/Navbar";
import { getAuthSession } from "@/lib/data";
import "./globals.css";

const sairaCondensed = Saira_Condensed({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-saira-condensed",
  display: "swap",
});

const figtree = Figtree({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-figtree",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Mars Ledger",
  description:
    "Mars Ledger tracks Terraforming Mars games from terraforming-mars.herokuapp.com. Dashboards are public; uploads need a verified account.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getAuthSession();

  return (
    <html lang="en" className={`${sairaCondensed.variable} ${figtree.variable}`}>
      <body className="min-h-dvh flex flex-col bg-oxide text-ink antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-oxide"
        >
          Skip to main content
        </a>
        <Navbar user={session.user} demoMode={session.demoMode} />
        {session.demoMode && <DemoBanner />}
        <main id="main-content" className="w-full flex-1">
          {children}
        </main>
        <footer className="mx-auto w-full max-w-[1360px] px-5 py-8 sm:px-14 sm:pb-12 text-sm text-muted">
          Mars Ledger tracks games from terraforming-mars.herokuapp.com. Dashboards are public;
          uploads need a verified account.
        </footer>
      </body>
    </html>
  );
}
