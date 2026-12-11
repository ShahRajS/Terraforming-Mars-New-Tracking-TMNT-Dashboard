import type { GamePlayerRow, GameRecord } from "./types";

export interface CardStat {
  card: string;
  plays: number;
  wins: number;
  winRate: number;
  avgGeneration: number;
  avgScore: number;
  avgMcSpent: number;
  avgSteelSpent: number;
  avgTitaniumSpent: number;
}

export interface PreludeStat {
  prelude: string;
  games: number;
  wins: number;
  winRate: number;
  avgScore: number;
  bestScore: number;
}

export interface MilestoneStat {
  name: string;
  claims: number;
  wins: number;
  winRate: number;
  avgClaimGen: number;
  earliestGen: number;
  latestGen: number;
  topClaimer: string | null;
  topClaimerCount: number;
  avgVp: number;
}

export interface AwardStat {
  name: string;
  fundings: number;
  funderWins: number;
  winRate: number;
  avgFundGen: number;
  earliestGen: number;
  latestGen: number;
  topFunder: string | null;
  topFunderCount: number;
  avgVp: number;
}

export interface MilestoneAwardStats {
  milestones: MilestoneStat[];
  awards: AwardStat[];
  overallMilestoneWinRate: number;
  overallAwardFunderWinRate: number;
}

export interface AttackerStat {
  player: string;
  attacksDealt: number;
  totalAmount: number;
  plantsDestroyed: number;
  mcDestroyed: number;
  otherDestroyed: number;
  topVictim: string | null;
}

export interface VictimStat {
  player: string;
  attacksReceived: number;
  totalAmountLost: number;
  plantsLost: number;
  mcLost: number;
  otherLost: number;
  topAttacker: string | null;
}

export interface AttackRivalry {
  playerA: string;
  playerB: string;
  totalAttacks: number;
  aToB: number;
  bToA: number;
  totalAmount: number;
  plantsAmount: number;
  mcAmount: number;
}

export interface GlobalAttackStats {
  totalAttacks: number;
  gamesWithLogs: number;
  totalPlantsDestroyed: number;
  totalMcDestroyed: number;
  totalOtherDestroyed: number;
  byResource: Record<string, number>;
  attackers: AttackerStat[];
  victims: VictimStat[];
  rivalries: AttackRivalry[];
}

export interface EloHistoryOptions {
  marginWeighted?: boolean;
  playerCountFilter?: "all" | "2p" | "3p+";
  k?: number;
}

export interface EloHistoryPoint {
  gameId: string;
  playedAt: string;
  label: string;
  gameIndex: number;
  playerCount: number;
  ratings: Record<string, number>;
}

export interface EloHistoryResult {
  points: EloHistoryPoint[];
  players: string[];
  finalRatings: Record<string, number>;
}

function resolveGamePlayer(game: GameRecord, rawName: string): GamePlayerRow | null {
  const lower = rawName.trim().toLowerCase();
  if (!lower) return null;
  return (
    game.players.find((p) => p.player_name.trim().toLowerCase() === lower) ?? null
  );
}

function isPlantResource(resource: string): boolean {
  const r = resource.trim().toLowerCase();
  return r === "plant" || r === "plants";
}

function isMcResource(resource: string): boolean {
  const r = resource.trim().toLowerCase();
  return r === "mc" || r === "megacredits" || r === "megacredit";
}

function formatGameDateLabel(playedAt: string, gameIndex: number): string {
  const datePart = playedAt.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
    const [, monthStr, dayStr] = datePart.split("-");
    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const month = months[Number.parseInt(monthStr, 10) - 1];
    const day = Number.parseInt(dayStr, 10);
    if (month && Number.isFinite(day)) {
      return `${month} ${day} (#${gameIndex})`;
    }
  }
  return `Game #${gameIndex}`;
}

