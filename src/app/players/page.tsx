import Link from "next/link";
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
    <div className="mx-auto max-w-[1360px] space-y-10 px-5 py-8 sm:px-14 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="num m-0 text-[52px] leading-[0.95] text-ink">Players</h1>
          <p className="mt-2 text-base text-ink-soft">
            Select any player to view their score trend, corporation history, and hex VP breakdown.
          </p>
        </div>
        <Link
          href="/players/compare"
          className="inline-flex min-h-[44px] items-center rounded border border-accent bg-panel px-4 py-2 text-sm font-semibold text-accent transition-colors hover:bg-accent hover:text-oxide"
        >
          Open Rivalry Compare
        </Link>
      </div>

      <section className="space-y-4">
        <h2 id="leaderboard-heading" className="num m-0 text-[36px] leading-none text-ink">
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
