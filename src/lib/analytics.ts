import type { GameRecord, PlayerAliasRow } from "./types";

export interface LeaderboardEntry {
  name: string;
  games: number;
  wins: number;
  winRate: number;
  avgScore: number;
  bestScore: number;
  avgPlacement: number;
  avgTr: number;
  avgMilestones: number;
  avgAwards: number;
  avgGreenery: number;
  avgCity: number;
  avgCards: number;
  avgTimeSeconds: number | null;
  elo: number;
}

export interface CorpStat {
  corporation: string;
  games: number;
  wins: number;
  winRate: number;
  avgScore: number;
  bestScore: number;
}

export interface HeadToHeadStat {
  playerA: string;
  playerB: string;
  sharedGames: number;
  aAhead: number;
  bAhead: number;
  aWins: number;
  bWins: number;
  avgMargin: number;
}

export interface RecordItem {
  label: string;
  player: string;
  value: number;
  unit: string;
  gameId: string;
}

export function resolveAlias(name: string, aliases: PlayerAliasRow[]): string {
  const lower = name.trim().toLowerCase();
  const hit = aliases.find((a) => a.alias.trim().toLowerCase() === lower);
  return hit ? hit.canonical_name : name.trim();
}

export function normalizeGamesWithAliases(
  games: GameRecord[],
  aliases: PlayerAliasRow[]
): GameRecord[] {
  // First resolve explicit aliases, then unify case-only variants (e.g. "raj" and "Raj")
  // by picking the most common spelling (tie-breaking toward capitalized variants).
  const caseCounts = new Map<string, Map<string, number>>();

  const recordSpelling = (rawName: string) => {
    const resolved = resolveAlias(rawName, aliases);
    const key = resolved.toLowerCase();
    let variants = caseCounts.get(key);
    if (!variants) {
      variants = new Map();
      caseCounts.set(key, variants);
    }
    variants.set(resolved, (variants.get(resolved) ?? 0) + 1);
  };

  for (const g of games) {
    recordSpelling(g.winner_name);
    for (const p of g.players) {
      recordSpelling(p.player_name);
    }
  }

  const canonicalByLower = new Map<string, string>();
  for (const [lower, variants] of caseCounts.entries()) {
    const best = [...variants.entries()].sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      const aHasUpper = /[A-Z]/.test(a[0]) ? 1 : 0;
      const bHasUpper = /[A-Z]/.test(b[0]) ? 1 : 0;
      if (bHasUpper !== aHasUpper) return bHasUpper - aHasUpper;
      return a[0].localeCompare(b[0]);
    })[0][0];
    canonicalByLower.set(lower, best);
  }

  const canonicalize = (rawName: string) => {
    const resolved = resolveAlias(rawName, aliases);
    return canonicalByLower.get(resolved.toLowerCase()) ?? resolved;
  };

  return games.map((g) => ({
    ...g,
    winner_name: canonicalize(g.winner_name),
    players: g.players.map((p) => ({
      ...p,
      player_name: canonicalize(p.player_name),
    })),
  }));
}

export function computeEloRatings(games: GameRecord[], k = 32): Record<string, number> {
  const ratings: Record<string, number> = {};
  const chronological = [...games].sort(
    (a, b) => new Date(a.played_at).getTime() - new Date(b.played_at).getTime()
  );

  for (const game of chronological) {
    const n = game.players.length;
    if (n < 2) continue;

    const deltas: Record<string, number> = {};
    for (const a of game.players) {
      deltas[a.player_name] = 0;
      const ra = ratings[a.player_name] ?? 1500;
      for (const b of game.players) {
        if (a.player_name === b.player_name) continue;
        const rb = ratings[b.player_name] ?? 1500;
        const expected = 1 / (1 + Math.pow(10, (rb - ra) / 400));
        const actual = a.placement < b.placement ? 1 : a.placement === b.placement ? 0.5 : 0;
        deltas[a.player_name] += (k * (actual - expected)) / (n - 1);
      }
    }

    for (const [name, delta] of Object.entries(deltas)) {
      ratings[name] = (ratings[name] ?? 1500) + delta;
    }
  }

  return ratings;
}

