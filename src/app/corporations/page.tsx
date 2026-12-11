import { PlayerCorpSynergyMatrix } from "@/components/PlayerCorpSynergyMatrix";
import { computeCorpStats } from "@/lib/analytics";
import { fetchAllGames } from "@/lib/data";
import { computePlayerCorpSynergy } from "@/lib/synergy";

export const dynamic = "force-dynamic";

export default async function CorporationsPage() {
  const { games } = await fetchAllGames();
  const corps = computeCorpStats(games);
  const synergy = computePlayerCorpSynergy(games);

  return (
    <div className="mx-auto max-w-[1360px] space-y-12 px-5 py-8 sm:px-14 sm:py-10">
      <div>
        <h1 className="num m-0 text-[52px] leading-[0.95] text-ink">Corporations</h1>
        <p className="mt-2 text-base text-ink-soft">
          Pick frequency, win rates, average scores, and player × corporation synergy across all
          recorded Terraforming Mars matches.
        </p>
      </div>

      <div className="table-wrapper" tabIndex={0} role="region" aria-label="Corporation statistics">
        <table className="data-table min-w-[600px]">
          <thead>
            <tr>
              <th>Corporation</th>
              <th>Games</th>
              <th>Wins</th>
              <th>Win rate</th>
              <th>Avg VP</th>
              <th>Best VP</th>
            </tr>
          </thead>
          <tbody>
            {corps.map((c) => (
              <tr key={c.corporation}>
                <th scope="row">{c.corporation}</th>
                <td className="tabular-nums text-ink">{c.games}</td>
                <td className="tabular-nums text-ink">{c.wins}</td>
                <td className="tabular-nums text-ink">{Math.round(c.winRate * 100)}%</td>
                <td className="tabular-nums font-semibold text-accent">{c.avgScore.toFixed(1)}</td>
                <td className="num text-[24px] leading-none text-ink">{c.bestScore}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <PlayerCorpSynergyMatrix data={synergy} />
    </div>
  );
}
