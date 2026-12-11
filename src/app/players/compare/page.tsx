import Link from "next/link";
import { RivalryCompareClient } from "@/components/RivalryCompareClient";
import { computeLeaderboard } from "@/lib/analytics";
import { fetchAllGames } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function ComparePlayersPage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const [{ games }, params] = await Promise.all([fetchAllGames(), searchParams]);
  const leaderboard = computeLeaderboard(games);
  const names = leaderboard.map((e) => e.name);

  const matchName = (raw: string | undefined, fallback: string) => {
    if (!raw) return fallback;
    const found = names.find((n) => n.toLowerCase() === raw.trim().toLowerCase());
    return found ?? fallback;
  };

  const initialA = matchName(params.a, names[0] ?? "");
  const fallbackB = names.find((n) => n !== initialA) ?? names[0] ?? "";
  const initialB = matchName(params.b, fallbackB);

  return (
    <div className="mx-auto max-w-[1360px] space-y-8 px-5 py-8 sm:px-14 sm:py-10">
      <div>
        <Link
          href="/players"
          className="inline-flex min-h-[44px] items-center text-sm font-semibold text-muted transition-colors hover:text-accent"
        >
          Back to players
        </Link>
        <h1 className="num m-0 mt-1 text-[52px] leading-[0.95] text-ink">
          Head-to-Head Rivalry
        </h1>
        <p className="mt-2 max-w-[680px] text-base text-ink-soft">
          Side-by-side hex VP clusters, win streaks, scoring margins, and shared match history
          between any two Mars Ledger players.
        </p>
      </div>

      <RivalryCompareClient
        games={games}
        leaderboard={leaderboard}
        initialA={initialA}
        initialB={initialB}
      />
    </div>
  );
}
