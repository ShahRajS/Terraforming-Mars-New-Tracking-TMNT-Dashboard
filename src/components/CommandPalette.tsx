"use client";

import {
  Building2,
  CornerDownLeft,
  Gamepad2,
  Layers,
  LayoutDashboard,
  Search,
  Upload,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

export interface CommandPaletteGameItem {
  id: string;
  label: string;
}

export interface CommandPaletteProps {
  players: string[];
  corporations: string[];
  games: CommandPaletteGameItem[];
  className?: string;
}

type ItemCategory = "Pages" | "Players" | "Corporations" | "Games";

interface PaletteItem {
  id: string;
  label: string;
  subtitle?: string;
  href: string;
  category: ItemCategory;
  keywords: string;
}

const STATIC_PAGES: PaletteItem[] = [
  {
    id: "page-dashboard",
    label: "Dashboard",
    subtitle: "Overview & recent standings",
    href: "/",
    category: "Pages",
    keywords: "home dashboard overview standings",
  },
  {
    id: "page-games",
    label: "Games",
    subtitle: "All recorded matches",
    href: "/games",
    category: "Pages",
    keywords: "games matches history logs",
  },
  {
    id: "page-players",
    label: "Players",
    subtitle: "Leaderboard, Elo & head-to-head",
    href: "/players",
    category: "Pages",
    keywords: "players leaderboard rankings elo",
  },
  {
    id: "page-compare",
    label: "Head-to-Head Rivalry Compare",
    subtitle: "Side-by-side hex clusters, streaks & margins",
    href: "/players/compare",
    category: "Pages",
    keywords: "compare h2h head to head rivalry versus vs",
  },
  {
    id: "page-corporations",
    label: "Corporations",
    subtitle: "Corporation win rates & stats",
    href: "/corporations",
    category: "Pages",
    keywords: "corporations corps stats",
  },
  {
    id: "page-cards",
    label: "Cards",
    subtitle: "Card play statistics & meta",
    href: "/cards",
    category: "Pages",
    keywords: "cards projects preludes deck meta",
  },
  {
    id: "page-upload",
    label: "Upload a game",
    subtitle: "Import screenshot or game log",
    href: "/upload",
    category: "Pages",
    keywords: "upload import screenshot log new game",
  },
  {
    id: "page-account",
    label: "Account",
    subtitle: "Profile & favorite preferences",
    href: "/account",
    category: "Pages",
    keywords: "account profile settings preferences favorites",
  },
];

function CategoryIcon({ item }: { item: PaletteItem }) {
  const cls = "h-4 w-4 shrink-0 text-muted";
  if (item.category === "Players") return <Users className={cls} aria-hidden="true" />;
  if (item.category === "Corporations") return <Building2 className={cls} aria-hidden="true" />;
  if (item.category === "Games") return <Gamepad2 className={cls} aria-hidden="true" />;
  if (item.href === "/cards") return <Layers className={cls} aria-hidden="true" />;
  if (item.href === "/upload") return <Upload className={cls} aria-hidden="true" />;
  if (item.href === "/account") return <UserCircle className={cls} aria-hidden="true" />;
  if (item.href === "/players") return <Users className={cls} aria-hidden="true" />;
  if (item.href === "/corporations") return <Building2 className={cls} aria-hidden="true" />;
  if (item.href === "/games") return <Gamepad2 className={cls} aria-hidden="true" />;
  return <LayoutDashboard className={cls} aria-hidden="true" />;
}

export function CommandPalette({
  players,
  corporations,
  games,
  className,
}: CommandPaletteProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listboxId = useId();
  const dialogLabelId = useId();

  const allItems = useMemo<PaletteItem[]>(() => {
    const uniquePlayers = Array.from(
      new Set(players.map((p) => p.trim()).filter(Boolean))
    );
    const uniqueCorps = Array.from(
      new Set(corporations.map((c) => c.trim()).filter(Boolean))
    );
    const seenGames = new Set<string>();
    const uniqueGames: CommandPaletteGameItem[] = [];
    for (const g of games) {
      if (!g.id || seenGames.has(g.id)) continue;
      seenGames.add(g.id);
      uniqueGames.push(g);
    }

    return [
      ...STATIC_PAGES,
      ...uniquePlayers.map((name) => ({
        id: `player-${name}`,
        label: name,
        subtitle: "Player profile",
        href: `/players/${encodeURIComponent(name)}`,
        category: "Players" as const,
        keywords: `player ${name}`,
      })),
      ...uniqueCorps.map((corp) => ({
        id: `corp-${corp}`,
        label: corp,
        subtitle: "Corporation",
        href: `/corporations?corp=${encodeURIComponent(corp)}`,
        category: "Corporations" as const,
        keywords: `corporation corp ${corp}`,
      })),
      ...uniqueGames.map((game) => ({
        id: `game-${game.id}`,
        label: game.label,
        subtitle: "Match details",
        href: `/games/${encodeURIComponent(game.id)}`,
        category: "Games" as const,
        keywords: `game match ${game.label} ${game.id}`,
      })),
    ];
  }, [players, corporations, games]);

  const filteredItems = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const topPlayers = allItems
        .filter((i) => i.category === "Players")
        .slice(0, 5);
      const topCorps = allItems
        .filter((i) => i.category === "Corporations")
        .slice(0, 5);
      const topGames = allItems
        .filter((i) => i.category === "Games")
        .slice(0, 5);
      return [...STATIC_PAGES, ...topPlayers, ...topCorps, ...topGames];
    }

    const terms = q.split(/\s+/).filter(Boolean);
    return allItems
      .filter((item) => {
        const haystack =
          `${item.label} ${item.subtitle ?? ""} ${item.keywords}`.toLowerCase();
        return terms.every((term) => haystack.includes(term));
      })
      .slice(0, 30);
  }, [allItems, query]);

  const grouped = useMemo(() => {
    const order: ItemCategory[] = ["Pages", "Players", "Corporations", "Games"];
    const groups: { category: ItemCategory; items: { item: PaletteItem; flatIndex: number }[] }[] = [];
    let flatIndex = 0;

    for (const category of order) {
      const matches = filteredItems.filter((item) => item.category === category);
      if (matches.length > 0) {
        groups.push({
          category,
          items: matches.map((item) => ({ item, flatIndex: flatIndex++ })),
        });
      }
    }
    return groups;
  }, [filteredItems]);

  const flatOrderedItems = useMemo(
    () => grouped.flatMap((g) => g.items.map((entry) => entry.item)),
    [grouped]
  );

  const closePalette = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
    requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  }, []);

  const openPalette = useCallback(() => {
    setOpen(true);
    setQuery("");
    setActiveIndex(0);
  }, []);

  const selectItem = useCallback(
    (item: PaletteItem) => {
      setOpen(false);
      setQuery("");
      setActiveIndex(0);
      router.push(item.href);
    },
    [router]
  );

  // Global Cmd+K / Ctrl+K shortcut and Escape
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => {
          if (prev) {
            requestAnimationFrame(() => triggerRef.current?.focus());
            return false;
          }
          setQuery("");
          setActiveIndex(0);
          return true;
        });
      } else if (e.key === "Escape" && open) {
        e.preventDefault();
        closePalette();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, closePalette]);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [open]);

  // Clamp activeIndex when filtered list shrinks
  useEffect(() => {
    if (activeIndex >= flatOrderedItems.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, flatOrderedItems.length]);

  // Keep active option visible
  useEffect(() => {
    if (!open) return;
    const node = optionRefs.current[activeIndex];
    if (node && typeof node.scrollIntoView === "function") {
      node.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, open]);

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (flatOrderedItems.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatOrderedItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex(
        (prev) => (prev - 1 + flatOrderedItems.length) % flatOrderedItems.length
      );
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIndex(flatOrderedItems.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = flatOrderedItems[activeIndex];
      if (target) selectItem(target);
    }
  }

  const activeItem = flatOrderedItems[activeIndex];
  const activeOptionId = activeItem ? `${listboxId}-${activeItem.id}` : undefined;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={openPalette}
        aria-label="Open quick search (Command K)"
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2 rounded border border-line bg-panel px-2.5 py-1.5 text-sm text-ink-soft transition-colors hover:border-accent hover:text-ink ${className ?? ""}`}
      >
        <Search className="h-4 w-4 text-muted" aria-hidden="true" />
        <span className="hidden 2xl:inline">Search…</span>
        <kbd className="rounded border border-line bg-oxide px-1.5 py-0.5 font-sans text-xs font-semibold text-muted">
          ⌘K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-oxide/80 px-4 pt-[10vh] backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) closePalette();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={dialogLabelId}
            className="flex max-h-[75vh] w-full max-w-[580px] flex-col overflow-hidden rounded border border-line bg-panel shadow-2xl"
          >
            <h2 id={dialogLabelId} className="sr-only">
              Quick search
            </h2>

            {/* Search input header */}
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <Search className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-controls={listboxId}
                aria-activedescendant={activeOptionId}
                aria-autocomplete="list"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={handleInputKeyDown}
                placeholder="Jump to players, corporations, games, or pages…"
                className="w-full bg-transparent text-base text-ink placeholder:text-muted focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setActiveIndex(0);
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search query"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded text-muted transition-colors hover:text-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={closePalette}
                aria-label="Close quick search"
                className="rounded border border-line bg-oxide px-2 py-1 text-xs font-semibold text-muted transition-colors hover:border-accent hover:text-ink"
              >
                Esc
              </button>
            </div>

            {/* Results list */}
            <div
              id={listboxId}
              role="listbox"
              aria-label="Quick search results"
              className="flex-1 overflow-y-auto p-2"
            >
              {grouped.length === 0 ? (
                <div className="px-4 py-10 text-center text-sm text-muted">
                  No matches found for &ldquo;{query}&rdquo;.
                </div>
              ) : (
                grouped.map((group) => (
                  <div key={group.category} className="mb-2 last:mb-0">
                    <div className="num px-3 py-1.5 text-xs tracking-wider text-muted uppercase">
                      {group.category}
                    </div>
                    <div className="space-y-0.5">
                      {group.items.map(({ item, flatIndex }) => {
                        const isActive = flatIndex === activeIndex;
                        return (
                          <button
                            key={item.id}
                            ref={(el) => {
                              optionRefs.current[flatIndex] = el;
                            }}
                            id={`${listboxId}-${item.id}`}
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            onMouseEnter={() => setActiveIndex(flatIndex)}
                            onClick={() => selectItem(item)}
                            className={`flex w-full cursor-pointer items-center gap-3 rounded px-3 py-2.5 text-left transition-colors ${
                              isActive
                                ? "bg-oxide text-ink ring-1 ring-accent/60"
                                : "text-ink-soft hover:bg-oxide/60 hover:text-ink"
                            }`}
                          >
                            <CategoryIcon item={item} />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-semibold text-ink">
                                {item.label}
                              </div>
                              {item.subtitle && (
                                <div className="truncate text-xs text-muted">
                                  {item.subtitle}
                                </div>
                              )}
                            </div>
                            {isActive && (
                              <CornerDownLeft
                                className="h-4 w-4 shrink-0 text-accent"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Keyboard hint footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-oxide/60 px-4 py-2 text-xs text-muted">
              <div className="flex items-center gap-3">
                <span>
                  <kbd className="rounded border border-line bg-panel px-1 py-0.5 font-sans text-[11px]">
                    ↑↓
                  </kbd>{" "}
                  navigate
                </span>
                <span>
                  <kbd className="rounded border border-line bg-panel px-1 py-0.5 font-sans text-[11px]">
                    ↵
                  </kbd>{" "}
                  open
                </span>
                <span>
                  <kbd className="rounded border border-line bg-panel px-1 py-0.5 font-sans text-[11px]">
                    Esc
                  </kbd>{" "}
                  close
                </span>
              </div>
              <span className="tabular-nums">
                {flatOrderedItems.length}{" "}
                {flatOrderedItems.length === 1 ? "result" : "results"}
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
