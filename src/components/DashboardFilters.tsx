"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Filter, RotateCcw } from "lucide-react";

export type SeasonFilter = "all" | "30d" | "90d" | "2026";
export type FormatFilter = "all" | "2p" | "3p+";

export interface DashboardFiltersProps {
  /** Optional list of league tags to offer in the league selector. */
  leagues?: string[];
  /** Total games before filtering (optional summary counter). */
  totalCount?: number;
  /** Games matching the active filters (optional summary counter). */
  filteredCount?: number;
  className?: string;
}

const SEASON_OPTIONS: { value: SeasonFilter; label: string }[] = [
  { value: "all", label: "All time" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "2026", label: "2026" },
];

const FORMAT_OPTIONS: { value: FormatFilter; label: string }[] = [
  { value: "all", label: "Any size" },
  { value: "2p", label: "2P" },
  { value: "3p+", label: "3P+" },
];

function normalizeSeason(raw: string | null): SeasonFilter {
  if (raw === "30d" || raw === "90d" || raw === "2026") return raw;
  return "all";
}

function normalizeFormat(raw: string | null): FormatFilter {
  if (raw === "2p" || raw === "3p+") return raw;
  return "all";
}

export function DashboardFilters({
  leagues = [],
  totalCount,
  filteredCount,
  className = "",
}: DashboardFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const season = normalizeSeason(searchParams.get("season"));
  const format = normalizeFormat(searchParams.get("format"));
  const league = searchParams.get("league") ?? "";

  const hasActiveFilter = season !== "all" || format !== "all" || league !== "";

  const updateParam = useCallback(
    (key: "season" | "format" | "league", value: string) => {
      const next = new URLSearchParams(searchParams.toString());
      if (!value || value === "all") {
        next.delete(key);
      } else {
        next.set(key, value);
      }
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const resetFilters = useCallback(() => {
    const next = new URLSearchParams(searchParams.toString());
    next.delete("season");
    next.delete("format");
    next.delete("league");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [pathname, router, searchParams]);

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-4 rounded border border-line bg-panel px-4 py-3 sm:px-5 ${className}`}
      role="region"
      aria-label="Dashboard filters"
    >
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted uppercase">
          <Filter className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>Filter</span>
        </div>

        {/* Season / Date Range */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Season">
          {SEASON_OPTIONS.map((opt) => {
            const active = season === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => updateParam("season", opt.value)}
                className={`min-h-[36px] rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-accent text-oxide"
                    : "border border-line bg-oxide text-ink-soft hover:border-accent hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <span className="hidden h-5 w-px bg-line sm:inline-block" aria-hidden="true" />

        {/* Player Count Format */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Player count">
          {FORMAT_OPTIONS.map((opt) => {
            const active = format === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => updateParam("format", opt.value)}
                className={`min-h-[36px] rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-accent text-oxide"
                    : "border border-line bg-oxide text-ink-soft hover:border-accent hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Optional League Selector */}
        {leagues.length > 0 && (
          <>
            <span className="hidden h-5 w-px bg-line sm:inline-block" aria-hidden="true" />
            <label className="flex items-center gap-2 text-xs text-muted">
              <span className="sr-only">League</span>
              <select
                value={league}
                onChange={(e) => updateParam("league", e.target.value)}
                aria-label="Filter by league"
                className="min-h-[36px] rounded border border-line bg-oxide px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-accent"
              >
                <option value="">All leagues</option>
                {leagues.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
      </div>

      {/* Right-hand status & reset */}
      <div className="flex items-center gap-3">
        {typeof filteredCount === "number" && typeof totalCount === "number" && (
          <span className="tabular-nums text-xs text-muted">
            Showing <strong className="text-ink">{filteredCount}</strong> of {totalCount} games
          </span>
        )}
        {hasActiveFilter && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-line bg-oxide px-3 py-1.5 text-xs font-semibold text-ink-soft transition-colors hover:border-accent hover:text-accent"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        )}
      </div>
    </div>
  );
}
