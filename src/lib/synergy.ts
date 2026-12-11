import type { GameRecord } from "./types";

export interface SynergyCell {
  player: string;
  corporation: string;
  games: number;
  wins: number;
  winRate: number;
  avgVp: number;
  bestVp: number;
}

export interface PlayerSynergyProfile {
  player: string;
  signatureCorp: SynergyCell | null;
  cursedCorp: SynergyCell | null;
  cells: SynergyCell[];
}

export interface PlayerCorpSynergyMatrixData {
  players: string[];
  corporations: string[];
  lookup: Record<string, Record<string, SynergyCell>>;
  profiles: PlayerSynergyProfile[];
}

/**
 * Builds a Player × Corporation synergy matrix and identifies each player's
 * signature corp (best winning record) and cursed corp (0% win rate in 2+ games).
 */
export function computePlayerCorpSynergy(games: GameRecord[]): PlayerCorpSynergyMatrixData {
  const acc: Record<
    string,
    Record<string, { games: number; wins: number; vpSum: number; bestVp: number }>
  > = {};
  const playerTotals: Record<string, number> = {};
  const corpTotals: Record<string, number> = {};

  for (const g of games) {
    for (const p of g.players) {
      const player = p.player_name.trim();
      const corp = p.corporation.trim();
      if (!player || !corp) continue;

      playerTotals[player] = (playerTotals[player] ?? 0) + 1;
      corpTotals[corp] = (corpTotals[corp] ?? 0) + 1;

      if (!acc[player]) acc[player] = {};
      if (!acc[player][corp]) {
        acc[player][corp] = { games: 0, wins: 0, vpSum: 0, bestVp: -Infinity };
      }

      const cell = acc[player][corp];
      cell.games += 1;
      if (p.placement === 1) cell.wins += 1;
      cell.vpSum += p.total;
      if (p.total > cell.bestVp) cell.bestVp = p.total;
    }
  }

  const players = Object.keys(playerTotals).sort(
    (a, b) => playerTotals[b] - playerTotals[a] || a.localeCompare(b)
  );
  const corporations = Object.keys(corpTotals).sort(
    (a, b) => corpTotals[b] - corpTotals[a] || a.localeCompare(b)
  );

  const lookup: Record<string, Record<string, SynergyCell>> = {};
  const profiles: PlayerSynergyProfile[] = [];

  for (const player of players) {
    lookup[player] = {};
    const cells: SynergyCell[] = [];

    for (const [corp, s] of Object.entries(acc[player] ?? {})) {
      const cell: SynergyCell = {
        player,
        corporation: corp,
        games: s.games,
        wins: s.wins,
        winRate: s.games > 0 ? s.wins / s.games : 0,
        avgVp: s.games > 0 ? s.vpSum / s.games : 0,
        bestVp: s.bestVp === -Infinity ? 0 : s.bestVp,
      };
      lookup[player][corp] = cell;
      cells.push(cell);
    }

    const winningCells = cells
      .filter((c) => c.wins > 0)
      .sort(
        (a, b) =>
          b.winRate - a.winRate ||
          b.wins - a.wins ||
          b.avgVp - a.avgVp ||
          a.corporation.localeCompare(b.corporation)
      );

    const cursedCells = cells
      .filter((c) => c.wins === 0 && c.games >= 2)
      .sort(
        (a, b) =>
          b.games - a.games ||
          a.avgVp - b.avgVp ||
          a.corporation.localeCompare(b.corporation)
      );

    profiles.push({
      player,
      signatureCorp: winningCells[0] ?? null,
      cursedCorp: cursedCells[0] ?? null,
      cells,
    });
  }

  return { players, corporations, lookup, profiles };
}
