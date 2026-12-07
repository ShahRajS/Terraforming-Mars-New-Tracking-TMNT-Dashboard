"use client";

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
      <div>
        <h2 className="num m-0 text-[36px] leading-none text-ink">Full game log analytics</h2>
        <p className="mt-1 text-sm text-muted">
          Parsed from {log.totalLines} log lines, {log.cardPlays.length} project cards played
          {log.herokuGameId ? ` (Game ID ${log.herokuGameId})` : ""}.
        </p>
      </div>

      {/* Milestones & Awards */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded bg-panel p-5">
          <h3 className="num m-0 text-[26px] leading-none" style={{ color: "var(--vp-milestones)" }}>
            Milestones claimed ({log.milestones.length})
          </h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {log.milestones.length > 0 ? (
              log.milestones.map((m, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1.5 rounded border border-line bg-oxide px-3 py-1 text-sm text-ink"
                >
                  <strong className="font-semibold">{m.name}</strong>
                  <span className="text-muted">
                    {m.player}, Gen {m.generation}
                  </span>
                </span>
              ))
            ) : (
              <span className="text-sm text-muted">No milestones recorded in log.</span>
            )}
          </div>
        </div>

        <div className="rounded bg-panel p-5">
          <h3 className="num m-0 text-[26px] leading-none" style={{ color: "var(--vp-awards)" }}>
            Awards funded ({log.awards.length})
          </h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {log.awards.length > 0 ? (
              log.awards.map((a, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1.5 rounded border border-line bg-oxide px-3 py-1 text-sm text-ink"
                >
                  <strong className="font-semibold">{a.name}</strong>
                  <span className="text-muted">
                    {a.player}, Gen {a.generation}
                  </span>
                </span>
              ))
            ) : (
              <span className="text-sm text-muted">No awards recorded in log.</span>
            )}
          </div>
        </div>
      </div>

      {/* Per-Player Log Summary Table */}
      <div className="table-wrapper" tabIndex={0} role="region" aria-label="Game log player telemetry">
        <table className="data-table min-w-[760px]">
          <thead>
            <tr>
              <th>Player</th>
              <th>Preludes</th>
              <th>Cards played</th>
              <th>Kept / Bought / Drawn</th>
              <th>Colonies and trades</th>
              <th>Tiles (O / C / G / S)</th>
              <th>Attacks (Dealt / Recv)</th>
            </tr>
          </thead>
          <tbody>
            {Object.values(log.playerSummaries).map((p) => (
              <tr key={p.name}>
                <th scope="row">{p.name}</th>
                <td className="text-sm text-ink-soft">
                  {p.preludes.length ? p.preludes.join(", ") : "—"}
                </td>
                <td className="num text-[22px] text-ink">{p.cardsPlayedCount}</td>
                <td className="tabular-nums text-sm text-ink-soft">
                  {p.cardsKeptGen1} / {p.cardsBought} / {p.cardsDrawn}
                </td>
                <td className="text-sm text-ink-soft">
                  {p.coloniesBuilt.length ? p.coloniesBuilt.join(", ") : "0 colonies"},{" "}
                  {p.tradesCount} trades
                </td>
                <td className="tabular-nums text-sm text-ink-soft">
                  {p.tilesPlaced.ocean} / {p.tilesPlaced.city} / {p.tilesPlaced.greenery} /{" "}
                  {p.tilesPlaced.special}
                </td>
                <td className="tabular-nums text-sm">
                  <span className="font-semibold text-accent">{p.attacksDealt}</span>
                  {" / "}
                  <span className="text-ink-soft">{p.attacksReceived}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Cards Played per Generation + Take-That Attacks */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded bg-panel p-5 lg:col-span-7">
          <h3 className="num m-0 mb-3 text-[28px] leading-none text-ink">
            Project cards played per generation
          </h3>
          <CardsPerGenChart log={log} />
        </div>

        <div className="rounded bg-panel p-5 lg:col-span-5">
          <h3 className="num m-0 mb-3 text-[28px] leading-none text-ink">
            Take-that attacks ({log.attacks.length})
          </h3>
          {log.attacks.length === 0 ? (
            <p className="text-sm text-muted">Peaceful game — no direct attacks logged.</p>
          ) : (
            <ul className="max-h-64 space-y-2 overflow-y-auto pr-1 text-sm">
              {log.attacks.map((atk, idx) => (
                <li
                  key={idx}
                  className="flex items-center justify-between gap-2 border-b border-line pb-2 last:border-b-0"
                >
                  <span className="text-ink-soft">
                    <strong className="font-semibold text-accent">{atk.attacker}</strong>{" "}
                    {atk.kind === "stole"
                      ? "stole"
                      : atk.kind === "removed_resource"
                      ? "removed"
                      : "destroyed"}{" "}
                    <span className="font-semibold text-ink tabular-nums">
                      {atk.amount} {atk.resource}
                    </span>{" "}
                    from <strong className="font-semibold text-ink">{atk.victim}</strong>
                  </span>
                  <span className="shrink-0 tabular-nums text-xs text-muted">
                    Gen {atk.generation}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Searchable Card Play Log */}
      <div className="space-y-4 rounded bg-panel p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="num m-0 text-[28px] leading-none text-ink">
            Card play timeline ({filteredPlays.length} of {log.cardPlays.length})
          </h3>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search card name"
              aria-label="Search played cards"
              className="field-input w-48"
            />
            <select
              aria-label="Filter cards by player"
              value={playerFilter}
              onChange={(e) => setPlayerFilter(e.target.value)}
              className="field-input w-40"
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

        <div
          className="table-wrapper max-h-80 border border-line"
          tabIndex={0}
          role="region"
          aria-label="Played cards"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Gen</th>
                <th>Player</th>
                <th>Card</th>
                <th>Cost paid</th>
              </tr>
            </thead>
            <tbody>
              {filteredPlays.map((c, idx) => (
                <tr key={idx}>
                  <td className="tabular-nums text-sm text-muted">Gen {c.generation}</td>
                  <th scope="row">{c.player}</th>
                  <td className="text-ink">{c.card}</td>
                  <td className="tabular-nums text-sm text-muted">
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