export function computeCardStats(games: GameRecord[]): CardStat[] {
  const acc: Record<
    string,
    {
      plays: number;
      wins: number;
      genSum: number;
      scoreSum: number;
      scoreCount: number;
      mcSum: number;
      steelSum: number;
      titaniumSum: number;
    }
  > = {};

  for (const game of games) {
    const log = game.log_summary;
    if (!log || !log.cardPlays.length) continue;

    for (const play of log.cardPlays) {
      const cardName = play.card.trim();
      if (!cardName) continue;

      if (!acc[cardName]) {
        acc[cardName] = {
          plays: 0,
          wins: 0,
          genSum: 0,
          scoreSum: 0,
          scoreCount: 0,
          mcSum: 0,
          steelSum: 0,
          titaniumSum: 0,
        };
      }

      const row = acc[cardName];
      const playerRow = resolveGamePlayer(game, play.player);
      row.plays += 1;
      if (playerRow) {
        if (playerRow.placement === 1) row.wins += 1;
        row.scoreSum += playerRow.total;
        row.scoreCount += 1;
      } else if (game.winner_name.trim().toLowerCase() === play.player.trim().toLowerCase()) {
        row.wins += 1;
      }
      row.genSum += play.generation;
      row.mcSum += play.mcSpent;
      row.steelSum += play.steelSpent;
      row.titaniumSum += play.titaniumSpent;
    }
  }

  return Object.entries(acc)
    .map(([card, s]) => ({
      card,
      plays: s.plays,
      wins: s.wins,
      winRate: s.plays > 0 ? s.wins / s.plays : 0,
      avgGeneration: s.plays > 0 ? s.genSum / s.plays : 0,
      avgScore: s.scoreCount > 0 ? s.scoreSum / s.scoreCount : 0,
      avgMcSpent: s.plays > 0 ? s.mcSum / s.plays : 0,
      avgSteelSpent: s.plays > 0 ? s.steelSum / s.plays : 0,
      avgTitaniumSpent: s.plays > 0 ? s.titaniumSum / s.plays : 0,
    }))
    .sort(
      (a, b) =>
        b.plays - a.plays ||
        b.winRate - a.winRate ||
        b.avgScore - a.avgScore ||
        a.card.localeCompare(b.card)
    );
}

export function computePreludeStats(games: GameRecord[]): PreludeStat[] {
  const acc: Record<
    string,
    {
      games: number;
      wins: number;
      scoreSum: number;
      scoreCount: number;
      bestScore: number;
    }
  > = {};

  for (const game of games) {
    const log = game.log_summary;
    if (!log) continue;

    for (const summary of Object.values(log.playerSummaries)) {
      if (!summary.preludes.length) continue;
      const playerRow = resolveGamePlayer(game, summary.name);
      const isWinner = playerRow
        ? playerRow.placement === 1
        : game.winner_name.trim().toLowerCase() === summary.name.trim().toLowerCase();

      for (const rawPrelude of summary.preludes) {
        const prelude = rawPrelude.trim();
        if (!prelude) continue;

        if (!acc[prelude]) {
          acc[prelude] = {
            games: 0,
            wins: 0,
            scoreSum: 0,
            scoreCount: 0,
            bestScore: -Infinity,
          };
        }

        const row = acc[prelude];
        row.games += 1;
        if (isWinner) row.wins += 1;
        if (playerRow) {
          row.scoreSum += playerRow.total;
          row.scoreCount += 1;
          if (playerRow.total > row.bestScore) row.bestScore = playerRow.total;
        }
      }
    }
  }

  return Object.entries(acc)
    .map(([prelude, s]) => ({
      prelude,
      games: s.games,
      wins: s.wins,
      winRate: s.games > 0 ? s.wins / s.games : 0,
      avgScore: s.scoreCount > 0 ? s.scoreSum / s.scoreCount : 0,
      bestScore: s.bestScore === -Infinity ? 0 : s.bestScore,
    }))
    .sort(
      (a, b) =>
        b.games - a.games ||
        b.winRate - a.winRate ||
        b.avgScore - a.avgScore ||
        a.prelude.localeCompare(b.prelude)
    );
}

