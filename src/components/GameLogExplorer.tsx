"use client";

import { Award, Compass, Flag, Search, Swords } from "lucide-react";
import { useMemo, useState } from "react";
import { CardsPerGenChart } from "@/components/Charts";
import type { ParsedGameLog } from "@/lib/types";

export function GameLogExplorer({ log }: { log: ParsedGameLog }) {
  const [playerFilter, setPlayerFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const filteredPlays = useMemo(() => {
    const q = search.trim().toLowerCase();
    return log.cardPlays.filter((c) => {
      if (playerFilter !== "all" && c.player !== playerFilter) return false;
      if (q && !c.card.toLowerCase().includes(q) && !c.player.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [log.cardPlays, playerFilter, search]);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-white">Full Game Log Analytics</h2>
          <p className="text-xs text-slate-400">
            Parsed from {log.totalLines} log lines · {log.cardPlays.length} project cards played
            {log.herokuGameId ? ` · Game ID: ${log.herokuGameId}` : ""}
          </p>
        </div>
      </div>

      {/* Milestones & Awards */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-300">
            <Flag className="h-4 w-4" aria-hidden="true" />
            Milestones Claimed ({log.milestones.length})
          </h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {log.milestones.length > 0 ? (
              log.milestones.map((m, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs text-amber-100"
                >
                  <strong>{m.name}</strong>
                  <span className="text-amber-300/80">
                    · {m.player} (Gen {m.generation})
                  </span>
                </span>
              ))
            ) : (
              <span className="text-xs text-slate-400">No milestones recorded in log.</span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-blue-300">
            <Award className="h-4 w-4" aria-hidden="true" />
            Awards Funded ({log.awards.length})
          </h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {log.awards.length > 0 ? (
              log.awards.map((a, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-xs text-blue-100"
                >
                  <strong>{a.name}</strong>
                  <span className="text-blue-300/80">
                    · {a.player} (Gen {a.generation})
                  </span>
                </span>
              ))
            ) : (
              <span className="text-xs text-slate-400">No awards recorded in log.</span>
            )}
          </div>
        </div>
      </div>

      {/* Per-Player Log Summary Table */}
      <div className="table-wrapper" tabIndex={0} role="region" aria-label="Game log player telemetry">
        <table className="data-table">
          <thead>
            <tr>
              <th>Player</th>
              <th>Preludes</th>
              <th>Cards Played</th>
              <th>Kept / Bought / Drawn</th>
              <th>Colonies &amp; Trades</th>
              <th>Tiles (O/C/G/S)</th>
              <th>Attacks (Dealt / Recv)</th>
            </tr>
          </thead>
          <tbody>
            {Object.values(log.playerSummaries).map((p) => (
              <tr key={p.name}>
                <th scope="row">{p.name}</th>
                <td className="text-xs text-slate-300">
                  {p.preludes.length ? p.preludes.join(", ") : "—"}
                </td>
                <td className="font-mono font-semibold text-white tabular-nums">
                  {p.cardsPlayedCount}
                </td>
                <td className="font-mono text-xs text-slate-300 tabular-nums">
                  {p.cardsKeptGen1} / {p.cardsBought} / {p.cardsDrawn}
                </td>
                <td className="text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1">
                    <Compass className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    {p.coloniesBuilt.length ? p.coloniesBuilt.join(", ") : "0 colonies"} ·{" "}
                    {p.tradesCount} trades
                  </span>
                </td>
                <td className="font-mono text-xs text-slate-300 tabular-nums">
                  {p.tilesPlaced.ocean} / {p.tilesPlaced.city} / {p.tilesPlaced.greenery} /{" "}
                  {p.tilesPlaced.special}
                </td>
                <td className="font-mono text-xs tabular-nums">
                  <span className="text-orange-400">{p.attacksDealt}</span>
                  {" / "}
                  <span className="text-red-400">{p.attacksReceived}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Cards Played per Generation + Take-That Attacks */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#111827] p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Project Cards Played per Generation</h3>
          <CardsPerGenChart log={log} />
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#111827] p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-red-300 mb-3">
            <Swords className="h-4 w-4" aria-hidden="true" />
            Take-That &amp; Resource Attacks ({log.attacks.length})
          </h3>
          {log.attacks.length === 0 ? (
            <p className="text-xs text-slate-400">Peaceful game — no direct attacks logged.</p>
          ) : (
            <ul className="max-h-64 space-y-2 overflow-y-auto pr-1 text-xs">
              {log.attacks.map((atk, idx) => (
                <li
                  key={idx}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0d1424] px-3 py-2"
                >
                  <span>
                    <strong className="text-orange-300">{atk.attacker}</strong>{" "}
                    {atk.kind === "stole"
                      ? "stole"
                      : atk.kind === "removed_resource"
                      ? "removed"
                      : "destroyed"}{" "}
                    <span className="font-mono text-white">
                      {atk.amount} {atk.resource}
                    </span>{" "}
                    from <strong className="text-red-300">{atk.victim}</strong>
                  </span>
                  <span className="font-mono text-slate-500">G{atk.generation}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Searchable Card Play Log */}
      <div className="rounded-xl border border-slate-800 bg-[#111827] p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-sm font-semibold text-white">
            Card Play Timeline ({filteredPlays.length} of {log.cardPlays.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search card name..."
                aria-label="Search played cards"
                className="min-h-[36px] rounded-lg border border-slate-700 bg-[#0a101d] pl-8 pr-3 text-xs text-white placeholder:text-slate-500"
              />
            </div>
            <select
              aria-label="Filter cards by player"
              value={playerFilter}
              onChange={(e) => setPlayerFilter(e.target.value)}
              className="min-h-[36px] rounded-lg border border-slate-700 bg-[#0a101d] px-3 text-xs text-white"
            >
              <option value="all">All players</option>
              {log.players.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-wrapper max-h-80" tabIndex={0} role="region" aria-label="Played cards">
          <table className="data-table">
            <thead>
              <tr>
                <th>Gen</th>
                <th>Player</th>
                <th>Card</th>
                <th>Cost Paid</th>
              </tr>
            </thead>
            <tbody>
              {filteredPlays.map((c, idx) => (
                <tr key={idx}>
                  <td className="font-mono text-xs text-slate-400">G{c.generation}</td>
                  <th scope="row">{c.player}</th>
                  <td className="text-slate-100">{c.card}</td>
                  <td className="font-mono text-xs text-slate-400 tabular-nums">
                    {[
                      c.mcSpent ? `${c.mcSpent} M€` : null,
                      c.steelSpent ? `${c.steelSpent} Steel` : null,
                      c.titaniumSpent ? `${c.titaniumSpent} Ti` : null,
                    ]
                      .filter(Boolean)
                      .join(" + ") || "0 M€"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
