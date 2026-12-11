import type { Metadata, Viewport } from "next";
import { Figtree, Saira_Condensed } from "next/font/google";
import type { CSSProperties } from "react";
import { DemoBanner } from "@/components/DemoBanner";
import { Navbar } from "@/components/Navbar";
import { resolveAccentTheme } from "@/lib/accent-colors";
import { fetchAllGames, fetchCurrentUserProfile, getAuthSession } from "@/lib/data";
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
  applicationName: "Mars Ledger",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Mars Ledger",
  },
};

export const viewport: Viewport = {
  themeColor: "#1B100E",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [session, { games }, currentProfile] = await Promise.all([
    getAuthSession(),
    fetchAllGames(),
    fetchCurrentUserProfile(),
  ]);

  const accentTheme = resolveAccentTheme(
    session.user ? currentProfile?.favorite_color : null
  );
  const accentVars = {
    "--accent-dust": accentTheme.accent,
    "--color-accent": accentTheme.accent,
    "--accent-hover": accentTheme.hover,
    "--border-line": accentTheme.line,
    "--color-line": accentTheme.line,
    "--accent-glow-soft": accentTheme.glowSoft,
    "--accent-glow-strong": accentTheme.glowStrong,
  } as CSSProperties;

  const playerSet = new Set<string>();
  const corpSet = new Set<string>();
  for (const g of games) {
    for (const p of g.players) {
      if (p.player_name) playerSet.add(p.player_name);
      if (p.corporation) corpSet.add(p.corporation);
    }
  }
  const searchIndex = {
    players: Array.from(playerSet).sort((a, b) => a.localeCompare(b)),
    corporations: Array.from(corpSet).sort((a, b) => a.localeCompare(b)),
    games: games.slice(0, 50).map((g) => ({
      id: g.id,
      label: `${g.played_at.slice(0, 10)} · ${g.winner_name} won (${g.generations} gens)`,
    })),
  };

  return (
    <html lang="en" className={`${sairaCondensed.variable} ${figtree.variable}`} style={accentVars}>
      <body className="min-h-dvh flex flex-col bg-oxide text-ink antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-oxide"
        >
          Skip to main content
        </a>
        <Navbar user={session.user} demoMode={session.demoMode} searchIndex={searchIndex} />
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