export function computeMilestoneAwardStats(games: GameRecord[]): MilestoneAwardStats {
  const milestoneAcc: Record<
    string,
    {
      claims: number;
      wins: number;
      genSum: number;
      earliestGen: number;
      latestGen: number;
      vpSum: number;
      vpCount: number;
      byPlayer: Record<string, number>;
    }
  > = {};
  const awardAcc: Record<
    string,
    {
      fundings: number;
      funderWins: number;
      genSum: number;
      earliestGen: number;
      latestGen: number;
      vpSum: number;
      vpCount: number;
      byPlayer: Record<string, number>;
    }
  > = {};

  let totalMilestoneClaims = 0;
  let totalMilestoneWins = 0;
  let totalAwardFundings = 0;
  let totalAwardFunderWins = 0;

  for (const game of games) {
    const log = game.log_summary;
    if (!log) continue;

    for (const m of log.milestones) {
      const name = m.name.trim();
      if (!name) continue;
      if (!milestoneAcc[name]) {
        milestoneAcc[name] = {
          claims: 0,
          wins: 0,
          genSum: 0,
          earliestGen: Infinity,
          latestGen: -Infinity,
          vpSum: 0,
          vpCount: 0,
          byPlayer: {},
        };
      }
      const row = milestoneAcc[name];
      const playerRow = resolveGamePlayer(game, m.player);
      const isWinner = playerRow
        ? playerRow.placement === 1
        : game.winner_name.trim().toLowerCase() === m.player.trim().toLowerCase();
      const canonicalPlayer = playerRow?.player_name ?? m.player.trim();

      row.claims += 1;
      totalMilestoneClaims += 1;
      if (isWinner) {
        row.wins += 1;
        totalMilestoneWins += 1;
      }
      row.genSum += m.generation;
      if (m.generation < row.earliestGen) row.earliestGen = m.generation;
      if (m.generation > row.latestGen) row.latestGen = m.generation;
      if (playerRow) {
        row.vpSum += playerRow.total;
        row.vpCount += 1;
      }
      if (canonicalPlayer) {
        row.byPlayer[canonicalPlayer] = (row.byPlayer[canonicalPlayer] ?? 0) + 1;
      }
    }

    for (const a of log.awards) {
      const name = a.name.trim();
      if (!name) continue;
      if (!awardAcc[name]) {
        awardAcc[name] = {
          fundings: 0,
          funderWins: 0,
          genSum: 0,
          earliestGen: Infinity,
          latestGen: -Infinity,
          vpSum: 0,
          vpCount: 0,
          byPlayer: {},
        };
      }
      const row = awardAcc[name];
      const playerRow = resolveGamePlayer(game, a.player);
      const isWinner = playerRow
        ? playerRow.placement === 1
        : game.winner_name.trim().toLowerCase() === a.player.trim().toLowerCase();
      const canonicalPlayer = playerRow?.player_name ?? a.player.trim();

      row.fundings += 1;
      totalAwardFundings += 1;
      if (isWinner) {
        row.funderWins += 1;
        totalAwardFunderWins += 1;
      }
      row.genSum += a.generation;
      if (a.generation < row.earliestGen) row.earliestGen = a.generation;
      if (a.generation > row.latestGen) row.latestGen = a.generation;
      if (playerRow) {
        row.vpSum += playerRow.total;
        row.vpCount += 1;
      }
      if (canonicalPlayer) {
        row.byPlayer[canonicalPlayer] = (row.byPlayer[canonicalPlayer] ?? 0) + 1;
      }
    }
  }

  const pickTop = (byPlayer: Record<string, number>): { name: string | null; count: number } => {
    let bestName: string | null = null;
    let bestCount = 0;
    for (const [p, c] of Object.entries(byPlayer)) {
      if (c > bestCount || (c === bestCount && bestName && p.localeCompare(bestName) < 0)) {
        bestName = p;
        bestCount = c;
      }
    }
    return { name: bestName, count: bestCount };
  };

  const milestones: MilestoneStat[] = Object.entries(milestoneAcc)
    .map(([name, s]) => {
      const top = pickTop(s.byPlayer);
      return {
        name,
        claims: s.claims,
        wins: s.wins,
        winRate: s.claims > 0 ? s.wins / s.claims : 0,
        avgClaimGen: s.claims > 0 ? s.genSum / s.claims : 0,
        earliestGen: s.earliestGen === Infinity ? 0 : s.earliestGen,
        latestGen: s.latestGen === -Infinity ? 0 : s.latestGen,
        topClaimer: top.name,
        topClaimerCount: top.count,
        avgVp: s.vpCount > 0 ? s.vpSum / s.vpCount : 0,
      };
    })
    .sort(
      (a, b) =>
        b.winRate - a.winRate ||
        b.claims - a.claims ||
        a.avgClaimGen - b.avgClaimGen ||
        a.name.localeCompare(b.name)
    );

  const awards: AwardStat[] = Object.entries(awardAcc)
    .map(([name, s]) => {
      const top = pickTop(s.byPlayer);
      return {
        name,
        fundings: s.fundings,
        funderWins: s.funderWins,
        winRate: s.fundings > 0 ? s.funderWins / s.fundings : 0,
        avgFundGen: s.fundings > 0 ? s.genSum / s.fundings : 0,
        earliestGen: s.earliestGen === Infinity ? 0 : s.earliestGen,
        latestGen: s.latestGen === -Infinity ? 0 : s.latestGen,
        topFunder: top.name,
        topFunderCount: top.count,
        avgVp: s.vpCount > 0 ? s.vpSum / s.vpCount : 0,
      };
    })
    .sort(
      (a, b) =>
        b.winRate - a.winRate ||
        b.fundings - a.fundings ||
        a.avgFundGen - b.avgFundGen ||
        a.name.localeCompare(b.name)
    );

  return {
    milestones,
    awards,
    overallMilestoneWinRate:
      totalMilestoneClaims > 0 ? totalMilestoneWins / totalMilestoneClaims : 0,
    overallAwardFunderWinRate:
      totalAwardFundings > 0 ? totalAwardFunderWins / totalAwardFundings : 0,
  };
}

