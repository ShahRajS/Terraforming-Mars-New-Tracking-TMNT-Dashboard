import Link from "next/link";
import { HexButtonLink } from "@/components/HexButton";
import { fetchAllGames } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function GamesPage() {
  const { games } = await fetchAllGames();

  return (
    <div className="mx-auto max-w-[1360px] space-y-8 px-5 py-8 sm:px-14 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="num m-0 text-[52px] leading-[0.95] text-ink">Games</h1>
          <p className="mt-2 text-base text-ink-soft">
            Every uploaded Terraforming Mars match, standings breakdown, and optional full game log.
          </p>
        </div>
        <HexButtonLink href="/upload">Upload a game</HexButtonLink>
      </div>

      {games.length === 0 ? (
        <div className="rounded bg-panel p-10 text-center">
          <p className="mb-5 text-base text-ink-soft">No games uploaded yet.</p>
          <HexButtonLink href="/upload">Upload a game</HexButtonLink>
        </div>
      ) : (
        <div className="space-y-3">
          {games.map((g) => {
            const logLabel = g.log_summary ? "Full log" : "Screenshot only";
            return (
              <div key={g.id} className="game-row-slot">
                <Link href={`/games/${g.id}`} className="game-row-link">
                  <span className="tabular-nums text-muted">{g.played_at.slice(0, 10)}</span>
                  <span className="text-ink">
                    {logLabel}, {g.generations}{" "}
                    {g.generations === 1 ? "generation" : "generations"}
                  </span>
                  {g.players.map((p) => (
                    <span key={p.player_name} className="inline-flex items-baseline gap-1.5 text-ink">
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
      )}
    </div>
  );
}
