"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { computeEloHistory } from "@/lib/extended-analytics";
import type { GameRecord } from "@/lib/types";

const PLAYER_COLORS = [
  "#E0693A",
  "#4A86E8",
  "#5DB97E",
  "#E8A03A",
  "#8C97A8",
  "#F0D060",
  "#D97BA8",
  "#68C4C4",
];

const TOOLTIP_STYLE = {
  backgroundColor: "#1B100E",
  border: "1px solid #4A2C24",
  borderRadius: "4px",
  color: "#F1E2CF",
  fontSize: "13px",
};

export type EloPlayerCountFilter = "all" | "2p" | "3p+";

export interface EloHistoryChartProps {
  games: GameRecord[];
  defaultMarginWeighted?: boolean;
  defaultPlayerCountFilter?: EloPlayerCountFilter;
}

const FILTER_OPTIONS: { value: EloPlayerCountFilter; label: string }[] = [
  { value: "all", label: "All games" },
  { value: "2p", label: "2P only" },
  { value: "3p+", label: "3P+ only" },
];

export function EloHistoryChart({
  games,
  defaultMarginWeighted = false,
  defaultPlayerCountFilter = "all",
}: EloHistoryChartProps) {
  const [marginWeighted, setMarginWeighted] = useState(defaultMarginWeighted);
  const [playerCountFilter, setPlayerCountFilter] =
    useState<EloPlayerCountFilter>(defaultPlayerCountFilter);

  const history = useMemo(
    () => computeEloHistory(games, { marginWeighted, playerCountFilter }),
    [games, marginWeighted, playerCountFilter]
  );

  const chartData = useMemo(() => {
    if (history.points.length === 0) return [];
    const baseline: Record<string, number | string> = { label: "Start" };
    for (const player of history.players) {
      baseline[player] = 1500;
    }
    return [
      baseline,
      ...history.points.map((pt) => {
        const row: Record<string, number | string> = { label: pt.label };
        for (const player of history.players) {
          if (pt.ratings[player] !== undefined) {
            row[player] = pt.ratings[player];
          }
        }
        return row;
      }),
    ];
  }, [history]);

  return (
    <section className="rounded border border-line bg-panel p-5">
      <div className="mb-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="num m-0 text-[32px] leading-none text-ink">Elo rating trajectory</h2>
          <p className="mt-1 text-sm text-muted">
            {marginWeighted
              ? "Margin-weighted Elo (larger VP margins amplify rating shifts)."
              : "Standard multiplayer pairwise Elo starting from 1500."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Player count filter */}
          <div
            role="group"
            aria-label="Filter games by player count"
            className="inline-flex rounded border border-line bg-oxide p-0.5"
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = playerCountFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPlayerCountFilter(opt.value)}
                  className={`min-h-[36px] rounded px-3 text-sm font-medium transition-colors ${
                    active
                      ? "bg-accent text-oxide"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Margin-weighted toggle */}
          <button
            type="button"
            aria-pressed={marginWeighted}
            onClick={() => setMarginWeighted((prev) => !prev)}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded border px-3 text-sm font-medium transition-colors ${
              marginWeighted
                ? "border-accent bg-accent/20 text-ink"
                : "border-line bg-oxide text-ink-soft hover:border-accent/60 hover:text-ink"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 rounded-full ${
                marginWeighted ? "bg-accent" : "bg-line"
              }`}
            />
            Margin-weighted
          </button>
        </div>
      </div>

      {history.points.length === 0 ? (
        <div className="flex h-64 items-center justify-center rounded border border-line bg-oxide/60 px-4 text-center text-sm text-muted">
          No {playerCountFilter === "all" ? "" : `${playerCountFilter.toUpperCase()} `}games
          recorded yet to plot Elo history.
        </div>
      ) : (
        <>
          <div className="h-72 w-full" aria-label="Elo rating history chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 16, left: -6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#4A2C24" />
                <XAxis dataKey="label" stroke="#B79C86" fontSize={12} />
                <YAxis
                  stroke="#B79C86"
                  fontSize={12}
                  domain={["auto", "auto"]}
                  allowDecimals={false}
                />
                <ReferenceLine y={1500} stroke="#4A2C24" strokeDasharray="4 4" />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: "13px", color: "#D9C3AD" }} />
                {history.players.map((player, idx) => (
                  <Line
                    key={player}
                    type="monotone"
                    dataKey={player}
                    stroke={PLAYER_COLORS[idx % PLAYER_COLORS.length]}
                    strokeWidth={2.5}
                    dot={{ r: 3.5 }}
                    activeDot={{ r: 5 }}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
            {history.players.map((player, idx) => (
              <span
                key={player}
                className="inline-flex items-center gap-2 rounded border border-line bg-oxide px-3 py-1 text-sm text-ink"
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: PLAYER_COLORS[idx % PLAYER_COLORS.length] }}
                />
                <span className="font-medium">{player}</span>
                <span className="num text-lg leading-none text-accent">
                  {history.finalRatings[player]}
                </span>
              </span>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
