"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useMemo, useState } from "react";
import type { LeaderboardEntry } from "@/lib/analytics";

type SortKey = "elo" | "wins" | "winRate" | "avgScore" | "avgPlacement" | "games";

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

  const headers: { key: SortKey; label: string }[] = [
    { key: "elo", label: "Elo" },
    { key: "wins", label: "Wins" },
    { key: "games", label: "Games" },
    { key: "winRate", label: "Win %" },
    { key: "avgScore", label: "Avg VP" },
    { key: "avgPlacement", label: "Avg Place" },
  ];

  return (
    <div
      className="table-wrapper"
      tabIndex={0}
      role="region"
      aria-labelledby="leaderboard-heading"
    >
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Player</th>
            {headers.map(({ key, label }) => {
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
                    className={`inline-flex cursor-pointer items-center gap-1 font-semibold transition-colors ${
                      active ? "text-orange-400" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {label}
                    {active &&
                      (asc ? (
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      ))}
                  </button>
                </th>
              );
            })}
            <th scope="col">Best</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((p, idx) => (
            <tr key={p.name}>
              <td className="font-mono text-xs text-slate-400 tabular-nums">{idx + 1}</td>
              <th scope="row">
                <Link
                  href={`/players/${encodeURIComponent(p.name)}`}
                  className="text-slate-100 underline-offset-4 hover:text-orange-400 hover:underline"
                >
                  {p.name}
                </Link>
              </th>
              <td className="font-mono font-semibold text-amber-300 tabular-nums">{p.elo}</td>
              <td className="tabular-nums text-emerald-400 font-medium">{p.wins}</td>
              <td className="tabular-nums text-slate-300">{p.games}</td>
              <td className="tabular-nums text-slate-200">{Math.round(p.winRate * 100)}%</td>
              <td className="tabular-nums font-mono text-slate-200">{p.avgScore.toFixed(1)}</td>
              <td className="tabular-nums font-mono text-slate-300">{p.avgPlacement.toFixed(2)}</td>
              <td className="tabular-nums font-mono text-slate-300">{p.bestScore}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
