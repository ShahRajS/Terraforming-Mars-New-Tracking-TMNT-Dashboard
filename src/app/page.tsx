import Link from "next/link";
import { Suspense } from "react";
import { DashboardFilters, type FormatFilter, type SeasonFilter } from "@/components/DashboardFilters";
import { EloHistoryChart } from "@/components/EloHistoryChart";
import { ExportButtons } from "@/components/ExportButtons";
import { HexButtonLink } from "@/components/HexButton";
import { HexClusterChart, type HexClusterPlayer } from "@/components/HexClusterChart";
import { HexMesh } from "@/components/HexMesh";
import { HexRecordRow, type HexRecordItem } from "@/components/HexRecord";
import { LeaderboardTable } from "@/components/LeaderboardTable";
import { VPLegend } from "@/components/VPLegend";
import { computeLeaderboard, computeRecords, type LeaderboardEntry } from "@/lib/analytics";
import { fetchAllGames, fetchAllProfiles } from "@/lib/data";
import type { VpSourceKey } from "@/lib/hex-utils";
import type { GameRecord, UserProfile } from "@/lib/types";

export const dynamic = "force-dynamic";

function derivePlayerCorpLabel(
  games: GameRecord[],
  profiles: UserProfile[],
  playerName: string
): string {
  const lower = playerName.toLowerCase();
  const profile = profiles.find(
    (p) =>
      p.favorite_corporation &&
      ((p.linked_player_name && p.linked_player_name.toLowerCase() === lower) ||
        p.display_name.toLowerCase() === lower)
  );
  if (profile?.favorite_corporation) return profile.favorite_corporation;

  for (const g of games) {
    const match = g.players.find((p) => p.player_name.toLowerCase() === lower);
    if (match && match.corporation) return match.corporation;
  }
  return "";
}

function deriveHeroHeadline(
  games: GameRecord[],
  leaderboard: LeaderboardEntry[]
): string {
  if (games.length === 0 || leaderboard.length === 0) {
    return "Track every Terraforming Mars match";
  }

  const leader = leaderboard[0];
  const second = leaderboard[1];

  // Check if top two players are tied on both Elo and wins
  if (second && leader.elo === second.elo && leader.wins === second.wins) {
    return "Mars standings are tied at the top";
  }

  // Derive leader's top-game VP lead from their highest-scoring game
  let topGameMargin = 0;
  let leaderBestInMulti = -Infinity;
  for (const g of games) {
    const lp = g.players.find(
      (p) => p.player_name.toLowerCase() === leader.name.toLowerCase()
    );
    if (!lp || g.players.length < 2) continue;
    const bestOther = Math.max(
      ...g.players
        .filter((p) => p.player_name.toLowerCase() !== leader.name.toLowerCase())
        .map((p) => p.total)
    );
    if (lp.total > leaderBestInMulti) {
      leaderBestInMulti = lp.total;
      topGameMargin = lp.total - bestOther;
    }
  }

  const margin =
    topGameMargin > 0
      ? topGameMargin
      : second
      ? Math.round(leader.avgScore - second.avgScore)
      : 0;

  if (margin > 0) {
    return `${leader.name} leads Mars by ${margin} ${margin === 1 ? "point" : "points"}`;
  }

  return `${leader.name} leads the Mars standings`;
}

function mapRecordToHex(
  rec: ReturnType<typeof computeRecords>[number]
): HexRecordItem {
  const mapping: Record<string, { label: string; colorKey: VpSourceKey | "neutral" }> = {
    "Highest Score": { label: "Top score", colorKey: "milestones" },
    "Highest Terraform Rating": { label: "Top TR", colorKey: "tr" },
    "Most Card VP": { label: "Card VP", colorKey: "cards" },
    "Most Greenery VP": { label: "Greenery VP", colorKey: "greenery" },
    "Most City VP": { label: "City VP", colorKey: "city" },
    "Most Actions": { label: "Actions", colorKey: "neutral" },
  };

  const info = mapping[rec.label] ?? { label: rec.label, colorKey: "neutral" as const };
  return {
    value: rec.value,
    label: info.label,
    player: rec.player,
    href: `/games/${rec.gameId}`,
    colorKey: info.colorKey,
  };
}

