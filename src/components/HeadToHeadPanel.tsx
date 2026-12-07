"use client";

import { Swords } from "lucide-react";
import { useMemo, useState } from "react";
import { computeHeadToHead } from "@/lib/analytics";
import type { GameRecord } from "@/lib/types";

export function HeadToHeadPanel({
  games,
  players,
}: {
  games: GameRecord[];
  players: string[];
}) {
  const [playerA, setPlayerA] = useState(players[0] ?? "");
  const [playerB, setPlayerB] = useState(players[1] ?? players[0] ?? "");

  const h2h = useMemo(() => {
    if (!playerA || !playerB || playerA === playerB) return null;
    return computeHeadToHead(games, playerA, playerB);
  }, [games, playerA, playerB]);

  if (players.length < 2) return null;

  return (
    <section className="rounded-xl border border-slate-800 bg-[#111827] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
          <Swords className="h-5 w-5 text-orange-400" aria-hidden="true" />
          Head-to-Head Comparator
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select first player"
            value={playerA}
            onChange={(e) => setPlayerA(e.target.value)}
            className="min-h-[40px] rounded-lg border border-slate-700 bg-[#0b1221] px-3 text-sm text-white"
          >
            {players.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <span className="text-xs font-semibold uppercase text-slate-500">vs</span>
          <select
            aria-label="Select second player"
            value={playerB}
            onChange={(e) => setPlayerB(e.target.value)}
            className="min-h-[40px] rounded-lg border border-slate-700 bg-[#0b1221] px-3 text-sm text-white"
          >
            {players.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!h2h ? (
        <p className="text-sm text-slate-400">Pick two different players to compare.</p>
      ) : h2h.sharedGames === 0 ? (
        <p className="text-sm text-slate-400">
          {playerA} and {playerB} haven&apos;t played a recorded game together yet.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-[#0c1220] p-4">
            <p className="text-xs text-slate-400">Shared Games</p>
            <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
              {h2h.sharedGames}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0c1220] p-4">
            <p className="text-xs text-slate-400">Finished Ahead</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
              <span className="text-orange-400">{h2h.aAhead}</span>
              <span className="mx-1.5 text-slate-600">–</span>
              <span className="text-blue-400">{h2h.bAhead}</span>
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0c1220] p-4">
            <p className="text-xs text-slate-400">Outright Wins</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
              <span className="text-emerald-400">{h2h.aWins}</span>
              <span className="mx-1.5 text-slate-600">–</span>
              <span className="text-emerald-400">{h2h.bWins}</span>
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0c1220] p-4">
            <p className="text-xs text-slate-400">
              Avg VP Margin ({playerA} − {playerB})
            </p>
            <p
              className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                h2h.avgMargin >= 0 ? "text-emerald-400" : "text-red-400"
              }`}
            >
              {h2h.avgMargin >= 0 ? "+" : ""}
              {h2h.avgMargin.toFixed(1)}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
