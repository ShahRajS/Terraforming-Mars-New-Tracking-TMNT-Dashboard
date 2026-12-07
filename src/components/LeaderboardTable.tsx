"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { HexBadge } from "@/components/HexBadge";
import type { LeaderboardEntry } from "@/lib/analytics";

type SortKey = "elo" | "wins" | "winRate" | "avgScore" | "avgPlacement" | "games" | "bestScore";

export function LeaderboardTable({ entries }: { entries: LeaderboardEntry[] }) {
  const [sortKey, setSortKey] = useState<SortKey>("elo");
  const [asc, setAsc] = useState(false);

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setAsc((a) => !a);
    } else {
      setSortKey(key);
      setAsc(key === "avgPlacement");
    }
  }

  const sorted = useMemo(() => {
    return [...entries].sort((a, b) => {
      const diff = a[sortKey] - b[sortKey];
      return asc ? diff : -diff;
    });
  }, [entries, sortKey, asc]);

  const columns: { key: SortKey; label: string }[] = [
    { key: "elo", label: "Elo" },
    { key: "wins", label: "Wins" },
    { key: "games", label: "Games" },
    { key: "winRate", label: "Win rate" },
    { key: "avgScore", label: "Avg VP" },
    { key: "avgPlacement", label: "Avg place" },
    { key: "bestScore", label: "Best" },
  ];

  return (
    <div
      className="table-wrapper"
      tabIndex={0}
      role="region"
      aria-labelledby="leaderboard-heading"
    >
      <table className="data-table min-w-[720px]">
        <thead>
          <tr>
            <th scope="col">Rank</th>
            <th scope="col">Player</th>
            {columns.map(({ key, label }) => {
              const active = sortKey === key;
              return (
                <th
                  key={key}
                  scope="col"
                  aria-sort={active ? (asc ? "ascending" : "descending") : "none"}
                >
                  <button
                    type="button"
                    onClick={() => handleSort(key)}
                    className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1 font-semibold transition-colors ${
                      active ? "text-accent" : "text-muted hover:text-ink"
                    }`}
                  >
                    <span>{label}</span>
                    {active && <span aria-hidden="true">{asc ? "↑" : "↓"}</span>}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((p, idx) => (
            <tr key={p.name}>
              <td>
                <HexBadge rank={idx + 1} />
              </td>
              <th scope="row">
                <Link
                  href={`/players/${encodeURIComponent(p.name)}`}
                  className="inline-flex min-h-[44px] items-center font-semibold text-ink transition-colors hover:text-accent"
                >
                  {p.name}
                </Link>
              </th>
              <td>
                <span className="num text-[24px] leading-none text-ink">{p.elo}</span>
                {p.games < 3 && (
                  <span className="ml-2 text-xs font-normal text-muted">provisional</span>
                )}
              </td>
              <td className="tabular-nums text-ink">{p.wins}</td>
              <td className="tabular-nums text-ink">{p.games}</td>
              <td className="tabular-nums text-ink">{Math.round(p.winRate * 100)}%</td>
              <td className="tabular-nums text-ink">{p.avgScore.toFixed(1)}</td>
              <td className="tabular-nums text-ink">{p.avgPlacement.toFixed(2)}</td>
              <td className="tabular-nums text-ink">{p.bestScore}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
