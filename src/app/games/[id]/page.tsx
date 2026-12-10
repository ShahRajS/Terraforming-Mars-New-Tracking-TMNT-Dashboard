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
          <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-muted">
            <span className="tabular-nums">Played {game.played_at.slice(0, 10)}</span>
            {game.heroku_game_id && <span>Game ID {game.heroku_game_id}</span>}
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
