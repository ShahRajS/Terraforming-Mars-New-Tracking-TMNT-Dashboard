import type { LeaderboardEntry } from "./analytics";
import type { GameRecord } from "./types";

const FORMULA_TRIGGER_RE = /^[\t\r ]*[=+\-@]|^[\t\r]/;

/**
 * Escapes a single CSV cell per RFC 4180 and neutralizes spreadsheet formula
 * injection when a string value begins with =, +, -, @, tab, or CR (even after
 * leading spaces).
 */
export function escapeCsvCell(
  value: string | number | boolean | null | undefined
): string {
  if (value === null || value === undefined) return "";

  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }

  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }

  let str = String(value);

  if (FORMULA_TRIGGER_RE.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

function buildCsvRow(
  cells: Array<string | number | boolean | null | undefined>
): string {
  return cells.map(escapeCsvCell).join(",");
}

export const GAMES_CSV_HEADERS = [
  "game_id",
  "played_at",
  "generations",
  "winner_name",
  "heroku_game_id",
  "has_log",
  "placement",
  "player_name",
  "corporation",
  "tr",
  "milestones",
  "awards",
  "greenery",
  "city",
  "cards",
  "escape_penalty",
  "total",
  "megacredits",
  "time_seconds",
  "actions",
  "notes",
] as const;

/**
 * Converts a list of games into a tidy CSV string with one row per player
 * participation.
 */
export function gamesToCsv(games: GameRecord[]): string {
  const lines: string[] = [buildCsvRow([...GAMES_CSV_HEADERS])];

  for (const game of games) {
    const hasLog = Boolean(game.log_summary || game.log_url);
    for (const player of game.players) {
      lines.push(
        buildCsvRow([
          game.id,
          game.played_at,
          game.generations,
          game.winner_name,
          game.heroku_game_id,
          hasLog,
          player.placement,
          player.player_name,
          player.corporation,
          player.tr,
          player.milestones,
          player.awards,
          player.greenery,
          player.city,
          player.cards,
          player.escape_penalty,
          player.total,
          player.megacredits,
          player.time_seconds,
          player.actions,
          game.notes,
        ])
      );
    }
  }

  return lines.join("\n");
}

export const LEADERBOARD_CSV_HEADERS = [
  "rank",
  "player",
  "elo",
  "wins",
  "games",
  "win_rate_pct",
  "avg_score",
  "best_score",
  "avg_placement",
  "avg_tr",
  "avg_milestones",
  "avg_awards",
  "avg_greenery",
  "avg_city",
  "avg_cards",
  "avg_time_seconds",
] as const;

/**
 * Converts leaderboard standings into a CSV string.
 */
export function leaderboardToCsv(entries: LeaderboardEntry[]): string {
  const lines: string[] = [buildCsvRow([...LEADERBOARD_CSV_HEADERS])];

  entries.forEach((entry, index) => {
    lines.push(
      buildCsvRow([
        index + 1,
        entry.name,
        entry.elo,
        entry.wins,
        entry.games,
        Number((entry.winRate * 100).toFixed(1)),
        Number(entry.avgScore.toFixed(2)),
        entry.bestScore,
        Number(entry.avgPlacement.toFixed(2)),
        Number(entry.avgTr.toFixed(2)),
        Number(entry.avgMilestones.toFixed(2)),
        Number(entry.avgAwards.toFixed(2)),
        Number(entry.avgGreenery.toFixed(2)),
        Number(entry.avgCity.toFixed(2)),
        Number(entry.avgCards.toFixed(2)),
        entry.avgTimeSeconds !== null ? Math.round(entry.avgTimeSeconds) : "",
      ])
    );
  });

  return lines.join("\n");
}

/**
 * Serializes games into pretty-printed JSON for client download.
 */
export function gamesToJson(games: GameRecord[]): string {
  return JSON.stringify(games, null, 2);
}

/**
 * Serializes leaderboard entries into pretty-printed JSON for client download.
 */
export function leaderboardToJson(entries: LeaderboardEntry[]): string {
  return JSON.stringify(entries, null, 2);
}

/**
 * Triggers a browser file download from an in-memory string payload.
 * No-ops safely during SSR.
 */
export function downloadBlob(
  filename: string,
  content: string,
  mime: string
): void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = "noopener";
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    URL.revokeObjectURL(url);
  }
}