export function computeGlobalAttackStats(games: GameRecord[]): GlobalAttackStats {
  let totalAttacks = 0;
  let gamesWithLogs = 0;
  let totalPlantsDestroyed = 0;
  let totalMcDestroyed = 0;
  let totalOtherDestroyed = 0;
  const byResource: Record<string, number> = {};

  const attackerAcc: Record<
    string,
    {
      attacksDealt: number;
      totalAmount: number;
      plantsDestroyed: number;
      mcDestroyed: number;
      otherDestroyed: number;
      victims: Record<string, number>;
    }
  > = {};

  const victimAcc: Record<
    string,
    {
      attacksReceived: number;
      totalAmountLost: number;
      plantsLost: number;
      mcLost: number;
      otherLost: number;
      attackers: Record<string, number>;
    }
  > = {};

  const rivalryAcc: Record<
    string,
    {
      first: string;
      second: string;
      firstToSecond: number;
      secondToFirst: number;
      totalAmount: number;
      plantsAmount: number;
      mcAmount: number;
    }
  > = {};

  for (const game of games) {
    const log = game.log_summary;
    if (!log) continue;
    gamesWithLogs += 1;

    for (const atk of log.attacks) {
      const attackerName = resolveGamePlayer(game, atk.attacker)?.player_name ?? atk.attacker.trim();
      const victimName = resolveGamePlayer(game, atk.victim)?.player_name ?? atk.victim.trim();
      if (!attackerName || !victimName) continue;

      const amount = Math.max(0, atk.amount);
      const resKey = atk.resource.trim().toLowerCase() || "other";
      const isPlants = isPlantResource(resKey);
      const isMc = isMcResource(resKey);

      totalAttacks += 1;
      byResource[resKey] = (byResource[resKey] ?? 0) + amount;
      if (isPlants) totalPlantsDestroyed += amount;
      else if (isMc) totalMcDestroyed += amount;
      else totalOtherDestroyed += amount;

      if (!attackerAcc[attackerName]) {
        attackerAcc[attackerName] = {
          attacksDealt: 0,
          totalAmount: 0,
          plantsDestroyed: 0,
          mcDestroyed: 0,
          otherDestroyed: 0,
          victims: {},
        };
      }
      const aRow = attackerAcc[attackerName];
      aRow.attacksDealt += 1;
      aRow.totalAmount += amount;
      if (isPlants) aRow.plantsDestroyed += amount;
      else if (isMc) aRow.mcDestroyed += amount;
      else aRow.otherDestroyed += amount;
      aRow.victims[victimName] = (aRow.victims[victimName] ?? 0) + 1;

      if (!victimAcc[victimName]) {
        victimAcc[victimName] = {
          attacksReceived: 0,
          totalAmountLost: 0,
          plantsLost: 0,
          mcLost: 0,
          otherLost: 0,
          attackers: {},
        };
      }
      const vRow = victimAcc[victimName];
      vRow.attacksReceived += 1;
      vRow.totalAmountLost += amount;
      if (isPlants) vRow.plantsLost += amount;
      else if (isMc) vRow.mcLost += amount;
      else vRow.otherLost += amount;
      vRow.attackers[attackerName] = (vRow.attackers[attackerName] ?? 0) + 1;

      const [first, second] =
        attackerName.localeCompare(victimName) <= 0
          ? [attackerName, victimName]
          : [victimName, attackerName];
      const pairKey = `${first}\u0000${second}`;
      if (!rivalryAcc[pairKey]) {
        rivalryAcc[pairKey] = {
          first,
          second,
          firstToSecond: 0,
          secondToFirst: 0,
          totalAmount: 0,
          plantsAmount: 0,
          mcAmount: 0,
        };
      }
      const rRow = rivalryAcc[pairKey];
      if (attackerName === first) rRow.firstToSecond += 1;
      else rRow.secondToFirst += 1;
      rRow.totalAmount += amount;
      if (isPlants) rRow.plantsAmount += amount;
      else if (isMc) rRow.mcAmount += amount;
    }
  }

  const pickTopKey = (counts: Record<string, number>): string | null => {
    const entries = Object.entries(counts);
    if (!entries.length) return null;
    entries.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return entries[0][0];
  };

  const attackers: AttackerStat[] = Object.entries(attackerAcc)
    .map(([player, s]) => ({
      player,
      attacksDealt: s.attacksDealt,
      totalAmount: s.totalAmount,
      plantsDestroyed: s.plantsDestroyed,
      mcDestroyed: s.mcDestroyed,
      otherDestroyed: s.otherDestroyed,
      topVictim: pickTopKey(s.victims),
    }))
    .sort(
      (a, b) =>
        b.attacksDealt - a.attacksDealt ||
        b.totalAmount - a.totalAmount ||
        a.player.localeCompare(b.player)
    );

  const victims: VictimStat[] = Object.entries(victimAcc)
    .map(([player, s]) => ({
      player,
      attacksReceived: s.attacksReceived,
      totalAmountLost: s.totalAmountLost,
      plantsLost: s.plantsLost,
      mcLost: s.mcLost,
      otherLost: s.otherLost,
      topAttacker: pickTopKey(s.attackers),
    }))
    .sort(
      (a, b) =>
        b.attacksReceived - a.attacksReceived ||
        b.totalAmountLost - a.totalAmountLost ||
        a.player.localeCompare(b.player)
    );

  const rivalries: AttackRivalry[] = Object.values(rivalryAcc)
    .map((r) => {
      const swap = r.secondToFirst > r.firstToSecond;
      return {
        playerA: swap ? r.second : r.first,
        playerB: swap ? r.first : r.second,
        totalAttacks: r.firstToSecond + r.secondToFirst,
        aToB: swap ? r.secondToFirst : r.firstToSecond,
        bToA: swap ? r.firstToSecond : r.secondToFirst,
        totalAmount: r.totalAmount,
        plantsAmount: r.plantsAmount,
        mcAmount: r.mcAmount,
      };
    })
    .sort(
      (a, b) =>
        b.totalAttacks - a.totalAttacks ||
        b.totalAmount - a.totalAmount ||
        a.playerA.localeCompare(b.playerA) ||
        a.playerB.localeCompare(b.playerB)
    );

  return {
    totalAttacks,
    gamesWithLogs,
    totalPlantsDestroyed,
    totalMcDestroyed,
    totalOtherDestroyed,
    byResource,
    attackers,
    victims,
    rivalries,
  };
}

