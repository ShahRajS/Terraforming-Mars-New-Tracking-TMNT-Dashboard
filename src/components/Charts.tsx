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
import type { LeaderboardEntry } from "@/lib/analytics";
import type { GamePlayerRow, ParsedGameLog } from "@/lib/types";

const PLAYER_COLORS = ["#f97316", "#38bdf8", "#a855f7", "#10b981", "#f43f5e", "#eab308"];

const TOOLTIP_STYLE = {
  backgroundColor: "#0f172a",
  border: "1px solid rgba(148,163,184,0.25)",
  borderRadius: "0.5rem",
  color: "#f8fafc",
  fontSize: "12px",
};

export function VpBreakdownChart({ entries }: { entries: LeaderboardEntry[] }) {
  const data = entries.slice(0, 8).map((e) => ({
    name: e.name,
    TR: Number(e.avgTr.toFixed(1)),
    Milestones: Number(e.avgMilestones.toFixed(1)),
    Awards: Number(e.avgAwards.toFixed(1)),
    Greenery: Number(e.avgGreenery.toFixed(1)),
    City: Number(e.avgCity.toFixed(1)),
    Cards: Number(e.avgCards.toFixed(1)),
  }));

  if (!data.length) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-400">
        No game data yet.
      </div>
    );
  }

  return (
    <div className="h-72 w-full" aria-label="Average victory point breakdown by player">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
          <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
          <YAxis stroke="#94a3b8" fontSize={12} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar dataKey="TR" stackId="vp" fill="#ea580c" />
          <Bar dataKey="Milestones" stackId="vp" fill="#f59e0b" />
          <Bar dataKey="Awards" stackId="vp" fill="#eab308" />
          <Bar dataKey="Greenery" stackId="vp" fill="#10b981" />
          <Bar dataKey="City" stackId="vp" fill="#64748b" />
          <Bar dataKey="Cards" stackId="vp" fill="#3b82f6" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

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
      <div className="flex h-56 items-center justify-center text-sm text-slate-400">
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
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
          <XAxis dataKey="gen" stroke="#94a3b8" fontSize={12} />
          <YAxis stroke="#94a3b8" fontSize={12} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          {players.map((p, i) => (
            <Line
              key={p.player_name}
              type="monotone"
              dataKey={p.player_name}
              stroke={PLAYER_COLORS[i % PLAYER_COLORS.length]}
              strokeWidth={2.5}
              dot={{ r: 3.5 }}
              activeDot={{ r: 5.5 }}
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
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
          <XAxis dataKey="gen" stroke="#94a3b8" fontSize={12} />
          <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          {log.players.map((p, i) => (
            <Bar
              key={p}
              dataKey={p}
              fill={PLAYER_COLORS[i % PLAYER_COLORS.length]}
              radius={[3, 3, 0, 0]}
            />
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
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
          <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} />
          <YAxis stroke="#94a3b8" fontSize={12} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Line
            type="monotone"
            dataKey="score"
            name="Total VP"
            stroke="#f97316"
            strokeWidth={2.5}
            dot={{ r: 4, fill: "#f97316" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
