import Link from "next/link";
import type { PlayerCorpSynergyMatrixData } from "@/lib/synergy";

interface PlayerCorpSynergyMatrixProps {
  data: PlayerCorpSynergyMatrixData;
}

function cellTone(winRate: number, games: number, wins: number): string {
  if (wins === 0 && games >= 2) {
    return "border-[#A43B2E]/60 bg-[#A43B2E]/15 text-[#F4B4A8]";
  }
  if (winRate >= 0.6) {
    return "border-vp-greenery/60 bg-vp-greenery/15 text-vp-greenery";
  }
  if (winRate > 0) {
    return "border-vp-awards/50 bg-vp-awards/10 text-vp-awards";
  }
  return "border-line bg-oxide text-muted";
}

export function PlayerCorpSynergyMatrix({ data }: PlayerCorpSynergyMatrixProps) {
  if (data.players.length === 0 || data.corporations.length === 0) {
    return null;
  }

  const displayedCorps = data.corporations.slice(0, 14);

  return (
    <section className="space-y-6" aria-labelledby="synergy-heading">
      <div>
        <h2 id="synergy-heading" className="num m-0 text-[36px] leading-none text-ink">
          Player × Corporation Synergy
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          Signature corporations (highest win rate) and cursed corporations (0% win rate across 2+
          games) for every player.
        </p>
      </div>

      {/* Signature & Cursed summary row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.profiles.map((profile) => (
          <div
            key={profile.player}
            className="rounded border border-line bg-panel p-4 space-y-2.5"
          >
            <Link
              href={`/players/${encodeURIComponent(profile.player)}`}
              className="num inline-block text-[26px] leading-none text-ink transition-colors hover:text-accent"
            >
              {profile.player}
            </Link>
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted">Signature corp</span>
                {profile.signatureCorp ? (
                  <span className="font-semibold text-vp-greenery">
                    {profile.signatureCorp.corporation}{" "}
                    <span className="tabular-nums text-xs text-ink-soft">
                      ({profile.signatureCorp.wins}/{profile.signatureCorp.games},{" "}
                      {profile.signatureCorp.avgVp.toFixed(0)} avg)
                    </span>
                  </span>
                ) : (
                  <span className="text-xs text-muted">—</span>
                )}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted">Cursed corp</span>
                {profile.cursedCorp ? (
                  <span className="font-semibold text-[#F4B4A8]">
                    {profile.cursedCorp.corporation}{" "}
                    <span className="tabular-nums text-xs text-ink-soft">
                      (0/{profile.cursedCorp.games}, {profile.cursedCorp.avgVp.toFixed(0)} avg)
                    </span>
                  </span>
                ) : (
                  <span className="text-xs text-muted">None yet</span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Scrollable Matrix */}
      <div
        className="table-wrapper border border-line"
        tabIndex={0}
        role="region"
        aria-label="Player by corporation win rate matrix"
      >
        <table className="data-table min-w-[680px]">
          <thead>
            <tr>
              <th>Player</th>
              {displayedCorps.map((corp) => (
                <th key={corp} className="text-center">
                  {corp}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.players.map((player) => (
              <tr key={player}>
                <th scope="row">
                  <Link
                    href={`/players/${encodeURIComponent(player)}`}
                    className="font-semibold text-ink transition-colors hover:text-accent"
                  >
                    {player}
                  </Link>
                </th>
                {displayedCorps.map((corp) => {
                  const cell = data.lookup[player]?.[corp];
                  if (!cell) {
                    return (
                      <td key={corp} className="text-center text-muted/40">
                        ·
                      </td>
                    );
                  }
                  const pct = Math.round(cell.winRate * 100);
                  return (
                    <td key={corp} className="text-center">
                      <span
                        title={`${player} on ${corp}: ${cell.wins}W/${cell.games}G (${pct}%), avg ${cell.avgVp.toFixed(1)} VP`}
                        className={`inline-flex flex-col items-center rounded border px-2 py-1 text-xs leading-tight tabular-nums ${cellTone(
                          cell.winRate,
                          cell.games,
                          cell.wins
                        )}`}
                      >
                        <strong className="font-semibold">{pct}%</strong>
                        <span className="text-[11px] opacity-85">
                          {cell.wins}/{cell.games}
                        </span>
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
