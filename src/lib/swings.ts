import type { GameRecord } from "./types";

export interface GenerationSurge {
  player: string;
  generation: number;
  delta: number;
  fromVp: number;
  toVp: number;
}

export interface ComebackInfo {
  winner: string;
  deficitAtLateGen: number;
  lateGen: number;
  maxDeficit: number;
  maxDeficitGen: number;
}

export interface GameSwingAnalysis {
  hasCurveData: boolean;
  totalGenerations: number;
  biggestSurge: GenerationSurge | null;
  winnerBiggestSurge: GenerationSurge | null;
  leadChanges: number;
  comeback: ComebackInfo | null;
  wireToWire: boolean;
  finalGenBurst: { player: string; delta: number } | null;
}

export interface PlayerSwingSummary {
  comebackWins: number;
  wireToWireWins: number;
  biggestSurge: (GenerationSurge & { gameId: string; playedAt: string }) | null;
  avgFinalGenDelta: number | null;
}

/**
 * Analyzes VP-by-generation curves to detect single-gen surges, lead changes,
 * comeback wins, and wire-to-wire victories.
 */
export function computeGameSwings(game: GameRecord): GameSwingAnalysis {
  const curvePlayers = game.players.filter(
    (p) => Array.isArray(p.vp_by_generation) && p.vp_by_generation.length >= 2
  );

  if (curvePlayers.length === 0) {
    return {
      hasCurveData: false,
      totalGenerations: game.generations,
      biggestSurge: null,
      winnerBiggestSurge: null,
      leadChanges: 0,
      comeback: null,
      wireToWire: false,
      finalGenBurst: null,
    };
  }

  const totalGens = Math.max(...curvePlayers.map((p) => p.vp_by_generation.length));
  const winnerNameLower = game.winner_name.trim().toLowerCase();

  let biggestSurge: GenerationSurge | null = null;
  let winnerBiggestSurge: GenerationSurge | null = null;
  let finalGenBurst: { player: string; delta: number } | null = null;

  for (const p of curvePlayers) {
    const curve = p.vp_by_generation;
    for (let i = 1; i < curve.length; i++) {
      const fromVp = curve[i - 1];
      const toVp = curve[i];
      const delta = toVp - fromVp;
      const surge: GenerationSurge = {
        player: p.player_name,
        generation: i + 1,
        delta,
        fromVp,
        toVp,
      };
      if (!biggestSurge || delta > biggestSurge.delta) {
        biggestSurge = surge;
      }
      if (
        p.player_name.trim().toLowerCase() === winnerNameLower &&
        (!winnerBiggestSurge || delta > winnerBiggestSurge.delta)
      ) {
        winnerBiggestSurge = surge;
      }
    }

    if (curve.length >= 2) {
      const lastDelta = curve[curve.length - 1] - curve[curve.length - 2];
      if (!finalGenBurst || lastDelta > finalGenBurst.delta) {
        finalGenBurst = { player: p.player_name, delta: lastDelta };
      }
    }
  }

  // Track sole leader per generation to count lead changes & wire-to-wire status
  let prevSoleLeader: string | null = null;
  let leadChanges = 0;
  let winnerRow = curvePlayers.find(
    (p) => p.player_name.trim().toLowerCase() === winnerNameLower
  );
  if (!winnerRow) {
    winnerRow = [...curvePlayers].sort((a, b) => a.placement - b.placement)[0];
  }

  let wireToWire = totalGens >= 3 && Boolean(winnerRow);
  let maxDeficit = 0;
  let maxDeficitGen = 0;
  let lateDeficit = 0;
  let lateDeficitGen = 0;
  const lateThresholdIdx = Math.max(1, Math.floor(totalGens * 0.55));

  for (let idx = 0; idx < totalGens; idx++) {
    let topScore = -Infinity;
    let leaders: string[] = [];

    for (const p of curvePlayers) {
      const val = p.vp_by_generation[idx];
      if (typeof val !== "number") continue;
      if (val > topScore) {
        topScore = val;
        leaders = [p.player_name];
      } else if (val === topScore) {
        leaders.push(p.player_name);
      }
    }

    if (leaders.length === 1) {
      const sole = leaders[0];
      if (prevSoleLeader && prevSoleLeader !== sole) {
        leadChanges += 1;
      }
      prevSoleLeader = sole;
    }

    if (winnerRow && typeof winnerRow.vp_by_generation[idx] === "number") {
      const winnerVal = winnerRow.vp_by_generation[idx];
      const deficit = topScore - winnerVal;
      if (idx >= 1 && deficit > 0) {
        wireToWire = false;
      }
      if (deficit > maxDeficit) {
        maxDeficit = deficit;
        maxDeficitGen = idx + 1;
      }
      if (idx >= lateThresholdIdx && idx < totalGens - 1 && deficit >= lateDeficit && deficit > 0) {
        lateDeficit = deficit;
        lateDeficitGen = idx + 1;
      }
    }
  }

  let comeback: ComebackInfo | null = null;
  if (winnerRow && (lateDeficit >= 3 || (maxDeficit >= 8 && maxDeficitGen >= 3))) {
    comeback = {
      winner: winnerRow.player_name,
      deficitAtLateGen: lateDeficit > 0 ? lateDeficit : maxDeficit,
      lateGen: lateDeficit > 0 ? lateDeficitGen : maxDeficitGen,
      maxDeficit,
      maxDeficitGen,
    };
  }

  return {
    hasCurveData: true,
    totalGenerations: totalGens,
    biggestSurge,
    winnerBiggestSurge,
    leadChanges,
    comeback,
    wireToWire,
    finalGenBurst,
  };
}

export function computePlayerSwingSummary(
  games: GameRecord[],
  playerName: string
): PlayerSwingSummary {
  const lower = playerName.trim().toLowerCase();
  let comebackWins = 0;
  let wireToWireWins = 0;
  let biggestSurge: (GenerationSurge & { gameId: string; playedAt: string }) | null = null;
  const finalDeltas: number[] = [];

  for (const g of games) {
    const row = g.players.find((p) => p.player_name.trim().toLowerCase() === lower);
    if (!row) continue;

    const analysis = computeGameSwings(g);
    if (!analysis.hasCurveData) continue;

    if (row.placement === 1) {
      if (analysis.comeback) comebackWins += 1;
      if (analysis.wireToWire) wireToWireWins += 1;
    }

    const curve = row.vp_by_generation ?? [];
    if (curve.length >= 2) {
      finalDeltas.push(curve[curve.length - 1] - curve[curve.length - 2]);
      for (let i = 1; i < curve.length; i++) {
        const delta = curve[i] - curve[i - 1];
        if (!biggestSurge || delta > biggestSurge.delta) {
          biggestSurge = {
            player: row.player_name,
            generation: i + 1,
            delta,
            fromVp: curve[i - 1],
            toVp: curve[i],
            gameId: g.id,
            playedAt: g.played_at,
          };
        }
      }
    }
  }

  const avgFinalGenDelta =
    finalDeltas.length > 0
      ? Number((finalDeltas.reduce((s, d) => s + d, 0) / finalDeltas.length).toFixed(1))
      : null;

  return {
    comebackWins,
    wireToWireWins,
    biggestSurge,
    avgFinalGenDelta,
  };
}
