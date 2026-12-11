import Link from "next/link";
import { HexButtonLink } from "@/components/HexButton";
import { fetchAllGames } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function GamesPage({
  searchParams,
}: {
  searchParams: Promise<{ map?: string; expansion?: string }>;
}) {
  const [{ games }, params] = await Promise.all([fetchAllGames(), searchParams]);
  const selectedMap = params.map?.trim() || "";
  const selectedExp = params.expansion?.trim() || "";

  const availableMaps = Array.from(
    new Set(games.map((g) => g.map_name).filter((m): m is string => Boolean(m)))
  ).sort();
  const availableExps = Array.from(
    new Set(games.flatMap((g) => g.expansions ?? []).filter(Boolean))
  ).sort();

  const filteredGames = games.filter((g) => {
    if (selectedMap && (g.map_name ?? "").toLowerCase() !== selectedMap.toLowerCase()) {
      return false;
    }
    if (
      selectedExp &&
      !(g.expansions ?? []).some((e) => e.toLowerCase() === selectedExp.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  function buildHref(nextMap: string, nextExp: string): string {
    const sp = new URLSearchParams();
    if (nextMap) sp.set("map", nextMap);
    if (nextExp) sp.set("expansion", nextExp);
    const qs = sp.toString();
    return qs ? `/games?${qs}` : "/games";
  }

  return (
    <div className="mx-auto max-w-[1360px] space-y-8 px-5 py-8 sm:px-14 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="num m-0 text-[52px] leading-[0.95] text-ink">Games</h1>
          <p className="mt-2 text-base text-ink-soft">
            Every uploaded Terraforming Mars match, standings breakdown, map tags, and optional full
            game log.
          </p>
        </div>
        <HexButtonLink href="/upload">Upload a game</HexButtonLink>
      </div>

      {(availableMaps.length > 0 || availableExps.length > 0) && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded border border-line bg-panel px-5 py-3.5 text-sm">
          {availableMaps.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-muted">Map:</span>
              <Link
                href={buildHref("", selectedExp)}
                className={`rounded border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  !selectedMap
                    ? "border-accent bg-accent text-oxide"
                    : "border-line bg-oxide text-ink-soft hover:border-accent hover:text-ink"
                }`}
              >
                All
              </Link>
              {availableMaps.map((m) => {
                const active = selectedMap.toLowerCase() === m.toLowerCase();
                return (
                  <Link
                    key={m}
                    href={buildHref(active ? "" : m, selectedExp)}
                    className={`rounded border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? "border-accent bg-accent text-oxide"
                        : "border-line bg-oxide text-ink-soft hover:border-accent hover:text-ink"
                    }`}
                  >
                    {m}
                  </Link>
                );
              })}
            </div>
          )}

          {availableExps.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-muted">Expansion:</span>
              <Link
                href={buildHref(selectedMap, "")}
                className={`rounded border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  !selectedExp
                    ? "border-accent bg-accent text-oxide"
                    : "border-line bg-oxide text-ink-soft hover:border-accent hover:text-ink"
                }`}
              >
                All
              </Link>
              {availableExps.map((e) => {
                const active = selectedExp.toLowerCase() === e.toLowerCase();
                return (
                  <Link
                    key={e}
                    href={buildHref(selectedMap, active ? "" : e)}
                    className={`rounded border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? "border-accent bg-accent text-oxide"
                        : "border-line bg-oxide text-ink-soft hover:border-accent hover:text-ink"
                    }`}
                  >
                    {e}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}

      {filteredGames.length === 0 ? (
        <div className="rounded bg-panel p-10 text-center">
          <p className="mb-5 text-base text-ink-soft">
            {games.length === 0
              ? "No games uploaded yet."
              : "No games match the selected map or expansion filters."}
          </p>
          {games.length === 0 ? (
            <HexButtonLink href="/upload">Upload a game</HexButtonLink>
          ) : (
            <Link
              href="/games"
              className="inline-flex min-h-[44px] items-center rounded border border-line bg-oxide px-4 py-2 text-sm font-semibold text-ink hover:border-accent hover:text-accent"
            >
              Clear filters
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredGames.map((g) => {
            const logLabel = g.log_summary ? "Full log" : "Screenshot only";
            return (
              <div key={g.id} className="game-row-slot">
                <Link href={`/games/${g.id}`} className="game-row-link">
                  <span className="tabular-nums text-muted">{g.played_at.slice(0, 10)}</span>
                  <span className="text-ink">
                    {logLabel}, {g.generations}{" "}
                    {g.generations === 1 ? "generation" : "generations"}
                  </span>
                  {g.map_name && (
                    <span className="rounded border border-line bg-oxide px-2 py-0.5 text-xs font-semibold text-ink-soft">
                      {g.map_name}
                    </span>
                  )}
                  {(g.expansions ?? []).slice(0, 3).map((exp) => (
                    <span
                      key={exp}
                      className="rounded border border-line/70 bg-oxide/60 px-2 py-0.5 text-xs text-muted"
                    >
                      {exp}
                    </span>
                  ))}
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
      )}
    </div>
  );
}