export function computeEloHistory(
  games: GameRecord[],
  options: EloHistoryOptions = {}
): EloHistoryResult {
  const { marginWeighted = false, playerCountFilter = "all", k = 32 } = options;

  const filtered = games.filter((g) => {
    const n = g.players.length;
    if (n < 2) return false;
    if (playerCountFilter === "2p") return n === 2;
    if (playerCountFilter === "3p+") return n >= 3;
    return true;
  });

  const chronological = [...filtered].sort(
    (a, b) =>
      new Date(a.played_at).getTime() - new Date(b.played_at).getTime() ||
      a.id.localeCompare(b.id)
  );

  const ratings: Record<string, number> = {};
  const points: EloHistoryPoint[] = [];

  for (let idx = 0; idx < chronological.length; idx++) {
    const game = chronological[idx];
    const n = game.players.length;
    const deltas: Record<string, number> = {};

    for (const a of game.players) {
      deltas[a.player_name] = 0;
      const ra = ratings[a.player_name] ?? 1500;
      for (const b of game.players) {
        if (a.player_name === b.player_name) continue;
        const rb = ratings[b.player_name] ?? 1500;
        const expected = 1 / (1 + Math.pow(10, (rb - ra) / 400));
        const actual = a.placement < b.placement ? 1 : a.placement === b.placement ? 0.5 : 0;

        let weight = 1;
        if (marginWeighted) {
          const margin = Math.abs(a.total - b.total);
          weight = Math.min(2, 1 + Math.log1p(margin / 10) * 0.5);
        }

        deltas[a.player_name] += (k * weight * (actual - expected)) / (n - 1);
      }
    }

    for (const [name, delta] of Object.entries(deltas)) {
      ratings[name] = (ratings[name] ?? 1500) + delta;
    }

    const snapshot: Record<string, number> = {};
    for (const [name, rating] of Object.entries(ratings)) {
      snapshot[name] = Math.round(rating);
    }

    points.push({
      gameId: game.id,
      playedAt: game.played_at,
      label: formatGameDateLabel(game.played_at, idx + 1),
      gameIndex: idx + 1,
      playerCount: n,
      ratings: snapshot,
    });
  }

  const finalRatings: Record<string, number> = {};
  for (const [name, rating] of Object.entries(ratings)) {
    finalRatings[name] = Math.round(rating);
  }

  const players = Object.keys(finalRatings).sort(
    (a, b) => finalRatings[b] - finalRatings[a] || a.localeCompare(b)
  );

  return { points, players, finalRatings };
}
