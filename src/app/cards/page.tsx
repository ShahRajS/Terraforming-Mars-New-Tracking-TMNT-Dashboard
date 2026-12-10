import { TakeThatLeaderboard } from "@/components/TakeThatLeaderboard";
import { fetchAllGames } from "@/lib/data";
import {
  computeCardStats,
  computeGlobalAttackStats,
  computeMilestoneAwardStats,
  computePreludeStats,
} from "@/lib/extended-analytics";

export const dynamic = "force-dynamic";

export default async function CardsMetaPage() {
  const { games } = await fetchAllGames();
  const cardStats = computeCardStats(games);
  const preludeStats = computePreludeStats(games);
  const { milestones, awards } = computeMilestoneAwardStats(games);
  const attackStats = computeGlobalAttackStats(games);

  const totalCardPlays = cardStats.reduce((sum, c) => sum + c.plays, 0);
  const mostPlayedCards = cardStats.slice(0, 10);
  const highestWinRateCards = [...cardStats]
    .sort(
      (a, b) =>
        b.winRate - a.winRate ||
        b.plays - a.plays ||
        b.avgScore - a.avgScore ||
        a.card.localeCompare(b.card)
    )
    .slice(0, 10);

  return (
    <div className="mx-auto max-w-[1360px] space-y-12 px-5 py-8 sm:px-14 sm:py-10">
      {/* Page Header */}
      <header className="space-y-4">
        <div>
          <h1 className="num m-0 text-[52px] leading-[0.95] text-ink">
            Card Meta &amp; Log Analytics
          </h1>
          <p className="mt-2 max-w-[680px] text-base text-ink-soft">
            Project card win rates, Prelude picks, Milestone &amp; Award timing, and the global
            Take-That Hall of Shame aggregated from full Terraforming Mars game logs.
          </p>
        </div>

        <div className="flex flex-wrap gap-x-8 gap-y-4 pt-2">
          <div>
            <div className="num text-[38px] leading-none text-ink">
              {attackStats.gamesWithLogs}
            </div>
            <div className="text-sm text-muted">logged games</div>
          </div>
          <div>
            <div className="num text-[38px] leading-none text-ink">{cardStats.length}</div>
            <div className="text-sm text-muted">unique project cards</div>
          </div>
          <div>
            <div className="num text-[38px] leading-none text-ink">{totalCardPlays}</div>
            <div className="text-sm text-muted">total cards played</div>
          </div>
          <div>
            <div className="num text-[38px] leading-none text-ink">{preludeStats.length}</div>
            <div className="text-sm text-muted">unique preludes</div>
          </div>
        </div>
      </header>

      {/* Card Meta & Win-Rate Explorer */}
      <section className="space-y-6" aria-labelledby="card-meta-heading">
        <div>
          <h2 id="card-meta-heading" className="num m-0 text-[36px] leading-none text-ink">
            Card Meta &amp; Win-Rate Explorer
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            Most frequently played project cards alongside the highest win-rate cards across
            logged games.
          </p>
        </div>

        {cardStats.length === 0 ? (
          <div className="rounded border border-line bg-panel p-6 text-sm text-muted">
            No project card plays recorded yet. Upload a full .txt game log to unlock card meta
            analytics.
          </div>
        ) : (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Most Played Cards */}
              <div className="space-y-3">
                <h3 className="num m-0 text-[26px] leading-none text-ink">Most played cards</h3>
                <div
                  className="table-wrapper border border-line"
                  tabIndex={0}
                  role="region"
                  aria-label="Most played project cards"
                >
                  <table className="data-table min-w-[480px]">
                    <thead>
                      <tr>
                        <th>Card</th>
                        <th>Plays</th>
                        <th>Win rate</th>
                        <th>Avg gen</th>
                        <th>Avg VP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mostPlayedCards.map((c) => (
                        <tr key={c.card}>
                          <th scope="row">{c.card}</th>
                          <td className="num text-[22px] leading-none text-accent">{c.plays}</td>
                          <td className="tabular-nums text-ink">
                            {Math.round(c.winRate * 100)}%
                          </td>
                          <td className="tabular-nums text-ink-soft">
                            Gen {c.avgGeneration.toFixed(1)}
                          </td>
                          <td className="tabular-nums font-semibold text-ink">
                            {c.avgScore.toFixed(1)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Highest Win-Rate Cards */}
              <div className="space-y-3">
                <h3 className="num m-0 text-[26px] leading-none text-ink">
                  Highest win-rate cards
                </h3>
                <div
                  className="table-wrapper border border-line"
                  tabIndex={0}
                  role="region"
                  aria-label="Highest win-rate project cards"
                >
                  <table className="data-table min-w-[480px]">
                    <thead>
                      <tr>
                        <th>Card</th>
                        <th>Win rate</th>
                        <th>Wins / Plays</th>
                        <th>Avg gen</th>
                        <th>Avg VP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {highestWinRateCards.map((c) => (
                        <tr key={c.card}>
                          <th scope="row">{c.card}</th>
                          <td className="num text-[22px] leading-none text-accent">
                            {Math.round(c.winRate * 100)}%
                          </td>
                          <td className="tabular-nums text-ink">
                            {c.wins} / {c.plays}
                          </td>
                          <td className="tabular-nums text-ink-soft">
                            Gen {c.avgGeneration.toFixed(1)}
                          </td>
                          <td className="tabular-nums font-semibold text-ink">
                            {c.avgScore.toFixed(1)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Full Project Card Explorer Table */}
            <div className="space-y-3">
              <h3 className="num m-0 text-[26px] leading-none text-ink">
                All logged project cards ({cardStats.length})
              </h3>
              <div
                className="table-wrapper max-h-[420px] border border-line"
                tabIndex={0}
                role="region"
                aria-label="All logged project cards"
              >
                <table className="data-table min-w-[680px]">
                  <thead>
                    <tr>
                      <th>Card</th>
                      <th>Plays</th>
                      <th>Wins</th>
                      <th>Win rate</th>
                      <th>Avg gen</th>
                      <th>Avg M€ spent</th>
                      <th>Avg player VP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cardStats.map((c) => (
                      <tr key={c.card}>
                        <th scope="row">{c.card}</th>
                        <td className="tabular-nums text-ink">{c.plays}</td>
                        <td className="tabular-nums text-ink">{c.wins}</td>
                        <td className="tabular-nums font-semibold text-accent">
                          {Math.round(c.winRate * 100)}%
                        </td>
                        <td className="tabular-nums text-ink-soft">
                          Gen {c.avgGeneration.toFixed(1)}
                        </td>
                        <td className="tabular-nums text-ink-soft">
                          {c.avgMcSpent.toFixed(1)} M€
                        </td>
                        <td className="tabular-nums text-ink">{c.avgScore.toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Prelude Meta */}
      <section className="space-y-4" aria-labelledby="prelude-meta-heading">
        <div>
          <h2 id="prelude-meta-heading" className="num m-0 text-[36px] leading-none text-ink">
            Prelude Meta
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            Pick frequency, win rate, and final VP performance for every Prelude card drafted in
            logged games.
          </p>
        </div>

        {preludeStats.length === 0 ? (
          <div className="rounded border border-line bg-panel p-6 text-sm text-muted">
            No Prelude picks recorded yet.
          </div>
        ) : (
          <div
            className="table-wrapper border border-line"
            tabIndex={0}
            role="region"
            aria-label="Prelude meta statistics"
          >
            <table className="data-table min-w-[600px]">
              <thead>
                <tr>
                  <th>Prelude</th>
                  <th>Picks</th>
                  <th>Wins</th>
                  <th>Win rate</th>
                  <th>Avg VP</th>
                  <th>Best VP</th>
                </tr>
              </thead>
              <tbody>
                {preludeStats.map((p) => (
                  <tr key={p.prelude}>
                    <th scope="row">{p.prelude}</th>
                    <td className="tabular-nums text-ink">{p.games}</td>
                    <td className="tabular-nums text-ink">{p.wins}</td>
                    <td className="tabular-nums font-semibold text-accent">
                      {Math.round(p.winRate * 100)}%
                    </td>
                    <td className="tabular-nums text-ink">{p.avgScore.toFixed(1)}</td>
                    <td className="num text-[22px] leading-none text-ink">{p.bestScore}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Milestone & Award Meta */}
      <section className="space-y-4" aria-labelledby="ma-meta-heading">
        <div>
          <h2 id="ma-meta-heading" className="num m-0 text-[36px] leading-none text-ink">
            Milestones &amp; Awards Timing
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            Win rate and average claim/funding generation across all recorded Milestones and Awards.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Milestones */}
          <div className="space-y-3">
            <h3
              className="num m-0 text-[26px] leading-none"
              style={{ color: "var(--vp-milestones)" }}
            >
              Milestones ({milestones.length})
            </h3>
            {milestones.length === 0 ? (
              <div className="rounded border border-line bg-panel p-5 text-sm text-muted">
                No milestones logged yet.
              </div>
            ) : (
              <div
                className="table-wrapper border border-line"
                tabIndex={0}
                role="region"
                aria-label="Milestone statistics"
              >
                <table className="data-table min-w-[480px]">
                  <thead>
                    <tr>
                      <th>Milestone</th>
                      <th>Claims</th>
                      <th>Win rate</th>
                      <th>Avg claim gen</th>
                      <th>Gen range</th>
                    </tr>
                  </thead>
                  <tbody>
                    {milestones.map((m) => (
                      <tr key={m.name}>
                        <th scope="row">{m.name}</th>
                        <td className="tabular-nums text-ink">{m.claims}</td>
                        <td className="tabular-nums font-semibold text-accent">
                          {Math.round(m.winRate * 100)}%
                        </td>
                        <td className="num text-[22px] leading-none text-ink">
                          Gen {m.avgClaimGen.toFixed(1)}
                        </td>
                        <td className="tabular-nums text-sm text-muted">
                          {m.earliestGen === m.latestGen
                            ? `Gen ${m.earliestGen}`
                            : `Gen ${m.earliestGen}–${m.latestGen}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Awards */}
          <div className="space-y-3">
            <h3
              className="num m-0 text-[26px] leading-none"
              style={{ color: "var(--vp-awards)" }}
            >
              Awards ({awards.length})
            </h3>
            {awards.length === 0 ? (
              <div className="rounded border border-line bg-panel p-5 text-sm text-muted">
                No awards logged yet.
              </div>
            ) : (
              <div
                className="table-wrapper border border-line"
                tabIndex={0}
                role="region"
                aria-label="Award statistics"
              >
                <table className="data-table min-w-[480px]">
                  <thead>
                    <tr>
                      <th>Award</th>
                      <th>Funded</th>
                      <th>Funder win rate</th>
                      <th>Avg fund gen</th>
                      <th>Gen range</th>
                    </tr>
                  </thead>
                  <tbody>
                    {awards.map((a) => (
                      <tr key={a.name}>
                        <th scope="row">{a.name}</th>
                        <td className="tabular-nums text-ink">{a.fundings}</td>
                        <td className="tabular-nums font-semibold text-accent">
                          {Math.round(a.winRate * 100)}%
                        </td>
                        <td className="num text-[22px] leading-none text-ink">
                          Gen {a.avgFundGen.toFixed(1)}
                        </td>
                        <td className="tabular-nums text-sm text-muted">
                          {a.earliestGen === a.latestGen
                            ? `Gen ${a.earliestGen}`
                            : `Gen ${a.earliestGen}–${a.latestGen}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Global Take-That Hall of Shame */}
      <TakeThatLeaderboard stats={attackStats} />
    </div>
  );
}
