import { Building2 } from "lucide-react";
import { computeCorpStats } from "@/lib/analytics";
import { fetchAllGames } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function CorporationsPage() {
  const { games } = await fetchAllGames();
  const corps = computeCorpStats(games);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2.5 text-2xl sm:text-3xl font-bold tracking-tight text-white">
          <Building2 className="h-7 w-7 text-orange-400" aria-hidden="true" />
          Corporation Meta
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Pick frequency, win rates, and average scores across all recorded Terraforming Mars
          corporations.
        </p>
      </div>

      <div className="table-wrapper" tabIndex={0} role="region" aria-label="Corporation statistics">
        <table className="data-table">
          <thead>
            <tr>
              <th>Corporation</th>
              <th>Games</th>
              <th>Wins</th>
              <th>Win %</th>
              <th>Avg VP</th>
              <th>Best VP</th>
            </tr>
          </thead>
          <tbody>
            {corps.map((c) => (
              <tr key={c.corporation}>
                <th scope="row">{c.corporation}</th>
                <td className="font-mono tabular-nums text-slate-300">{c.games}</td>
                <td className="font-mono tabular-nums text-emerald-400">{c.wins}</td>
                <td className="font-mono tabular-nums text-slate-200">
                  {Math.round(c.winRate * 100)}%
                </td>
                <td className="font-mono tabular-nums text-orange-300">{c.avgScore.toFixed(1)}</td>
                <td className="font-mono tabular-nums text-slate-300">{c.bestScore}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
