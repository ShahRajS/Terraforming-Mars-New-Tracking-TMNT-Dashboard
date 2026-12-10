"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CommandPalette, type CommandPaletteGameItem } from "@/components/CommandPalette";
import { HexButtonLink } from "@/components/HexButton";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

interface NavbarProps {
  user: {
    id: string;
    email: string;
    displayName: string;
    emailVerified: boolean;
  } | null;
  demoMode: boolean;
  searchIndex?: {
    players: string[];
    corporations: string[];
    games: CommandPaletteGameItem[];
  };
}

const NAV_LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/games", label: "Games" },
  { href: "/players", label: "Players" },
  { href: "/corporations", label: "Corporations" },
  { href: "/cards", label: "Cards" },
];

export function Navbar({ user, searchIndex }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createBrowserSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/");
    router.refresh();
  }

  return (
    <header className="mx-auto flex w-full max-w-[1360px] flex-wrap items-center gap-x-9 gap-y-5 px-5 py-5 sm:px-14 sm:py-6">
      <Link
        href="/"
        className="inline-flex min-h-[44px] items-center gap-3 text-ink transition-colors hover:text-accent"
      >
        <svg width="34" height="38" viewBox="-20 -22 40 44" aria-hidden="true">
          <polygon
            points="0,-20 17.3,-10 17.3,10 0,20 -17.3,10 -17.3,-10"
            fill="var(--accent-dust)"
          />
          <polygon
            points="0,-9 7.8,-4.5 7.8,4.5 0,9 -7.8,4.5 -7.8,-4.5"
            fill="#1B100E"
          />
        </svg>
        <span className="num text-[28px] leading-none">Mars Ledger</span>
      </Link>

      <nav
        aria-label="Primary"
        className="order-3 flex w-full flex-wrap items-center gap-x-7 gap-y-2 lg:order-none lg:w-auto lg:flex-1"
      >
        {NAV_LINKS.map(({ href, label }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-[44px] items-center text-base transition-colors ${
                active
                  ? "font-semibold text-accent"
                  : "text-ink hover:text-accent"
              }`}
            >
              {label}
            </Link>
          );
        })}
        <a
          href="https://terraforming-mars.herokuapp.com/new-game"
          target="_blank"
          rel="noopener noreferrer"
          className="hex-glow-wrap"
        >
          <span className="hex-glow-fill">Begin Terraforming</span>
        </a>
      </nav>

      <div className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-2">
        {searchIndex && (
          <CommandPalette
            players={searchIndex.players}
            corporations={searchIndex.corporations}
            games={searchIndex.games}
          />
        )}
        {user ? (
          <div className="flex items-center gap-5">
            <Link
              href="/account"
              aria-current={pathname.startsWith("/account") ? "page" : undefined}
              className={`inline-flex min-h-[44px] max-w-[160px] items-center truncate text-base transition-colors ${
                pathname.startsWith("/account")
                  ? "font-semibold text-accent"
                  : "font-semibold text-ink hover:text-accent"
              }`}
            >
              {user.displayName}
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[44px] cursor-pointer items-center text-base text-muted transition-colors hover:text-accent"
            >
              Sign out
            </button>
          </div>
        ) : (
          <Link
            href="/auth/login"
            className="inline-flex min-h-[44px] items-center text-base text-ink transition-colors hover:text-accent"
          >
            Sign in
          </Link>
        )}

        <HexButtonLink href="/upload">Upload a game</HexButtonLink>
      </div>
    </header>
  );
}
