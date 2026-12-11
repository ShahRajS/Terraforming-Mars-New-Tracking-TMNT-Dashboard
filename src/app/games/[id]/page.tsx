import Link from "next/link";
import { notFound } from "next/navigation";
import { GenProgressionChart } from "@/components/Charts";
import { DeleteGameButton } from "@/components/DeleteGameButton";
import { EditGameModal } from "@/components/EditGameModal";
import { GameLogExplorer } from "@/components/GameLogExplorer";
import { HexBadge } from "@/components/HexBadge";
import { HexClusterChart, type HexClusterPlayer } from "@/components/HexClusterChart";
import { ShareGameButton } from "@/components/ShareGameButton";
import { fetchGameById, getAuthSession } from "@/lib/data";
import { formatSeconds } from "@/lib/extractor";
import { computeGameSwings } from "@/lib/swings";

export const dynamic = "force-dynamic";

export default async function GameDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [{ game }, session] = await Promise.all([fetchGameById(id), getAuthSession()]);

  if (!game) notFound();

  const isOwner = Boolean(session.user && session.user.id === game.uploader_id);
  const swings = computeGameSwings(game);

  const clusterPlayers: HexClusterPlayer[] = game.players.map((p) => ({
    name: p.player_name,
    corporation: p.corporation,
    totalVp: p.total,
    vp: {
      tr: p.tr,
      milestones: p.milestones,
      awards: p.awards,
      greenery: p.greenery,
      city: p.city,
      cards: p.cards,
    },
  }));

  return (
    <div className="mx-auto max-w-[1360px] space-y-10 px-5 py-8 sm:px-14 sm:py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/games"
            className="inline-flex min-h-[44px] items-center text-sm font-semibold text-muted transition-colors hover:text-accent"
          >
            Back to games
          </Link>
          <h1 className="num m-0 mt-1 text-[48px] leading-[0.95] text-ink sm:text-[60px]">
            {game.winner_name} won in {game.generations}{" "}
            {game.generations === 1 ? "generation" : "generations"}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
            <span className="tabular-nums">Played {game.played_at.slice(0, 10)}</span>
            {game.heroku_game_id && <span>Game ID {game.heroku_game_id}</span>}
            {game.map_name && (
              <Link
                href={`/games?map=${encodeURIComponent(game.map_name)}`}
                className="rounded border border-accent/60 bg-panel px-2.5 py-0.5 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
              >
                Map: {game.map_name}
              </Link>
            )}
            {(game.expansions ?? []).map((exp) => (
              <Link
                key={exp}
                href={`/games?expansion=${encodeURIComponent(exp)}`}
                className="rounded border border-line bg-panel px-2.5 py-0.5 text-xs font-semibold text-ink-soft transition-colors hover:border-accent hover:text-ink"
              >
                {exp}
              </Link>
            ))}
          </div>
          {game.notes && <p className="mt-2 text-base text-ink-soft">{game.notes}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ShareGameButton
            gameId={game.id}
            winnerName={game.winner_name}
            generations={game.generations}
            players={game.players.map((p) => ({
              player_name: p.player_name,
              corporation: p.corporation,
              total: p.total,
              placement: p.placement,
            }))}
          />
          {game.log_url && (
            <a
              href={game.log_url}
              download
              className="inline-flex min-h-[44px] items-center rounded border border-line bg-panel px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Download .txt log
            </a>
          )}
          {isOwner && <EditGameModal game={game} />}
          {isOwner && <DeleteGameButton gameId={game.id} />}
        </div>
      </div>

      {/* Moment of the Game callout */}
      {game.moment_of_game && (
        <section
          aria-label="Moment of the game"
          className="rounded border-l-4 border-accent bg-panel px-6 py-4"
        >
          <div className="text-xs font-semibold tracking-wider text-accent uppercase">
            Moment of the game
          </div>
          <p className="mt-1 text-base text-ink">&ldquo;{game.moment_of_game}&rdquo;</p>
        </section>
      )}

      {/* Game Hex VP Breakdown */}
      <section className="space-y-4">
        <h2 className="num m-0 text-[36px] leading-none text-ink">VP breakdown</h2>
        <div className="rounded bg-panel p-6 sm:p-8">
          <HexClusterChart players={clusterPlayers} showLegend />
        </div>
      </section>

      {/* Standings Breakdown Table */}
      <section className="space-y-4">
        <h2 className="num m-0 text-[36px] leading-none text-ink">Standings</h2>
        <div className="table-wrapper" tabIndex={0} role="region" aria-label="Game standings table">
          <table className="data-table min-w-[780px]">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Player</th>
                <th>Corporation</th>
                <th>TR</th>
                <th>Milestones</th>
                <th>Awards</th>
                <th>Greenery</th>
                <th>City</th>
                <th>Cards</th>
                <th>Total</th>
                <th>M€</th>
                <th>Time</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {game.players.map((p) => (
                <tr key={p.player_name}>
                  <td>
                    <HexBadge rank={p.placement} />
                  </td>
                  <th scope="row">
                    <Link
                      href={`/players/${encodeURIComponent(p.player_name)}`}
                      className="inline-flex min-h-[44px] items-center font-semibold text-ink transition-colors hover:text-accent"
                    >
                      {p.player_name}
                    </Link>
                  </th>
                  <td className="text-ink-soft">{p.corporation || "—"}</td>
                  <td className="tabular-nums font-semibold" style={{ color: "var(--vp-tr)" }}>
                    {p.tr}
                  </td>
                  <td
                    className="tabular-nums font-semibold"
                    style={{ color: "var(--vp-milestones)" }}
                  >
                    {p.milestones}
                  </td>
                  <td className="tabular-nums font-semibold" style={{ color: "var(--vp-awards)" }}>
                    {p.awards}
                  </td>
                  <td
                    className="tabular-nums font-semibold"
                    style={{ color: "var(--vp-greenery)" }}
                  >
                    {p.greenery}
                  </td>
                  <td className="tabular-nums font-semibold" style={{ color: "var(--vp-city)" }}>
                    {p.city}
                  </td>
                  <td className="tabular-nums font-semibold" style={{ color: "var(--vp-cards)" }}>
                    {p.cards}
                  </td>
                  <td className="num text-[24px] leading-none text-ink">{p.total}</td>
                  <td className="tabular-nums text-muted">{p.megacredits ?? "—"}</td>
                  <td className="tabular-nums text-muted">{formatSeconds(p.time_seconds)}</td>
                  <td className="tabular-nums text-muted">{p.actions ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* VP Progression + Optional Uploaded Screenshot */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section
          className={`rounded bg-panel p-6 ${
            game.screenshot_url ? "lg:col-span-7" : "lg:col-span-12"
          }`}
        >
          <h2 className="num m-0 mb-4 text-[32px] leading-none text-ink">
            VP progression by generation
          </h2>
          <GenProgressionChart players={game.players} generations={game.generations} />
          {swings.hasCurveData && (
            <div className="mt-5 grid gap-3 border-t border-line pt-4 sm:grid-cols-3">
              {swings.biggestSurge && (
                <div className="rounded border border-line bg-oxide p-3.5">
                  <div className="text-xs font-semibold text-muted">Biggest single-gen surge</div>
                  <div className="num mt-1 text-[28px] leading-none text-accent">
                    +{swings.biggestSurge.delta} VP
                  </div>
                  <div className="mt-1 text-xs text-ink-soft">
                    {swings.biggestSurge.player} in Gen {swings.biggestSurge.generation} (
                    {swings.biggestSurge.fromVp} → {swings.biggestSurge.toVp})
                  </div>
                </div>
              )}

              <div className="rounded border border-line bg-oxide p-3.5">
                <div className="text-xs font-semibold text-muted">Lead changes</div>
                <div className="num mt-1 text-[28px] leading-none text-ink">
                  {swings.leadChanges}
                </div>
                <div className="mt-1 text-xs text-ink-soft">
                  {swings.wireToWire
                    ? `${game.winner_name} led wire-to-wire`
                    : swings.leadChanges === 0
                      ? "No lead changes recorded"
                      : "Back-and-forth race for 1st"}
                </div>
              </div>

              <div className="rounded border border-line bg-oxide p-3.5">
                <div className="text-xs font-semibold text-muted">Turning point</div>
                {swings.comeback ? (
                  <>
                    <div className="num mt-1 text-[28px] leading-none text-vp-greenery">
                      Comeback win
                    </div>
                    <div className="mt-1 text-xs text-ink-soft">
                      {swings.comeback.winner} trailed by {swings.comeback.deficitAtLateGen} VP at
                      Gen {swings.comeback.lateGen}
                    </div>
                  </>
                ) : swings.wireToWire ? (
                  <>
                    <div className="num mt-1 text-[28px] leading-none text-vp-awards">
                      Wire-to-wire
                    </div>
                    <div className="mt-1 text-xs text-ink-soft">
                      Never trailed from Gen 2 onward
                    </div>
                  </>
                ) : swings.finalGenBurst ? (
                  <>
                    <div className="num mt-1 text-[28px] leading-none text-ink">
                      +{swings.finalGenBurst.delta} VP
                    </div>
                    <div className="mt-1 text-xs text-ink-soft">
                      Top final-gen burst by {swings.finalGenBurst.player}
                    </div>
                  </>
                ) : (
                  <div className="mt-1 text-xs text-muted">Steady progression</div>
                )}
              </div>
            </div>
          )}
        </section>

        {game.screenshot_url && (
          <section className="rounded bg-panel p-6 lg:col-span-5">
            <h2 className="num m-0 mb-4 text-[32px] leading-none text-ink">Uploaded screenshot</h2>
            <a
              href={game.screenshot_url}
              target="_blank"
              rel="noreferrer"
              className="block overflow-hidden rounded border border-line bg-oxide p-2"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={game.screenshot_url}
                alt={`Terraforming Mars standings screenshot for game won by ${game.winner_name}`}
                className="max-h-72 w-full object-contain"
              />
            </a>
          </section>
        )}
      </div>

      {/* Full Game Log Analytics (if uploaded) */}
      {game.log_summary && <GameLogExplorer log={game.log_summary} />}
    </div>
  );
}
