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
    <header className="mx-auto flex w-full max-w-[1360px] flex-wrap items-center gap-x-6 gap-y-4 px-5 py-5 sm:px-10 lg:px-14 xl:flex-nowrap xl:py-6">
      <Link
        href="/"
        className="inline-flex min-h-[44px] shrink-0 items-center gap-2.5 text-ink transition-colors hover:text-accent"
      >
        <svg width="32" height="36" viewBox="-20 -22 40 44" aria-hidden="true">
          <polygon
            points="0,-20 17.3,-10 17.3,10 0,20 -17.3,10 -17.3,-10"
            fill="var(--accent-dust)"
          />
          <polygon
            points="0,-9 7.8,-4.5 7.8,4.5 0,9 -7.8,4.5 -7.8,-4.5"
            fill="#1B100E"
          />
        </svg>
        <span className="num whitespace-nowrap text-[26px] leading-none">
          Mars Ledger
        </span>
      </Link>

      <nav
        aria-label="Primary"
        className="order-3 flex w-full flex-wrap items-center gap-x-5 gap-y-2 xl:order-none xl:w-auto xl:flex-1 xl:flex-nowrap"
      >
        {NAV_LINKS.map(({ href, label }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap text-[15px] transition-colors ${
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
          className="hex-glow-wrap shrink-0"
        >
          <span className="hex-glow-fill">Begin Terraforming</span>
        </a>
      </nav>

      <div className="ml-auto flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 xl:flex-nowrap">
        {searchIndex && (
          <CommandPalette
            players={searchIndex.players}
            corporations={searchIndex.corporations}
            games={searchIndex.games}
          />
        )}
        {user ? (
          <div className="flex shrink-0 items-center gap-4">
            <Link
              href="/account"
              aria-current={pathname.startsWith("/account") ? "page" : undefined}
              className={`inline-flex min-h-[44px] max-w-[120px] items-center truncate text-[15px] transition-colors ${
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
              className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center whitespace-nowrap text-[15px] text-muted transition-colors hover:text-accent"
            >
              Sign out
            </button>
          </div>
        ) : (
          <Link
            href="/auth/login"
            className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap text-[15px] text-ink transition-colors hover:text-accent"
          >
            Sign in
          </Link>
        )}

        <HexButtonLink href="/upload" className="shrink-0">
          Upload a game
        </HexButtonLink>
      </div>
    </header>
  );
}
