import Link from "next/link";
import { notFound } from "next/navigation";
import { AchievementBadges } from "@/components/AchievementBadges";
import { PlayerTrendChart } from "@/components/Charts";
import { HexBadge } from "@/components/HexBadge";
import { HexClusterChart } from "@/components/HexClusterChart";
import { PlayerFavoritesStrip } from "@/components/PlayerFavoritesStrip";
import { computePlayerAchievements } from "@/lib/achievements";
import { computeCorpStats, computeLeaderboard } from "@/lib/analytics";
import { fetchAllGames, fetchAllProfiles } from "@/lib/data";
import { formatSeconds } from "@/lib/extractor";
import { computePlayerSwingSummary } from "@/lib/swings";
import { computePlayerCorpSynergy } from "@/lib/synergy";

export const dynamic = "force-dynamic";

export default async function PlayerProfilePage({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const { name: rawName } = await params;
  const playerName = decodeURIComponent(rawName);
  const [{ games }, profiles] = await Promise.all([fetchAllGames(), fetchAllProfiles()]);
  const leaderboard = computeLeaderboard(games);
  const entry = leaderboard.find(
    (e) => e.name.toLowerCase() === playerName.toLowerCase()
  );

  if (!entry) notFound();

  const lowerName = entry.name.toLowerCase();
  const profile = profiles.find(
    (p) =>
      (p.linked_player_name && p.linked_player_name.toLowerCase() === lowerName) ||
      p.display_name.toLowerCase() === lowerName
  );
  const achievements = computePlayerAchievements(games, entry.name);
  const swingSummary = computePlayerSwingSummary(games, entry.name);
  const synergyData = computePlayerCorpSynergy(games);
  const synergyProfile = synergyData.profiles.find(
    (p) => p.player.toLowerCase() === entry.name.toLowerCase()
  );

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
  const latestCorp =
    playerGames[playerGames.length - 1]?.players.find(
      (p) => p.player_name.toLowerCase() === entry.name.toLowerCase()
    )?.corporation || "";

  return (
    <div className="mx-auto max-w-[1360px] space-y-10 px-5 py-8 sm:px-14 sm:py-10">
      <div>
        <Link
          href="/players"
          className="inline-flex min-h-[44px] items-center text-sm font-semibold text-muted transition-colors hover:text-accent"
        >
          Back to players
        </Link>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-4">
            <h1 className="num m-0 text-[52px] leading-[0.95] text-ink sm:text-[64px]">
              {entry.name}
            </h1>
            <span className="num text-[32px] leading-none text-accent">
              {entry.elo} Elo
            </span>
            {entry.games < 3 && <span className="text-sm text-muted">provisional</span>}
          </div>
          <Link
            href={`/players/compare?a=${encodeURIComponent(entry.name)}`}
            className="inline-flex min-h-[44px] items-center rounded border border-line bg-panel px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
          >
            Compare H2H
          </Link>
        </div>
        <PlayerFavoritesStrip
          favoriteColor={profile?.favorite_color}
          favoriteCard={profile?.favorite_card}
          favoriteCorporation={profile?.favorite_corporation}
          className="mt-4"
        />
      </div>

      {/* Inline stats without boxes */}
      <section className="flex flex-wrap gap-x-12 gap-y-5">
        <div>
          <div className="num text-[44px] leading-none text-ink">
            {entry.wins}W – {entry.games - entry.wins}L
          </div>
          <div className="text-muted">{Math.round(entry.winRate * 100)}% win rate</div>
        </div>
        <div>
          <div className="num text-[44px] leading-none text-ink">{entry.avgScore.toFixed(1)}</div>
          <div className="text-muted">average VP (best {entry.bestScore})</div>
        </div>
        <div>
          <div className="num text-[44px] leading-none text-ink">
            {entry.avgPlacement.toFixed(2)}
          </div>
          <div className="text-muted">average place</div>
        </div>
        <div>
          <div className="num text-[44px] leading-none text-ink">
            {formatSeconds(entry.avgTimeSeconds)}
          </div>
          <div className="text-muted">average timed duration</div>
        </div>
        {swingSummary.biggestSurge && (
          <div>
            <div className="num text-[44px] leading-none text-accent">
              +{swingSummary.biggestSurge.delta} VP
            </div>
            <div className="text-muted">
              best single-gen surge (Gen {swingSummary.biggestSurge.generation})
            </div>
          </div>
        )}
        {swingSummary.comebackWins > 0 && (
          <div>
            <div className="num text-[44px] leading-none text-vp-greenery">
              {swingSummary.comebackWins}
            </div>
            <div className="text-muted">
              comeback {swingSummary.comebackWins === 1 ? "win" : "wins"}
            </div>
          </div>
        )}
      </section>

      {(synergyProfile?.signatureCorp || synergyProfile?.cursedCorp) && (
        <section className="flex flex-wrap gap-4">
          {synergyProfile.signatureCorp && (
            <div className="rounded border border-vp-greenery/50 bg-panel px-4 py-3 text-sm">
              <span className="text-xs font-semibold text-muted">Signature corp · </span>
              <strong className="text-vp-greenery">
                {synergyProfile.signatureCorp.corporation}
              </strong>{" "}
              <span className="tabular-nums text-ink-soft">
                ({synergyProfile.signatureCorp.wins}W/{synergyProfile.signatureCorp.games}G, avg{" "}
                {synergyProfile.signatureCorp.avgVp.toFixed(1)} VP)
              </span>
            </div>
          )}
          {synergyProfile.cursedCorp && (
            <div className="rounded border border-[#A43B2E]/50 bg-panel px-4 py-3 text-sm">
              <span className="text-xs font-semibold text-muted">Cursed corp · </span>
              <strong className="text-[#F4B4A8]">{synergyProfile.cursedCorp.corporation}</strong>{" "}
              <span className="tabular-nums text-ink-soft">
                (0W/{synergyProfile.cursedCorp.games}G, avg{" "}
                {synergyProfile.cursedCorp.avgVp.toFixed(1)} VP)
              </span>
            </div>
          )}
        </section>
      )}

      {/* Average VP Hex Cluster + Score Trend */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded bg-panel p-6 lg:col-span-5">
          <h2 className="num m-0 mb-4 text-[32px] leading-none text-ink">Average VP cluster</h2>
          <HexClusterChart
            players={[
              {
                name: entry.name,
                corporation: latestCorp,
                totalVp: Number(entry.avgScore.toFixed(1)),
                vp: {
                  tr: entry.avgTr,
                  milestones: entry.avgMilestones,
                  awards: entry.avgAwards,
                  greenery: entry.avgGreenery,
                  city: entry.avgCity,
                  cards: entry.avgCards,
                },
              },
            ]}
            showLegend
          />
        </section>

        <section className="rounded bg-panel p-6 lg:col-span-7">
          <h2 className="num m-0 mb-4 text-[32px] leading-none text-ink">Score trend</h2>
          <PlayerTrendChart points={trendPoints} />
        </section>
      </div>

      {/* Achievements */}
      <section className="space-y-4">
        <h2 className="num m-0 text-[36px] leading-none text-ink">Achievements</h2>
        <AchievementBadges achievements={achievements} playerName={entry.name} />
      </section>

      {/* Corporations Played */}
      <section className="space-y-4">
        <h2 className="num m-0 text-[36px] leading-none text-ink">Corporations played</h2>
        <div className="table-wrapper" tabIndex={0} role="region" aria-label="Player corporations">
          <table className="data-table min-w-[560px]">
            <thead>
              <tr>
                <th>Corporation</th>
                <th>Games</th>
                <th>Wins</th>
                <th>Win rate</th>
                <th>Avg VP</th>
                <th>Best</th>
              </tr>
            </thead>
            <tbody>
              {corps.map((c) => (
                <tr key={c.corporation}>
                  <th scope="row">{c.corporation}</th>
                  <td className="tabular-nums">{c.games}</td>
                  <td className="tabular-nums">{c.wins}</td>
                  <td className="tabular-nums">{Math.round(c.winRate * 100)}%</td>
                  <td className="tabular-nums">{c.avgScore.toFixed(1)}</td>
                  <td className="num text-[22px]">{c.bestScore}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Game History */}
      <section className="space-y-4">
        <h2 className="num m-0 text-[36px] leading-none text-ink">Game history</h2>
        <div className="table-wrapper" tabIndex={0} role="region" aria-label="Player game history">
          <table className="data-table min-w-[720px]">
            <thead>
              <tr>
                <th>Date</th>
                <th>Place</th>
                <th>Corporation</th>
                <th>TR</th>
                <th>Milestones</th>
                <th>Awards</th>
                <th>Greenery</th>
                <th>City</th>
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
                    <td className="tabular-nums text-muted">{g.played_at.slice(0, 10)}</td>
                    <td>
                      <HexBadge rank={row.placement} />
                    </td>
                    <td className="text-ink-soft">{row.corporation || "—"}</td>
                    <td className="tabular-nums font-semibold" style={{ color: "var(--vp-tr)" }}>
                      {row.tr}
                    </td>
                    <td
                      className="tabular-nums font-semibold"
                      style={{ color: "var(--vp-milestones)" }}
                    >
                      {row.milestones}
                    </td>
                    <td
                      className="tabular-nums font-semibold"
                      style={{ color: "var(--vp-awards)" }}
                    >
                      {row.awards}
                    </td>
                    <td
                      className="tabular-nums font-semibold"
                      style={{ color: "var(--vp-greenery)" }}
                    >
                      {row.greenery}
                    </td>
                    <td className="tabular-nums font-semibold" style={{ color: "var(--vp-city)" }}>
                      {row.city}
                    </td>
                    <td
                      className="tabular-nums font-semibold"
                      style={{ color: "var(--vp-cards)" }}
                    >
                      {row.cards}
                    </td>
                    <td className="num text-[24px] leading-none text-ink">{row.total}</td>
                    <td>
                      <Link
                        href={`/games/${g.id}`}
                        className="inline-flex min-h-[44px] items-center font-semibold text-accent transition-colors hover:text-ink"
                      >
                        Inspect game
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