function extractLeagueTags(games: GameRecord[]): string[] {
  const seen = new Map<string, string>();
  for (const g of games) {
    if (!g.notes) continue;
    const bracketMatches = g.notes.matchAll(/\[League:\s*([^\]]+)\]/gi);
    for (const m of bracketMatches) {
      const val = m[1].trim();
      if (val && !seen.has(val.toLowerCase())) seen.set(val.toLowerCase(), val);
    }
    const hashMatches = g.notes.matchAll(/(?:^|\s)#([A-Za-z0-9][A-Za-z0-9_-]{1,30})/g);
    for (const m of hashMatches) {
      const val = m[1].trim();
      if (val && !seen.has(val.toLowerCase())) seen.set(val.toLowerCase(), val);
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
}

function filterDashboardGames(
  games: GameRecord[],
  season: SeasonFilter,
  format: FormatFilter,
  league: string
): GameRecord[] {
  const now = Date.now();
  const leagueLower = league.trim().toLowerCase();

  return games.filter((g) => {
    if (season === "30d") {
      const ts = new Date(g.played_at).getTime();
      if (Number.isFinite(ts) && now - ts > 30 * 24 * 60 * 60 * 1000) return false;
    } else if (season === "90d") {
      const ts = new Date(g.played_at).getTime();
      if (Number.isFinite(ts) && now - ts > 90 * 24 * 60 * 60 * 1000) return false;
    } else if (season === "2026") {
      if (!g.played_at.startsWith("2026")) return false;
    }

    if (format === "2p" && g.players.length !== 2) return false;
    if (format === "3p+" && g.players.length < 3) return false;

    if (leagueLower) {
      const notes = (g.notes ?? "").toLowerCase();
      if (!notes.includes(leagueLower)) return false;
    }

    return true;
  });
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ season?: string; format?: string; league?: string }>;
}) {
  const [params, { games: allGames }, profiles] = await Promise.all([
    searchParams,
    fetchAllGames(),
    fetchAllProfiles(),
  ]);

  const season: SeasonFilter =
    params.season === "30d" || params.season === "90d" || params.season === "2026"
      ? params.season
      : "all";
  const format: FormatFilter =
    params.format === "2p" || params.format === "3p+" ? params.format : "all";
  const league = (params.league ?? "").trim();

  const availableLeagues = extractLeagueTags(allGames);
  const games = filterDashboardGames(allGames, season, format, league);
  const leaderboard = computeLeaderboard(games);
  const records = computeRecords(games);

  const totalGames = games.length;
  const activePlayers = leaderboard.length;
  const avgGens =
    totalGames > 0
      ? (games.reduce((acc, g) => acc + g.generations, 0) / totalGames).toFixed(1)
      : "0.0";
  const highScore = records.find((r) => r.label === "Highest Score");

  if (allGames.length === 0) {
    return (
      <section className="relative overflow-hidden">
        <HexMesh />
        <div className="relative mx-auto max-w-[1360px] px-5 py-16 sm:px-14 sm:py-24">
          <h1 className="num max-w-[640px] text-[52px] leading-[0.95] text-ink sm:text-[76px]">
            No games logged on Mars yet
          </h1>
          <p className="my-6 max-w-[480px] text-lg text-ink-soft">
            Upload an end-game screenshot from terraforming-mars.herokuapp.com to build your
            leaderboard, hex VP breakdowns, and Hall of records.
          </p>
          <HexButtonLink href="/upload">Upload a game</HexButtonLink>
        </div>
      </section>
    );
  }

  const headline = deriveHeroHeadline(games, leaderboard);
  const scaleSentence =
    totalGames === 1
      ? "One game logged so far. Each hexagon is 5 victory points, stacked from the base up in the order a player earned them."
      : `${totalGames} games logged so far. Each hexagon is 5 average victory points, stacked from the base up in the order a player earns them.`;

  const clusterPlayers: HexClusterPlayer[] = leaderboard.map((entry) => ({
    name: entry.name,
    corporation: derivePlayerCorpLabel(games, profiles, entry.name),
    totalVp: entry.games === 1 ? Math.round(entry.avgScore) : Number(entry.avgScore.toFixed(1)),
    vp: {
      tr: entry.avgTr,
      milestones: entry.avgMilestones,
      awards: entry.avgAwards,
      greenery: entry.avgGreenery,
      city: entry.avgCity,
      cards: entry.avgCards,
    },
  }));

  const hexRecords = records.map(mapRecordToHex);

  return (
    <div>
      {/* Hero with faint HexMesh background */}
      <section className="relative overflow-hidden">
        <HexMesh />
        <div className="relative mx-auto max-w-[1360px] px-5 pb-14 pt-8 sm:px-14 sm:pb-[72px] sm:pt-12">
          <div className="flex flex-wrap items-end gap-x-20 gap-y-12">
            {/* Left column */}
            <div className="min-w-0 flex-[1_1_440px] max-w-[600px]">
              <h1 className="num m-0 text-[52px] leading-[0.95] text-ink sm:text-[72px] lg:text-[84px]">
                {headline}
              </h1>
              <p className="my-6 max-w-[480px] text-lg text-ink-soft sm:mb-9">
                {scaleSentence}
              </p>
              <div className="flex flex-wrap gap-x-8 gap-y-5">
                <div>
                  <div className="num text-[44px] leading-none text-ink">{totalGames}</div>
                  <div className="text-muted">games logged</div>
                </div>
                <div>
                  <div className="num text-[44px] leading-none text-ink">{activePlayers}</div>
                  <div className="text-muted">active players</div>
                </div>
                <div>
                  <div className="num text-[44px] leading-none text-ink">{avgGens}</div>
                  <div className="text-muted">average generations</div>
                </div>
                <div>
                  <div className="num text-[44px] leading-none text-ink">
                    {highScore ? highScore.value : "—"}
                  </div>
                  <div className="text-muted">high score</div>
                </div>
              </div>
            </div>

            {/* Right column: HexClusterChart (slow infinite loop marquee) */}
            <div className="min-w-0 flex-[1_1_520px]">
              <HexClusterChart players={clusterPlayers} marquee />
            </div>
          </div>

          <VPLegend className="relative mt-10" />
        </div>
      </section>

      {/* Dashboard Filters */}
      <section className="mx-auto max-w-[1360px] px-5 pb-4 pt-2 sm:px-14">
        <Suspense fallback={null}>
          <DashboardFilters
            leagues={availableLeagues}
            totalCount={allGames.length}
            filteredCount={games.length}
          />
        </Suspense>
      </section>

      {totalGames === 0 ? (
        <section className="mx-auto max-w-[1360px] px-5 pb-16 pt-4 sm:px-14">
          <div className="rounded border border-line bg-panel p-8 text-center">
            <h2 className="num m-0 text-[34px] leading-none text-ink">
              No games match the active filters
            </h2>
            <p className="mt-2 text-sm text-muted">
              Try resetting the season, table size, or league filter above to view all{" "}
              {allGames.length} logged games.
            </p>
          </div>
        </section>
      ) : (
        <>
          {/* Standings */}
          <section className="mx-auto max-w-[1360px] px-5 pb-12 pt-6 sm:px-14">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <h2 id="leaderboard-heading" className="num m-0 text-[40px] leading-none text-ink">
                Standings
              </h2>
              <div className="flex flex-wrap items-center gap-4">
                <ExportButtons kind="leaderboard" entries={leaderboard} />
                <Link
                  href="/players/compare"
                  className="inline-flex min-h-[44px] items-center text-base font-semibold text-accent transition-colors hover:text-ink"
                >
                  Compare H2H
                </Link>
              </div>
            </div>
            <LeaderboardTable entries={leaderboard} />
          </section>

          {/* Elo History */}
          <section className="mx-auto max-w-[1360px] px-5 pb-12 pt-2 sm:px-14">
            <EloHistoryChart games={games} defaultPlayerCountFilter={format} />
          </section>

          {/* Hall of records */}
          {hexRecords.length > 0 && (
            <section className="mx-auto max-w-[1360px] px-5 pb-14 pt-6 sm:px-14">
              <h2 className="num m-0 mb-6 text-[40px] leading-none text-ink">Hall of records</h2>
              <HexRecordRow items={hexRecords} />
            </section>
          )}

          {/* Recent games */}
          <section className="mx-auto max-w-[1360px] px-5 pb-14 sm:px-14">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <h2 className="num m-0 text-[40px] leading-none text-ink">Recent games</h2>
              <div className="flex flex-wrap items-center gap-4">
                <ExportButtons kind="games" games={games} />
                <Link
                  href="/games"
                  className="inline-flex min-h-[44px] items-center text-base font-semibold text-accent transition-colors hover:text-ink"
                >
                  View all games
                </Link>
              </div>
            </div>

            <div className="space-y-3">
              {games.slice(0, 6).map((g) => {
                const logLabel = g.log_summary ? "Full log" : "Screenshot only";
                return (
                  <div key={g.id} className="game-row-slot">
                    <Link href={`/games/${g.id}`} className="game-row-link">
                      <span className="text-muted tabular-nums">{g.played_at.slice(0, 10)}</span>
                      <span className="text-ink">
                        {logLabel}, {g.generations}{" "}
                        {g.generations === 1 ? "generation" : "generations"}
                      </span>
                      {g.players.map((p) => (
                        <span
                          key={p.player_name}
                          className="inline-flex items-baseline gap-1.5 text-ink"
                        >
                          <strong className="font-semibold">{p.player_name}</strong>
                          {p.corporation ? (
                            <span className="text-ink-soft">on {p.corporation}</span>
                          ) : null}
                          <span className="num text-[26px] leading-none">{p.total}</span>
                        </span>
                      ))}
                      <span className="ml-auto font-semibold text-accent">Inspect game</span>
                    </Link>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
