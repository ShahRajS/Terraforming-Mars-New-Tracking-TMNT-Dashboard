import type { Metadata } from "next";
import { Fira_Code, Fira_Sans } from "next/font/google";
import { DemoBanner } from "@/components/DemoBanner";
import { Navbar } from "@/components/Navbar";
import { getAuthSession } from "@/lib/data";
import "./globals.css";

const firaSans = Fira_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-fira-sans",
  display: "swap",
});

const firaCode = Fira_Code({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-fira-code",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Mars Ledger — Terraforming Mars Analytics & Game Archive",
  description:
    "Upload Terraforming Mars end-game screenshots and full game logs to track Elo ratings, VP breakdowns, corporation win rates, and head-to-head rivalries.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getAuthSession();

  return (
    <html lang="en" className={`${firaSans.variable} ${firaCode.variable}`}>
      <body className="min-h-dvh flex flex-col text-slate-100 antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-orange-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>
        <Navbar user={session.user} demoMode={session.demoMode} />
        {session.demoMode && <DemoBanner />}
        <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </main>
        <footer className="border-t border-slate-800/80 py-6 text-center text-xs text-slate-400">
          <div className="mx-auto max-w-7xl px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>Mars Ledger — Terraforming Mars stats for terraforming-mars.herokuapp.com</span>
            <span>Public dashboards · Verified accounts for game uploads</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
