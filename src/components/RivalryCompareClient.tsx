"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { HexClusterChart } from "@/components/HexClusterChart";
import type { LeaderboardEntry } from "@/lib/analytics";
import { computeHeadToHead } from "@/lib/analytics";
import type { GameRecord } from "@/lib/types";

interface RivalryCompareClientProps {
  games: GameRecord[];
  leaderboard: LeaderboardEntry[];
  initialA: string;
  initialB: string;
}

export function RivalryCompareClient({
  games,
  leaderboard,
  initialA,
  initialB,
}: RivalryCompareClientProps) {
  const router = useRouter();
  const players = useMemo(() => leaderboard.map((e) => e.name), [leaderboard]);
  const [playerA, setPlayerA] = useState(initialA);
  const [playerB, setPlayerB] = useState(initialB);

  function updatePair(nextA: string, nextB: string) {
    setPlayerA(nextA);
    setPlayerB(nextB);
    const sp = new URLSearchParams();
    if (nextA) sp.set("a", nextA);
    if (nextB) sp.set("b", nextB);
    router.replace(`/players/compare?${sp.toString()}`, { scroll: false });
  }

  const entryA = leaderboard.find((e) => e.name === playerA) ?? null;
  const entryB = leaderboard.find((e) => e.name === playerB) ?? null;

  const h2h = useMemo(() => {
    if (!playerA || !playerB || playerA === playerB) return null;
    return computeHeadToHead(games, playerA, playerB);
  }, [games, playerA, playerB]);

  const rivalryDetails = useMemo(() => {
    if (!h2h || h2h.sharedGames === 0) return null;

    const aLower = playerA.toLowerCase();
    const bLower = playerB.toLowerCase();

    const sharedMatches = games
      .map((g) => {
        const rowA = g.players.find((p) => p.player_name.toLowerCase() === aLower);
        const rowB = g.players.find((p) => p.player_name.toLowerCase() === bLower);
        if (!rowA || !rowB) return null;
        return {
          gameId: g.id,
          playedAt: g.played_at,
          winner: g.winner_name,
          scoreA: rowA.total,
          scoreB: rowB.total,
          placementA: rowA.placement,
          placementB: rowB.placement,
          rowA,
          rowB,
          game: g,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => new Date(b.playedAt).getTime() - new Date(a.playedAt).getTime());

    const chron = [...sharedMatches].reverse();
    let streakHolder: string | null = null;
    let streakLen = 0;
    let ties = 0;

    let biggestWinA = { margin: 0, gameId: "" };
    let biggestWinB = { margin: 0, gameId: "" };
    let marginSumA = 0;

    const sumA = { tr: 0, milestones: 0, awards: 0, greenery: 0, city: 0, cards: 0, total: 0 };
    const sumB = { tr: 0, milestones: 0, awards: 0, greenery: 0, city: 0, cards: 0, total: 0 };
    let attacksAtoB = 0;
    let attacksBtoA = 0;

    for (const m of chron) {
      const margin = m.scoreA - m.scoreB;
      marginSumA += margin;
      if (margin > biggestWinA.margin) biggestWinA = { margin, gameId: m.gameId };
      if (-margin > biggestWinB.margin) biggestWinB = { margin: -margin, gameId: m.gameId };

      if (m.placementA < m.placementB) {
        if (streakHolder === playerA) streakLen += 1;
        else {
          streakHolder = playerA;
          streakLen = 1;
        }
      } else if (m.placementB < m.placementA) {
        if (streakHolder === playerB) streakLen += 1;
        else {
          streakHolder = playerB;
          streakLen = 1;
        }
      } else {
        ties += 1;
      }

      sumA.tr += m.rowA.tr;
      sumA.milestones += m.rowA.milestones;
      sumA.awards += m.rowA.awards;
      sumA.greenery += m.rowA.greenery;
      sumA.city += m.rowA.city;
      sumA.cards += m.rowA.cards;
      sumA.total += m.rowA.total;

      sumB.tr += m.rowB.tr;
      sumB.milestones += m.rowB.milestones;
      sumB.awards += m.rowB.awards;
      sumB.greenery += m.rowB.greenery;
      sumB.city += m.rowB.city;
      sumB.cards += m.rowB.cards;
      sumB.total += m.rowB.total;

      if (m.game.log_summary) {
        for (const atk of m.game.log_summary.attacks) {
          if (
            atk.attacker.toLowerCase() === aLower &&
            atk.victim.toLowerCase() === bLower
          ) {
            attacksAtoB += 1;
          } else if (
            atk.attacker.toLowerCase() === bLower &&
            atk.victim.toLowerCase() === aLower
          ) {
            attacksBtoA += 1;
          }
        }
      }
    }

    const n = Math.max(1, sharedMatches.length);
    return {
      sharedMatches,
      ties,
      streakHolder,
      streakLen,
      avgMarginA: marginSumA / n,
      biggestWinA,
      biggestWinB,
      attacksAtoB,
      attacksBtoA,
      avgBreakdownA: {
        tr: sumA.tr / n,
        milestones: sumA.milestones / n,
        awards: sumA.awards / n,
        greenery: sumA.greenery / n,
        city: sumA.city / n,
        cards: sumA.cards / n,
        total: sumA.total / n,
      },
      avgBreakdownB: {
        tr: sumB.tr / n,
        milestones: sumB.milestones / n,
        awards: sumB.awards / n,
        greenery: sumB.greenery / n,
        city: sumB.city / n,
        cards: sumB.cards / n,
        total: sumB.total / n,
      },
    };
  }, [games, h2h, playerA, playerB]);

  if (players.length < 2) {
    return (
      <div className="rounded border border-line bg-panel p-8 text-center text-ink-soft">
        Upload at least one game with two or more players to unlock head-to-head rivalry analysis.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Player Pickers */}
      <div className="flex flex-wrap items-end gap-4 rounded border border-line bg-panel p-5">
        <div className="min-w-[180px] flex-1">
          <label htmlFor="compare-a" className="mb-1.5 block text-xs font-semibold text-muted">
            Player A
          </label>
          <select
            id="compare-a"
            value={playerA}
            onChange={(e) => updatePair(e.target.value, playerB)}
            className="field-input"
          >
            {players.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => updatePair(playerB, playerA)}
          aria-label="Swap players"
          className="inline-flex min-h-[44px] cursor-pointer items-center rounded border border-line bg-oxide px-4 py-2 text-sm font-semibold text-ink-soft transition-colors hover:border-accent hover:text-accent"
        >
          ⇄ Swap
        </button>

        <div className="min-w-[180px] flex-1">
          <label htmlFor="compare-b" className="mb-1.5 block text-xs font-semibold text-muted">
            Player B
          </label>
          <select
            id="compare-b"
            value={playerB}
            onChange={(e) => updatePair(playerA, e.target.value)}
            className="field-input"
          >
            {players.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {playerA === playerB ? (
        <div className="rounded border border-line bg-panel p-6 text-sm text-muted">
          Choose two different players above to compare their head-to-head rivalry.
        </div>
      ) : h2h && h2h.sharedGames === 0 ? (
        <div className="rounded border border-line bg-panel p-6 text-sm text-ink-soft">
          <strong>{playerA}</strong> and <strong>{playerB}</strong> have not played a recorded game
          together yet.
        </div>
      ) : h2h && rivalryDetails ? (
        <>
          {/* Headline Rivalry Stats */}
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded border border-line bg-panel p-5">
              <div className="text-xs font-semibold text-muted">Head-to-head finish record</div>
              <div className="num mt-2 text-[40px] leading-none text-ink">
                <span className="text-accent">{h2h.aAhead}</span> – {h2h.bAhead}
              </div>
              <div className="mt-1.5 text-xs text-ink-soft">
                {playerA} vs {playerB} across {h2h.sharedGames}{" "}
                {h2h.sharedGames === 1 ? "shared game" : "shared games"}
                {rivalryDetails.ties > 0 ? ` (${rivalryDetails.ties} ties)` : ""}
              </div>
            </div>

            <div className="rounded border border-line bg-panel p-5">
              <div className="text-xs font-semibold text-muted">Average VP margin</div>
              <div className="num mt-2 text-[40px] leading-none text-ink">
                {rivalryDetails.avgMarginA >= 0 ? "+" : ""}
                {rivalryDetails.avgMarginA.toFixed(1)} VP
              </div>
              <div className="mt-1.5 text-xs text-ink-soft">
                {rivalryDetails.avgMarginA >= 0
                  ? `${playerA} averages ${rivalryDetails.avgMarginA.toFixed(1)} more VP`
                  : `${playerB} averages ${Math.abs(rivalryDetails.avgMarginA).toFixed(1)} more VP`}
              </div>
            </div>

            <div className="rounded border border-line bg-panel p-5">
              <div className="text-xs font-semibold text-muted">Current H2H streak</div>
              <div className="num mt-2 text-[40px] leading-none text-vp-greenery">
                {rivalryDetails.streakHolder ? `${rivalryDetails.streakLen}W` : "—"}
              </div>
              <div className="mt-1.5 text-xs text-ink-soft">
                {rivalryDetails.streakHolder
                  ? `${rivalryDetails.streakHolder} has finished ahead in the last ${rivalryDetails.streakLen}`
                  : "Even matchup"}
              </div>
            </div>

            <div className="rounded border border-line bg-panel p-5">
              <div className="text-xs font-semibold text-muted">Elo comparison</div>
              <div className="num mt-2 text-[40px] leading-none text-ink">
                {entryA?.elo ?? 1500} <span className="text-muted">vs</span> {entryB?.elo ?? 1500}
              </div>
              <div className="mt-1.5 text-xs text-ink-soft">
                {entryA && entryB
                  ? entryA.elo === entryB.elo
                    ? "Tied in Elo"
                    : `${entryA.elo > entryB.elo ? playerA : playerB} leads by ${Math.abs(
                        entryA.elo - entryB.elo
                      )} Elo`
                  : ""}
              </div>
            </div>
          </section>

          {/* Side-by-side Hex VP Clusters in shared games */}
          <section className="rounded border border-line bg-panel p-6 sm:p-8 space-y-4">
            <div>
              <h2 className="num m-0 text-[34px] leading-none text-ink">
                Average VP breakdown in shared games
              </h2>
              <p className="mt-1 text-sm text-ink-soft">
                Comparing how {playerA} and {playerB} score when facing each other (1 hex = 5 VP).
              </p>
            </div>
            <HexClusterChart
              showLegend
              players={[
                {
                  name: playerA,
                  corporation: `${h2h.aWins} wins · ${rivalryDetails.avgBreakdownA.total.toFixed(1)} avg`,
                  totalVp: Math.round(rivalryDetails.avgBreakdownA.total),
                  vp: rivalryDetails.avgBreakdownA,
                },
                {
                  name: playerB,
                  corporation: `${h2h.bWins} wins · ${rivalryDetails.avgBreakdownB.total.toFixed(1)} avg`,
                  totalVp: Math.round(rivalryDetails.avgBreakdownB.total),
                  vp: rivalryDetails.avgBreakdownB,
                },
              ]}
            />
          </section>

          {/* Extra Rivalry Callouts (Biggest Wins & Take-That) */}
          {(rivalryDetails.biggestWinA.margin > 0 ||
            rivalryDetails.biggestWinB.margin > 0 ||
            rivalryDetails.attacksAtoB > 0 ||
            rivalryDetails.attacksBtoA > 0) && (
            <section className="grid gap-4 sm:grid-cols-3">
              <div className="rounded border border-line bg-panel p-4">
                <div className="text-xs font-semibold text-muted">{playerA} biggest margin</div>
                <div className="num mt-1 text-[30px] leading-none text-accent">
                  {rivalryDetails.biggestWinA.margin > 0
                    ? `+${rivalryDetails.biggestWinA.margin} VP`
                    : "—"}
                </div>
              </div>
              <div className="rounded border border-line bg-panel p-4">
                <div className="text-xs font-semibold text-muted">{playerB} biggest margin</div>
                <div className="num mt-1 text-[30px] leading-none text-accent">
                  {rivalryDetails.biggestWinB.margin > 0
                    ? `+${rivalryDetails.biggestWinB.margin} VP`
                    : "—"}
                </div>
              </div>
              <div className="rounded border border-line bg-panel p-4">
                <div className="text-xs font-semibold text-muted">Take-That attacks exchanged</div>
                <div className="num mt-1 text-[30px] leading-none text-ink">
                  {rivalryDetails.attacksAtoB} – {rivalryDetails.attacksBtoA}
                </div>
                <div className="mt-0.5 text-xs text-muted">
                  {playerA} → {playerB} vs {playerB} → {playerA} (from logs)
                </div>
              </div>
            </section>
          )}

          {/* Shared Games History */}
          <section className="space-y-3">
            <h2 className="num m-0 text-[34px] leading-none text-ink">Shared match history</h2>
            <div className="table-wrapper border border-line" tabIndex={0} role="region">
              <table className="data-table min-w-[600px]">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>{playerA}</th>
                    <th>{playerB}</th>
                    <th>Edge</th>
                    <th>Match winner</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rivalryDetails.sharedMatches.map((g) => {
                    const diff = g.scoreA - g.scoreB;
                    return (
                      <tr key={g.gameId}>
                        <td className="tabular-nums text-muted">{g.playedAt.slice(0, 10)}</td>
                        <td className="tabular-nums text-ink">
                          <strong className="num text-[22px] leading-none">{g.scoreA}</strong>{" "}
                          <span className="text-xs text-muted">(#{g.placementA})</span>
                        </td>
                        <td className="tabular-nums text-ink">
                          <strong className="num text-[22px] leading-none">{g.scoreB}</strong>{" "}
                          <span className="text-xs text-muted">(#{g.placementB})</span>
                        </td>
                        <td className="tabular-nums font-semibold text-accent">
                          {diff === 0
                            ? "Tied"
                            : diff > 0
                              ? `${playerA} +${diff}`
                              : `${playerB} +${Math.abs(diff)}`}
                        </td>
                        <td className="text-ink-soft">{g.winner}</td>
                        <td className="text-right">
                          <Link
                            href={`/games/${g.gameId}`}
                            className="font-semibold text-accent hover:underline"
                          >
                            Inspect
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
