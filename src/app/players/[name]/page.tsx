import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trophy } from "lucide-react";
import { PlayerTrendChart } from "@/components/Charts";
import { HexStatTile } from "@/components/HexTile";
import { computeCorpStats, computeLeaderboard } from "@/lib/analytics";
import { fetchAllGames } from "@/lib/data";
import { formatSeconds } from "@/lib/extractor";

export const dynamic = "force-dynamic";

export default async function PlayerProfilePage({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const { name: rawName } = await params;
  const playerName = decodeURIComponent(rawName);
  const { games } = await fetchAllGames();
  const leaderboard = computeLeaderboard(games);
  const entry = leaderboard.find(
    (e) => e.name.toLowerCase() === playerName.toLowerCase()
  );

  if (!entry) notFound();

  const playerGames = games
    .filter((g) =>
      g.players.some((p) => p.player_name.toLowerCase() === entry.name.toLowerCase())
    )
    .sort((a, b) => new Date(a.played_at).getTime() - new Date(b.played_at).getTime());

  const trendPoints = playerGames.map((g, idx) => {
    const row = g.players.find(
      (p) => p.player_name.toLowerCase() === entry.name.toLowerCase()
    )!;
    return {
      label: `G${idx + 1} (${g.played_at.slice(5, 10)})`,
      score: row.total,
      placement: row.placement,
      corp: row.corporation,
    };
  });

  const corps = computeCorpStats(games, entry.name);

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/players"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-orange-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Players
        </Link>
        <div className="mt-2 flex flex-wrap items-baseline gap-4">
          <h1 className="text-3xl font-bold text-white">{entry.name}</h1>
          <span className="rounded-lg bg-amber-500/15 px-3 py-1 font-mono text-sm font-semibold text-amber-300">
            Elo {entry.elo}
          </span>
        </div>
      </div>

      <section className="flex flex-wrap items-center justify-center gap-4 lg:justify-between py-1">
        <HexStatTile
          size="sm"
          tone="gold"
          label="Record"
          value={`${entry.wins}W–${entry.games - entry.wins}L`}
          sublabel={`${Math.round(entry.winRate * 100)}% win rate`}
        />
        <HexStatTile
          size="sm"
          tone="mars"
          label="Avg Score"
          value={entry.avgScore.toFixed(1)}
          sublabel={`Best: ${entry.bestScore} VP`}
        />
        <HexStatTile
          size="sm"
          tone="greenery"
          label="Avg Place"
          value={entry.avgPlacement.toFixed(2)}
          sublabel={`${entry.games} games`}
        />
        <HexStatTile
          size="sm"
          tone="ocean"
          label="Avg TR / Cards"
          value={`${entry.avgTr.toFixed(0)}/${entry.avgCards.toFixed(0)}`}
          sublabel="VP per game"
        />
        <HexStatTile
          size="sm"
          tone="city"
          label="Avg Time"
          value={formatSeconds(entry.avgTimeSeconds)}
          sublabel="Timed games"
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#111827] p-5">
          <h2 className="text-lg font-semibold text-white mb-3">Score Trend</h2>
          <PlayerTrendChart points={trendPoints} />
        </section>

        <section className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#111827] p-5">
          <h2 className="text-lg font-semibold text-white mb-3">Corporations Played</h2>
          <div className="space-y-2">
            {corps.map((c) => (
              <div
                key={c.corporation}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0d1424] px-3.5 py-2.5 text-sm"
              >
                <div>
                  <p className="font-medium text-white">{c.corporation}</p>
                  <p className="text-xs text-slate-400">
                    {c.games}G · {c.wins}W ({Math.round(c.winRate * 100)}%)
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold text-orange-300 tabular-nums">
                  {c.avgScore.toFixed(1)} avg
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">Game History</h2>
        <div className="table-wrapper" tabIndex={0} role="region" aria-label="Player game history">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Place</th>
                <th>Corporation</th>
                <th>TR</th>
                <th>M+A</th>
                <th>Board</th>
                <th>Cards</th>
                <th>Total</th>
                <th>Report</th>
              </tr>
            </thead>
            <tbody>
              {[...playerGames].reverse().map((g) => {
                const row = g.players.find(
                  (p) => p.player_name.toLowerCase() === entry.name.toLowerCase()
                )!;
                return (
                  <tr key={g.id}>
                    <td className="font-mono text-xs text-slate-400">{g.played_at.slice(0, 10)}</td>
                    <th scope="row">
                      <span
                        className={`inline-flex items-center gap-1 font-mono ${
                          row.placement === 1 ? "text-amber-300" : "text-slate-300"
                        }`}
                      >
                        {row.placement === 1 && <Trophy className="h-3.5 w-3.5" />}#{row.placement}
                      </span>
                    </th>
                    <td className="text-slate-200">{row.corporation || "—"}</td>
                    <td className="font-mono tabular-nums text-orange-300">{row.tr}</td>
                    <td className="font-mono tabular-nums text-amber-300">
                      {row.milestones + row.awards}
                    </td>
                    <td className="font-mono tabular-nums text-emerald-300">
                      {row.greenery + row.city}
                    </td>
                    <td className="font-mono tabular-nums text-blue-300">{row.cards}</td>
                    <td className="font-mono font-bold text-white tabular-nums">{row.total}</td>
                    <td>
                      <Link
                        href={`/games/${g.id}`}
                        className="text-xs font-semibold text-orange-400 hover:text-orange-300"
                      >
                        View →
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
