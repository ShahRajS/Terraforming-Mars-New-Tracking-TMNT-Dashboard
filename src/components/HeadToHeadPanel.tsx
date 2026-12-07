"use client";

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
    <section className="space-y-5 rounded bg-panel p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="num m-0 text-[36px] leading-none text-ink">Head to head</h2>
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select first player"
            value={playerA}
            onChange={(e) => setPlayerA(e.target.value)}
            className="field-input w-40"
          >
            {players.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <span className="text-sm text-muted">vs</span>
          <select
            aria-label="Select second player"
            value={playerB}
            onChange={(e) => setPlayerB(e.target.value)}
            className="field-input w-40"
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
        <p className="text-sm text-muted">Pick two different players to compare.</p>
      ) : h2h.sharedGames === 0 ? (
        <p className="text-sm text-muted">
          {playerA} and {playerB} have not played a recorded game together yet.
        </p>
      ) : (
        <div className="flex flex-wrap gap-x-12 gap-y-5 border-t border-line pt-5">
          <div>
            <div className="num text-[44px] leading-none text-ink">{h2h.sharedGames}</div>
            <div className="text-sm text-muted">shared games</div>
          </div>
          <div>
            <div className="num text-[44px] leading-none text-ink">
              {h2h.aAhead} – {h2h.bAhead}
            </div>
            <div className="text-sm text-muted">
              finished ahead ({playerA} vs {playerB})
            </div>
          </div>
          <div>
            <div className="num text-[44px] leading-none text-ink">
              {h2h.aWins} – {h2h.bWins}
            </div>
            <div className="text-sm text-muted">outright wins</div>
          </div>
          <div>
            <div
              className="num text-[44px] leading-none"
              style={{ color: h2h.avgMargin >= 0 ? "var(--vp-greenery)" : "var(--accent-dust)" }}
            >
              {h2h.avgMargin >= 0 ? "+" : ""}
              {h2h.avgMargin.toFixed(1)}
            </div>
            <div className="text-sm text-muted">
              average VP margin ({playerA} − {playerB})
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
