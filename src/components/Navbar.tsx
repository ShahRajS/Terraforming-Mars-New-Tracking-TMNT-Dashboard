"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Building2,
  Flame,
  Gamepad2,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  Upload,
  Users,
  X,
} from "lucide-react";
import { useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

interface NavbarProps {
  user: {
    id: string;
    email: string;
    displayName: string;
    emailVerified: boolean;
  } | null;
  demoMode: boolean;
}

const NAV_LINKS = [
  { href: "/", label: "Dashboard", icon: BarChart3 },
  { href: "/games", label: "Games", icon: Gamepad2 },
  { href: "/players", label: "Players", icon: Users },
  { href: "/corporations", label: "Corporations", icon: Building2 },
];

export function Navbar({ user, demoMode }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleSignOut() {
    const supabase = createBrowserSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 font-semibold tracking-tight text-slate-50 transition-opacity hover:opacity-90"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-orange-500 to-red-700 shadow-sm shadow-orange-950/50">
            <Flame className="h-5 w-5 text-white" aria-hidden="true" />
          </span>
          <span className="text-base sm:text-lg">
            Mars <span className="text-orange-400">Ledger</span>
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-slate-800/90 text-white"
                    : "text-slate-300 hover:bg-slate-800/50 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 text-slate-400" aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <Link
            href="/upload"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Upload Game
          </Link>

          {user ? (
            <div className="flex items-center gap-2 border-l border-slate-800 pl-3">
              <div className="flex items-center gap-1.5 text-sm text-slate-200">
                {user.emailVerified && (
                  <ShieldCheck
                    className="h-4 w-4 text-emerald-400"
                    aria-label="Verified account"
                  />
                )}
                <span className="max-w-[140px] truncate font-medium">{user.displayName}</span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/auth/login"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Sign in
              </Link>
              {!demoMode && (
                <Link
                  href="/auth/signup"
                  className="inline-flex min-h-[40px] items-center rounded-lg bg-slate-800 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-700"
                >
                  Create account
                </Link>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-slate-800 text-slate-200 md:hidden hover:bg-slate-800"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen && (
        <div className="border-t border-slate-800 bg-[#0d1322] px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_LINKS.map(({ href, label, icon: Icon }) => {
              const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className={`flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                    active ? "bg-slate-800 text-white" : "text-slate-300 hover:bg-slate-800/60"
                  }`}
                >
                  <Icon className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  {label}
                </Link>
              );
            })}
            <Link
              href="/upload"
              onClick={() => setMenuOpen(false)}
              className="mt-2 flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload Game
            </Link>
            <div className="mt-2 flex gap-2 border-t border-slate-800 pt-3">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    handleSignOut();
                  }}
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-700 text-sm text-slate-200"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out ({user.displayName})
                </button>
              ) : (
                <>
                  <Link
                    href="/auth/login"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-slate-700 text-sm text-slate-200"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/auth/signup"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[44px] flex-1 items-center justify-center rounded-lg bg-slate-800 text-sm font-medium text-white"
                  >
                    Create account
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
