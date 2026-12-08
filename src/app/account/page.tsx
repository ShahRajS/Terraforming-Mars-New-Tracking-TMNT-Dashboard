import Link from "next/link";
import { AccountDashboardClient } from "@/components/AccountDashboardClient";
import { HexButtonLink } from "@/components/HexButton";
import { HexClusterChart } from "@/components/HexClusterChart";
import { computeCorpStats, computeLeaderboard } from "@/lib/analytics";
import { fetchAllGames, fetchCurrentUserProfile, getAuthSession } from "@/lib/data";
import { formatSeconds } from "@/lib/extractor";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const [session, profile, { games }] = await Promise.all([
    getAuthSession(),
    fetchCurrentUserProfile(),
    fetchAllGames(),
  ]);

  if (!session.demoMode && !session.user) {
    return (
      <div className="mx-auto max-w-lg px-5 py-16">
        <div className="rounded bg-panel p-8">
          <h1 className="num m-0 text-[40px] leading-none text-ink">Sign in to your account</h1>
          <p className="mt-3 text-base text-ink-soft">
            View your player stats, set your favorite color, card, and corporation, and manage your
            account details.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <HexButtonLink href="/auth/login">Sign in</HexButtonLink>
            <Link
              href="/auth/signup"
              className="inline-flex min-h-[44px] items-center px-3 text-base font-semibold text-ink transition-colors hover:text-accent"
            >
              Create account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeProfile = profile ?? {
    id: session.user?.id ?? "demo-user",
    display_name: session.user?.displayName ?? "Commander",
    linked_player_name: session.user?.displayName ?? "Commander",
    favorite_color: null,
    favorite_card: null,
    favorite_corporation: null,
  };

  const leaderboard = computeLeaderboard(games);
  const corps = computeCorpStats(games);
  const lookupName = (activeProfile.linked_player_name || activeProfile.display_name).toLowerCase();
  const myStats = leaderboard.find((e) => e.name.toLowerCase() === lookupName) ?? null;

  return (
    <div className="mx-auto max-w-[1360px] space-y-10 px-5 py-8 sm:px-14 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="num m-0 text-[52px] leading-[0.95] text-ink">
            {activeProfile.display_name}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-ink-soft">
            {activeProfile.favorite_color && (
              <span>Favorite color: {activeProfile.favorite_color}</span>
            )}
            {activeProfile.favorite_card && (
              <span>Favorite card: {activeProfile.favorite_card}</span>
            )}
            {activeProfile.favorite_corporation && (
              <span>Favorite corporation: {activeProfile.favorite_corporation}</span>
            )}
            {!activeProfile.favorite_color &&
              !activeProfile.favorite_card &&
              !activeProfile.favorite_corporation && (
                <span className="text-muted">
                  Set your favorite color, card, and corporation below.
                </span>
              )}
          </div>
        </div>
        <HexButtonLink href="/upload">Upload a game</HexButtonLink>
      </div>

      {/* Player-Specific Stats */}
      {myStats ? (
        <section className="rounded bg-panel p-6 space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 className="num m-0 text-[34px] leading-none text-ink">Your player stats</h2>
            <span className="num text-[28px] leading-none text-accent">
              {myStats.elo} Elo
              {myStats.games < 3 && (
                <span className="ml-2 font-sans text-sm font-normal text-muted">provisional</span>
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-8">
            <div className="flex flex-wrap gap-x-10 gap-y-5">
              <div>
                <div className="num text-[44px] leading-none text-ink">
                  {myStats.wins}W – {myStats.games - myStats.wins}L
                </div>
                <div className="text-muted">{Math.round(myStats.winRate * 100)}% win rate</div>
              </div>
              <div>
                <div className="num text-[44px] leading-none text-ink">
                  {myStats.avgScore.toFixed(1)}
                </div>
                <div className="text-muted">average VP (best {myStats.bestScore})</div>
              </div>
              <div>
                <div className="num text-[44px] leading-none text-ink">
                  {myStats.avgPlacement.toFixed(2)}
                </div>
                <div className="text-muted">average place</div>
              </div>
              <div>
                <div className="num text-[44px] leading-none text-ink">
                  {formatSeconds(myStats.avgTimeSeconds)}
                </div>
                <div className="text-muted">average timed duration</div>
              </div>
            </div>

            <HexClusterChart
              players={[
                {
                  name: myStats.name,
                  corporation: activeProfile.favorite_corporation || undefined,
                  totalVp: Number(myStats.avgScore.toFixed(1)),
                  vp: {
                    tr: myStats.avgTr,
                    milestones: myStats.avgMilestones,
                    awards: myStats.avgAwards,
                    greenery: myStats.avgGreenery,
                    city: myStats.avgCity,
                    cards: myStats.avgCards,
                  },
                },
              ]}
              showLegend
            />
          </div>
        </section>
      ) : (
        <section className="rounded bg-panel p-6">
          <h2 className="num m-0 text-[34px] leading-none text-ink">Your player stats</h2>
          <p className="mt-2 text-sm text-muted">
            No games matched &ldquo;{activeProfile.linked_player_name || activeProfile.display_name}
            &rdquo; yet. Set your in-game player name below to link your stats.
          </p>
        </section>
      )}

      <AccountDashboardClient
        profile={activeProfile}
        email={session.user?.email ?? ""}
        demoMode={session.demoMode}
        knownPlayers={leaderboard.map((p) => p.name)}
        knownCorps={corps.map((c) => c.corporation)}
      />
    </div>
  );
}
