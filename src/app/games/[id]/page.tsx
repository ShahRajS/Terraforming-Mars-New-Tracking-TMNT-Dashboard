import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Download, Layers, Trophy } from "lucide-react";
import { GenProgressionChart } from "@/components/Charts";
import { DeleteGameButton } from "@/components/DeleteGameButton";
import { GameLogExplorer } from "@/components/GameLogExplorer";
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

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/games"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-orange-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Game Archive
          </Link>
          <h1 className="mt-2 flex flex-wrap items-center gap-3 text-2xl sm:text-3xl font-bold text-white">
            <span className="inline-flex items-center gap-2 text-amber-300">
              <Trophy className="h-6 w-6" aria-hidden="true" />
              {game.winner_name} won
            </span>
            <span className="text-slate-500">·</span>
            <span>{game.generations} Generations</span>
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-mono">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {game.played_at.slice(0, 10)}
            </span>
            {game.heroku_game_id && (
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Heroku ID: {game.heroku_game_id}
              </span>
            )}
          </div>
          {game.notes && <p className="mt-2 text-sm text-slate-300">{game.notes}</p>}
        </div>

        <div className="flex items-center gap-2">
          {game.log_url && (
            <a
              href={game.log_url}
              download
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download .txt Log
            </a>
          )}
          {isOwner && <DeleteGameButton gameId={game.id} />}
        </div>
      </div>

      {/* Standings Breakdown Table */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">Victory Point Breakdown</h2>
        <div className="table-wrapper" tabIndex={0} role="region" aria-label="Game standings table">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Player</th>
                <th>Corporation</th>
                <th>TR</th>
                <th>M</th>
                <th>A</th>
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
                  <td className="font-mono text-xs text-slate-400">#{p.placement}</td>
                  <th scope="row">
                    <Link
                      href={`/players/${encodeURIComponent(p.player_name)}`}
                      className="text-white hover:text-orange-400 hover:underline"
                    >
                      {p.player_name}
                    </Link>
                  </th>
                  <td className="text-slate-300">{p.corporation || "—"}</td>
                  <td className="font-mono tabular-nums text-orange-300">{p.tr}</td>
                  <td className="font-mono tabular-nums text-amber-300">{p.milestones}</td>
                  <td className="font-mono tabular-nums text-yellow-200">{p.awards}</td>
                  <td className="font-mono tabular-nums text-emerald-300">{p.greenery}</td>
                  <td className="font-mono tabular-nums text-slate-300">{p.city}</td>
                  <td className="font-mono tabular-nums text-blue-300">{p.cards}</td>
                  <td className="font-mono text-base font-bold text-white tabular-nums">
                    {p.total}
                  </td>
                  <td className="font-mono text-xs text-slate-400 tabular-nums">
                    {p.megacredits ?? "—"}
                  </td>
                  <td className="font-mono text-xs text-slate-400 tabular-nums">
                    {formatSeconds(p.time_seconds)}
                  </td>
                  <td className="font-mono text-xs text-slate-400 tabular-nums">
                    {p.actions ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* VP Progression + Uploaded Screenshot */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#111827] p-5">
          <h2 className="text-lg font-semibold text-white mb-3">VP Progression by Generation</h2>
          <GenProgressionChart players={game.players} generations={game.generations} />
        </section>

        <section className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#111827] p-5">
          <h2 className="text-lg font-semibold text-white mb-3">Uploaded Screenshot</h2>
          <a
            href={game.screenshot_url}
            target="_blank"
            rel="noreferrer"
            className="block overflow-hidden rounded-lg border border-slate-800 bg-black/40"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={game.screenshot_url}
              alt={`Terraforming Mars standings screenshot for game won by ${game.winner_name}`}
              className="max-h-72 w-full object-contain transition-opacity hover:opacity-90"
            />
          </a>
        </section>
      </div>

      {/* Full Game Log Analytics (if uploaded) */}
      {game.log_summary && <GameLogExplorer log={game.log_summary} />}
    </div>
  );
}
