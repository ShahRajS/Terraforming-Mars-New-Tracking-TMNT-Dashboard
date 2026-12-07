"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { GamePlayerRow, ParsedGameLog } from "@/lib/types";

const PLAYER_COLORS = ["#E0693A", "#4A86E8", "#5DB97E", "#E8A03A", "#8C97A8", "#F0D060"];

const TOOLTIP_STYLE = {
  backgroundColor: "#1B100E",
  border: "1px solid #4A2C24",
  borderRadius: "4px",
  color: "#F1E2CF",
  fontSize: "13px",
};

export function GenProgressionChart({
  players,
  generations,
}: {
  players: GamePlayerRow[];
  generations: number;
}) {
  const hasData = players.some((p) => p.vp_by_generation && p.vp_by_generation.length > 0);
  if (!hasData) {
    return (
      <div className="flex h-56 items-center justify-center text-sm text-muted">
        Per-generation VP curve was not extracted for this game.
      </div>
    );
  }

  const maxLen = Math.max(
    generations,
    ...players.map((p) => p.vp_by_generation?.length ?? 0)
  );
  const data = Array.from({ length: maxLen }, (_, idx) => {
    const row: Record<string, number | string> = { gen: `Gen ${idx + 1}` };
    for (const p of players) {
      if (p.vp_by_generation?.[idx] !== undefined) {
        row[p.player_name] = p.vp_by_generation[idx];
      }
    }
    return row;
  });

  return (
    <div className="h-72 w-full" aria-label="Victory points per generation">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#4A2C24" />
          <XAxis dataKey="gen" stroke="#B79C86" fontSize={12} />
          <YAxis stroke="#B79C86" fontSize={12} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: "13px", color: "#D9C3AD" }} />
          {players.map((p, i) => (
            <Line
              key={p.player_name}
              type="monotone"
              dataKey={p.player_name}
              stroke={PLAYER_COLORS[i % PLAYER_COLORS.length]}
              strokeWidth={2.5}
              dot={{ r: 3.5 }}
              activeDot={{ r: 5 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CardsPerGenChart({ log }: { log: ParsedGameLog }) {
  const gens = Array.from({ length: log.generations }, (_, i) => i + 1);
  const data = gens.map((g) => {
    const row: Record<string, number | string> = { gen: `Gen ${g}` };
    for (const p of log.players) {
      row[p] = log.cardsPlayedByGen[g]?.[p] ?? 0;
    }
    return row;
  });

  return (
    <div className="h-64 w-full" aria-label="Project cards played per generation">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#4A2C24" />
          <XAxis dataKey="gen" stroke="#B79C86" fontSize={12} />
          <YAxis allowDecimals={false} stroke="#B79C86" fontSize={12} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: "13px", color: "#D9C3AD" }} />
          {log.players.map((p, i) => (
            <Bar key={p} dataKey={p} fill={PLAYER_COLORS[i % PLAYER_COLORS.length]} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PlayerTrendChart({
  points,
}: {
  points: { label: string; score: number; placement: number; corp: string }[];
}) {
  if (!points.length) return null;

  return (
    <div className="h-64 w-full" aria-label="Player score trend across games">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#4A2C24" />
          <XAxis dataKey="label" stroke="#B79C86" fontSize={12} />
          <YAxis stroke="#B79C86" fontSize={12} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Line
            type="monotone"
            dataKey="score"
            name="Total VP"
            stroke="#E0693A"
            strokeWidth={2.5}
            dot={{ r: 4, fill: "#E0693A" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