export function computeLeaderboard(games: GameRecord[]): LeaderboardEntry[] {
  const eloMap = computeEloRatings(games);
  const acc: Record<
    string,
    {
      games: number;
      wins: number;
      total: number;
      best: number;
      placement: number;
      tr: number;
      milestones: number;
      awards: number;
      greenery: number;
      city: number;
      cards: number;
      timeSum: number;
      timeCount: number;
    }
  > = {};

  for (const g of games) {
    for (const p of g.players) {
      if (!acc[p.player_name]) {
        acc[p.player_name] = {
          games: 0,
          wins: 0,
          total: 0,
          best: -Infinity,
          placement: 0,
          tr: 0,
          milestones: 0,
          awards: 0,
          greenery: 0,
          city: 0,
          cards: 0,
          timeSum: 0,
          timeCount: 0,
        };
      }
      const row = acc[p.player_name];
      row.games += 1;
      if (p.placement === 1) row.wins += 1;
      row.total += p.total;
      if (p.total > row.best) row.best = p.total;
      row.placement += p.placement;
      row.tr += p.tr;
      row.milestones += p.milestones;
      row.awards += p.awards;
      row.greenery += p.greenery;
      row.city += p.city;
      row.cards += p.cards;
      if (p.time_seconds !== null && p.time_seconds !== undefined) {
        row.timeSum += p.time_seconds;
        row.timeCount += 1;
      }
    }
  }

  return Object.entries(acc)
    .map(([name, s]) => ({
      name,
      games: s.games,
      wins: s.wins,
      winRate: s.games > 0 ? s.wins / s.games : 0,
      avgScore: s.total / s.games,
      bestScore: s.best,
      avgPlacement: s.placement / s.games,
      avgTr: s.tr / s.games,
      avgMilestones: s.milestones / s.games,
      avgAwards: s.awards / s.games,
      avgGreenery: s.greenery / s.games,
      avgCity: s.city / s.games,
      avgCards: s.cards / s.games,
      avgTimeSeconds: s.timeCount > 0 ? s.timeSum / s.timeCount : null,
      elo: Math.round(eloMap[name] ?? 1500),
    }))
    .sort((a, b) => b.elo - a.elo || b.wins - a.wins);
}

export function computeCorpStats(games: GameRecord[], playerFilter?: string): CorpStat[] {
  const acc: Record<string, { games: number; wins: number; total: number; best: number }> = {};

  for (const g of games) {
    for (const p of g.players) {
      if (playerFilter && p.player_name.toLowerCase() !== playerFilter.toLowerCase()) continue;
      const corp = p.corporation.trim() || "Unknown";
      if (!acc[corp]) acc[corp] = { games: 0, wins: 0, total: 0, best: -Infinity };
      acc[corp].games += 1;
      if (p.placement === 1) acc[corp].wins += 1;
      acc[corp].total += p.total;
      if (p.total > acc[corp].best) acc[corp].best = p.total;
    }
  }

  return Object.entries(acc)
    .map(([corporation, s]) => ({
      corporation,
      games: s.games,
      wins: s.wins,
      winRate: s.games > 0 ? s.wins / s.games : 0,
      avgScore: s.total / s.games,
      bestScore: s.best,
    }))
    .sort((a, b) => b.games - a.games || b.winRate - a.winRate || b.avgScore - a.avgScore);
}

export function computeHeadToHead(
  games: GameRecord[],
  playerA: string,
  playerB: string
): HeadToHeadStat {
  let sharedGames = 0;
  let aAhead = 0;
  let bAhead = 0;
  let aWins = 0;
  let bWins = 0;
  let marginSum = 0;

  for (const g of games) {
    const a = g.players.find((p) => p.player_name.toLowerCase() === playerA.toLowerCase());
    const b = g.players.find((p) => p.player_name.toLowerCase() === playerB.toLowerCase());
    if (!a || !b) continue;
    sharedGames += 1;
    if (a.placement < b.placement) aAhead += 1;
    else if (b.placement < a.placement) bAhead += 1;
    if (a.placement === 1) aWins += 1;
    if (b.placement === 1) bWins += 1;
    marginSum += a.total - b.total;
  }

  return {
    playerA,
    playerB,
    sharedGames,
    aAhead,
    bAhead,
    aWins,
    bWins,
    avgMargin: sharedGames > 0 ? marginSum / sharedGames : 0,
  };
}

export function computeRecords(games: GameRecord[]): RecordItem[] {
  if (!games.length) return [];

  const records: RecordItem[] = [];
  const allRows = games.flatMap((g) => g.players.map((p) => ({ g, p })));

  const addMax = (
    label: string,
    getter: (p: GameRecord["players"][number]) => number | null,
    unit = "VP"
  ) => {
    let best: { g: GameRecord; p: GameRecord["players"][number]; val: number } | null = null;
    for (const item of allRows) {
      const val = getter(item.p);
      if (val === null || val === undefined) continue;
      if (!best || val > best.val) best = { ...item, val };
    }
    if (best) {
      records.push({
        label,
        player: best.p.player_name,
        value: best.val,
        unit,
        gameId: best.g.id,
      });
    }
  };

  addMax("Highest Score", (p) => p.total, "VP");
  addMax("Highest Terraform Rating", (p) => p.tr, "TR");
  addMax("Most Card VP", (p) => p.cards, "VP");
  addMax("Most Greenery VP", (p) => p.greenery, "VP");
  addMax("Most City VP", (p) => p.city, "VP");
  addMax("Most Actions", (p) => p.actions, "actions");

  return records;
}
