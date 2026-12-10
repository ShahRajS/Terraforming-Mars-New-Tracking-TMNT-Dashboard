import type { GlobalAttackStats } from "@/lib/extended-analytics";

export interface TakeThatLeaderboardProps {
  stats: GlobalAttackStats;
}

export function TakeThatLeaderboard({ stats }: TakeThatLeaderboardProps) {
  return (
    <section className="space-y-6" aria-labelledby="take-that-heading">
      <div>
        <h2 id="take-that-heading" className="num m-0 text-[36px] leading-none text-ink">
          Take-That Hall of Shame
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          Direct plant destruction, M€ theft, and resource removal aggregated across{" "}
          <span className="tabular-nums font-semibold text-ink">{stats.gamesWithLogs}</span>{" "}
          {stats.gamesWithLogs === 1 ? "logged game" : "logged games"}.
        </p>
      </div>

      {/* Headline destruction totals */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded border border-line bg-panel p-4">
          <div className="num text-[38px] leading-none text-accent">{stats.totalAttacks}</div>
          <div className="mt-1 text-sm text-muted">total attacks</div>
        </div>
        <div className="rounded border border-line bg-panel p-4">
          <div className="num text-[38px] leading-none" style={{ color: "var(--vp-greenery)" }}>
            {stats.totalPlantsDestroyed}
          </div>
          <div className="mt-1 text-sm text-muted">plants destroyed</div>
        </div>
        <div className="rounded border border-line bg-panel p-4">
          <div className="num text-[38px] leading-none" style={{ color: "var(--vp-awards)" }}>
            {stats.totalMcDestroyed}
          </div>
          <div className="mt-1 text-sm text-muted">M€ stolen / destroyed</div>
        </div>
        <div className="rounded border border-line bg-panel p-4">
          <div className="num text-[38px] leading-none text-ink">{stats.totalOtherDestroyed}</div>
          <div className="mt-1 text-sm text-muted">other resources hit</div>
        </div>
      </div>

      {stats.totalAttacks === 0 ? (
        <div className="rounded border border-line bg-panel p-6 text-sm text-muted">
          No take-that attacks recorded yet. Upload a full .txt game log to populate the Hall of
          Shame.
        </div>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Top Attackers */}
            <div className="space-y-3">
              <h3 className="num m-0 text-[26px] leading-none text-ink">Top attackers</h3>
              <div
                className="table-wrapper border border-line"
                tabIndex={0}
                role="region"
                aria-label="Top attackers"
              >
                <table className="data-table min-w-[480px]">
                  <thead>
                    <tr>
                      <th>Player</th>
                      <th>Attacks</th>
                      <th>Plants</th>
                      <th>M€</th>
                      <th>Other</th>
                      <th>Top target</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.attackers.map((a) => (
                      <tr key={a.player}>
                        <th scope="row">{a.player}</th>
                        <td className="num text-[22px] leading-none text-accent">
                          {a.attacksDealt}
                        </td>
                        <td
                          className="tabular-nums font-semibold"
                          style={{ color: "var(--vp-greenery)" }}
                        >
                          {a.plantsDestroyed}
                        </td>
                        <td
                          className="tabular-nums font-semibold"
                          style={{ color: "var(--vp-awards)" }}
                        >
                          {a.mcDestroyed}
                        </td>
                        <td className="tabular-nums text-ink-soft">{a.otherDestroyed}</td>
                        <td className="text-ink-soft">{a.topVictim ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Most-Targeted Victims */}
            <div className="space-y-3">
              <h3 className="num m-0 text-[26px] leading-none text-ink">Most-targeted victims</h3>
              <div
                className="table-wrapper border border-line"
                tabIndex={0}
                role="region"
                aria-label="Most-targeted victims"
              >
                <table className="data-table min-w-[480px]">
                  <thead>
                    <tr>
                      <th>Player</th>
                      <th>Hits taken</th>
                      <th>Plants lost</th>
                      <th>M€ lost</th>
                      <th>Other</th>
                      <th>Nemesis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.victims.map((v) => (
                      <tr key={v.player}>
                        <th scope="row">{v.player}</th>
                        <td className="num text-[22px] leading-none text-ink">
                          {v.attacksReceived}
                        </td>
                        <td
                          className="tabular-nums font-semibold"
                          style={{ color: "var(--vp-greenery)" }}
                        >
                          {v.plantsLost}
                        </td>
                        <td
                          className="tabular-nums font-semibold"
                          style={{ color: "var(--vp-awards)" }}
                        >
                          {v.mcLost}
                        </td>
                        <td className="tabular-nums text-ink-soft">{v.otherLost}</td>
                        <td className="font-semibold text-accent">{v.topAttacker ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Top Rivalry Pairs */}
          {stats.rivalries.length > 0 && (
            <div className="space-y-3">
              <h3 className="num m-0 text-[26px] leading-none text-ink">Top rivalry pairs</h3>
              <div
                className="table-wrapper border border-line"
                tabIndex={0}
                role="region"
                aria-label="Top attack rivalry pairs"
              >
                <table className="data-table min-w-[560px]">
                  <thead>
                    <tr>
                      <th>Rivalry</th>
                      <th>Total attacks</th>
                      <th>Breakdown</th>
                      <th>Plants</th>
                      <th>M€</th>
                      <th>Total resources</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.rivalries.map((r) => (
                      <tr key={`${r.playerA}-${r.playerB}`}>
                        <th scope="row">
                          <span>{r.playerA}</span>
                          <span className="mx-2 text-muted">↔</span>
                          <span>{r.playerB}</span>
                        </th>
                        <td className="num text-[22px] leading-none text-accent">
                          {r.totalAttacks}
                        </td>
                        <td className="tabular-nums text-sm text-ink-soft">
                          {r.playerA} → {r.aToB} / {r.playerB} → {r.bToA}
                        </td>
                        <td
                          className="tabular-nums font-semibold"
                          style={{ color: "var(--vp-greenery)" }}
                        >
                          {r.plantsAmount}
                        </td>
                        <td
                          className="tabular-nums font-semibold"
                          style={{ color: "var(--vp-awards)" }}
                        >
                          {r.mcAmount}
                        </td>
                        <td className="tabular-nums text-ink">{r.totalAmount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
