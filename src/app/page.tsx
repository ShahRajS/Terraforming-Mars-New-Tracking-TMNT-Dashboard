import Link from "next/link";
import {
  ArrowRight,
  Award,
  FileText,
  Gamepad2,
  Layers,
  Trophy,
  Upload,
  Users,
} from "lucide-react";
import { VpBreakdownChart } from "@/components/Charts";
import { LeaderboardTable } from "@/components/LeaderboardTable";
import { computeLeaderboard, computeRecords } from "@/lib/analytics";
import { fetchAllGames } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { games } = await fetchAllGames();
  const leaderboard = computeLeaderboard(games);
  const records = computeRecords(games);

  const totalGames = games.length;
  const activePlayers = leaderboard.length;
  const avgGens =
    totalGames > 0
      ? (games.reduce((acc, g) => acc + g.generations, 0) / totalGames).toFixed(1)
      : "—";
  const highScore = records.find((r) => r.label === "Highest Score");

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-orange-400">
            Terraforming Mars Telemetry
          </p>
          <h1 className="mt-1 text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Mars Ledger Dashboard
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
            Public standings, Elo ratings, VP breakdowns, and full card-by-card log analytics for{" "}
            <span className="font-mono text-slate-300">terraforming-mars.herokuapp.com</span>.
          </p>
        </div>
        <Link
          href="/upload"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-500"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          Upload Screenshot &amp; Log
        </Link>
      </section>

      {/* KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Key metrics">
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Games Recorded</span>
            <Gamepad2 className="h-4 w-4 text-orange-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">{totalGames}</p>
          <p className="mt-1 text-xs text-slate-400">
            {games.filter((g) => g.log_summary).length} with full .txt game logs
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Tracked Players</span>
            <Users className="h-4 w-4 text-blue-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
            {activePlayers}
          </p>
          <p className="mt-1 text-xs text-slate-400">Aliases merged automatically</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Avg Generations</span>
            <Layers className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">{avgGens}</p>
          <p className="mt-1 text-xs text-slate-400">Across all archived games</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>All-Time High Score</span>
            <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-amber-300 tabular-nums">
            {highScore ? highScore.value : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {highScore ? `Set by ${highScore.player}` : "Upload your first game"}
          </p>
        </div>
      </section>

      {/* Main Analytics Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="leaderboard-heading" className="text-lg font-semibold text-white">
              Player Leaderboard
            </h2>
            <Link
              href="/players"
              className="inline-flex items-center gap-1 text-xs font-medium text-orange-400 hover:text-orange-300"
            >
              Compare H2H <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <LeaderboardTable entries={leaderboard} />
        </section>

        <section className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#111827] p-5">
          <h2 className="text-lg font-semibold text-white">Avg VP Source Breakdown</h2>
          <p className="mt-0.5 mb-4 text-xs text-slate-400">
            Where each player earns their points (TR, Milestones, Awards, Greenery, City, Cards)
          </p>
          <VpBreakdownChart entries={leaderboard} />
        </section>
      </div>

      {/* All-Time Records */}
      {records.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Award className="h-5 w-5 text-amber-400" aria-hidden="true" />
            Hall of Records
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {records.map((rec) => (
              <Link
                key={rec.label}
                href={`/games/${rec.gameId}`}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#111827] p-4 transition-colors hover:border-orange-500/40 hover:bg-[#151e30]"
              >
                <div>
                  <p className="text-xs font-medium text-slate-400">{rec.label}</p>
                  <p className="mt-0.5 text-sm font-semibold text-white">{rec.player}</p>
                </div>
                <div className="text-right">
                  <span className="font-mono text-xl font-bold text-orange-400 tabular-nums">
                    {rec.value}
                  </span>
                  <span className="ml-1 text-xs text-slate-400">{rec.unit}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Recent Games */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Recent Games</h2>
          <Link
            href="/games"
            className="inline-flex items-center gap-1 text-xs font-medium text-orange-400 hover:text-orange-300"
          >
            View all games <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {games.slice(0, 6).map((g) => (
            <Link
              key={g.id}
              href={`/games/${g.id}`}
              className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-[#111827] p-5 transition-colors hover:border-orange-500/50 hover:bg-[#151e30]"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-mono">{g.played_at.slice(0, 10)}</span>
                  <div className="flex items-center gap-1.5">
                    {g.log_summary && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 px-2 py-0.5 text-[11px] font-medium text-blue-300">
                        <FileText className="h-3 w-3" />
                        Full Log
                      </span>
                    )}
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                      {g.generations} gens
                    </span>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5">
                  {g.players.map((p) => (
                    <div
                      key={p.player_name}
                      className="flex items-center justify-between text-sm"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`font-mono text-xs w-5 ${
                            p.placement === 1 ? "text-amber-400 font-bold" : "text-slate-500"
                          }`}
                        >
                          #{p.placement}
                        </span>
                        <span className="truncate font-medium text-slate-100">{p.player_name}</span>
                        <span className="truncate text-xs text-slate-400">{p.corporation}</span>
                      </div>
                      <span className="font-mono font-semibold text-white tabular-nums">
                        {p.total}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs text-slate-400">
                <span>Winner: {g.winner_name}</span>
                <span className="font-medium text-orange-400 group-hover:translate-x-0.5 transition-transform">
                  Inspect →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
