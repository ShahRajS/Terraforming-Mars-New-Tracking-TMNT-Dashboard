import { AliasManager } from "@/components/AliasManager";
import { HeadToHeadPanel } from "@/components/HeadToHeadPanel";
import { LeaderboardTable } from "@/components/LeaderboardTable";
import { computeLeaderboard } from "@/lib/analytics";
import { fetchAllGames, getAuthSession } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function PlayersPage() {
  const [{ games, aliases }, session] = await Promise.all([fetchAllGames(), getAuthSession()]);
  const leaderboard = computeLeaderboard(games);
  const playerNames = leaderboard.map((p) => p.name);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Players &amp; Rivalries
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Click any player to view their score trend, corporation history, and VP profile.
        </p>
      </div>

      <section className="space-y-3">
        <h2 id="leaderboard-heading" className="text-lg font-semibold text-white">
          Rankings
        </h2>
        <LeaderboardTable entries={leaderboard} />
      </section>

      <HeadToHeadPanel games={games} players={playerNames} />

      <AliasManager
        aliases={aliases}
        canEdit={Boolean(session.user?.emailVerified && !session.demoMode)}
      />
    </div>
  );
}
