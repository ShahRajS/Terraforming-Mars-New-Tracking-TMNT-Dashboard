import Link from "next/link";
import { FileText, Trophy, Upload } from "lucide-react";
import { fetchAllGames } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function GamesPage() {
  const { games } = await fetchAllGames();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">Game Archive</h1>
          <p className="mt-1 text-sm text-slate-400">
            Every uploaded Terraforming Mars match, standings breakdown, and optional full game log.
          </p>
        </div>
        <Link
          href="/upload"
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-500"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          Upload Game
        </Link>
      </div>

      {games.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#111827] p-12 text-center">
          <p className="text-slate-300">No games uploaded yet.</p>
          <Link
            href="/upload"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-500"
          >
            Upload the first game
          </Link>
        </div>
      ) : (
        <div className="table-wrapper" tabIndex={0} role="region" aria-label="Games archive table">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Winner</th>
                <th>Gens</th>
                <th>Standings</th>
                <th>Log</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {games.map((g) => (
                <tr key={g.id}>
                  <td className="font-mono text-xs text-slate-400 tabular-nums">
                    {g.played_at.slice(0, 10)}
                  </td>
                  <th scope="row">
                    <span className="inline-flex items-center gap-1.5 text-amber-300">
                      <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                      {g.winner_name}
                    </span>
                  </th>
                  <td className="font-mono tabular-nums text-slate-300">{g.generations}</td>
                  <td>
                    <div className="flex flex-wrap gap-2">
                      {g.players.map((p) => (
                        <span
                          key={p.player_name}
                          className="inline-flex items-center gap-1 rounded-md bg-slate-800/80 px-2 py-0.5 text-xs text-slate-200"
                        >
                          <span className="font-medium">{p.player_name}</span>
                          <span className="text-slate-400">({p.corporation || "?"})</span>
                          <span className="font-mono font-semibold text-orange-300 tabular-nums">
                            {p.total}
                          </span>
                        </span>
                      ))}
                    </div>
                  </td>
                  <td>
                    {g.log_summary ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 px-2.5 py-0.5 text-xs font-medium text-blue-300">
                        <FileText className="h-3 w-3" />
                        Parsed ({g.log_summary.cardPlays.length} cards)
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">Screenshot only</span>
                    )}
                  </td>
                  <td>
                    <Link
                      href={`/games/${g.id}`}
                      className="text-xs font-semibold text-orange-400 hover:text-orange-300"
                    >
                      View report →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
