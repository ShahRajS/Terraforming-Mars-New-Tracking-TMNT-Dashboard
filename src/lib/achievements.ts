import type { GamePlayerRow, GameRecord } from "./types";

export type AchievementId =
  | "forestry-baron"
  | "card-shark"
  | "photo-finish"
  | "asteroid-menace"
  | "milestone-sweeper"
  | "century-club"
  | "metropolis-architect"
  | "terraform-titan"
  | "award-mogul";

export interface PlayerAchievement {
  id: AchievementId;
  title: string;
  subtitle: string;
  description: string;
  accentColor: string;
  value: number;
  unit: string;
  count: number;
  gameId: string;
  playedAt: string;
  corporation: string;
}

interface AchievementMatch {
  value: number;
  subtitle: string;
  unit: string;
  gameId: string;
  playedAt: string;
  corporation: string;
  /** Higher is better when choosing the featured game for this achievement. */
  rankScore: number;
}

interface AchievementRule {
  id: AchievementId;
  title: string;
  description: string;
  accentColor: string;
  evaluate: (game: GameRecord, player: GamePlayerRow, normalizedName: string) => AchievementMatch | null;
}

function getRunnerUp(game: GameRecord, winner: GamePlayerRow): GamePlayerRow | null {
  const others = game.players.filter(
    (p) => p.player_name.trim().toLowerCase() !== winner.player_name.trim().toLowerCase()
  );
  if (others.length === 0) return null;
  return [...others].sort((a, b) => a.placement - b.placement || b.total - a.total)[0];
}

function countPlantsDestroyedInGame(game: GameRecord, normalizedName: string): number {
  const attacks = game.log_summary?.attacks;
  if (!attacks || attacks.length === 0) return 0;

  let destroyed = 0;
  for (const attack of attacks) {
    if (
      attack.kind === "destroyed" &&
      attack.attacker.trim().toLowerCase() === normalizedName &&
      attack.resource.trim().toLowerCase().startsWith("plant")
    ) {
      destroyed += attack.amount;
    }
  }
  return destroyed;
}

function countMilestonesInGame(
  game: GameRecord,
  player: GamePlayerRow,
  normalizedName: string
): number {
  const fromVp = Math.floor(Math.max(0, player.milestones) / 5);
  const logMilestones = game.log_summary?.milestones ?? [];
  const fromLog = logMilestones.filter(
    (m) => m.player.trim().toLowerCase() === normalizedName
  ).length;
  return Math.max(fromVp, fromLog);
}

const ACHIEVEMENT_RULES: AchievementRule[] = [
  {
    id: "forestry-baron",
    title: "Forestry Baron",
    description: "Score 15 or more Greenery VP in a single game.",
    accentColor: "#5DB97E",
    evaluate: (game, player) => {
      if (player.greenery < 15) return null;
      return {
        value: player.greenery,
        unit: "VP",
        subtitle: `${player.greenery} greenery VP in one game`,
        gameId: game.id,
        playedAt: game.played_at,
        corporation: player.corporation,
        rankScore: player.greenery,
      };
    },
  },
  {
    id: "card-shark",
    title: "Card Shark",
    description: "Score 50 or more Card VP in a single game.",
    accentColor: "#4A86E8",
    evaluate: (game, player) => {
      if (player.cards < 50) return null;
      return {
        value: player.cards,
        unit: "VP",
        subtitle: `${player.cards} card VP in one game`,
        gameId: game.id,
        playedAt: game.played_at,
        corporation: player.corporation,
        rankScore: player.cards,
      };
    },
  },
  {
    id: "photo-finish",
    title: "Photo Finish",
    description: "Win a game by 2 VP or fewer, or via M€ tiebreak.",
    accentColor: "#E0693A",
    evaluate: (game, player) => {
      if (player.placement !== 1) return null;
      const runnerUp = getRunnerUp(game, player);
      if (!runnerUp) return null;
      const margin = player.total - runnerUp.total;
      if (margin < 0 || margin > 2) return null;

      const isTiebreak = margin === 0;
      const subtitle = isTiebreak
        ? `Won on M€ tiebreak vs ${runnerUp.player_name}`
        : `Won by ${margin} VP over ${runnerUp.player_name}`;

      return {
        value: margin,
        unit: isTiebreak ? "M€ tie" : "VP margin",
        subtitle,
        gameId: game.id,
        playedAt: game.played_at,
        corporation: player.corporation,
        // Closer wins rank higher (0 > 1 > 2)
        rankScore: 3 - margin,
      };
    },
  },
  {
    id: "asteroid-menace",
    title: "Asteroid Menace",
    description: "Destroy 10 or more opponent plants in a single logged game.",
    accentColor: "#E0693A",
    evaluate: (game, player, normalizedName) => {
      const destroyed = countPlantsDestroyedInGame(game, normalizedName);
      if (destroyed < 10) return null;
      return {
        value: destroyed,
        unit: "plants",
        subtitle: `${destroyed} opponent plants destroyed`,
        gameId: game.id,
        playedAt: game.played_at,
        corporation: player.corporation,
        rankScore: destroyed,
      };
    },
  },
  {
    id: "milestone-sweeper",
    title: "Milestone Sweeper",
    description: "Claim 2 or more Milestones in a single game.",
    accentColor: "#E8A03A",
    evaluate: (game, player, normalizedName) => {
      const milestones = countMilestonesInGame(game, player, normalizedName);
      if (milestones < 2) return null;
      return {
        value: milestones,
        unit: "milestones",
        subtitle: `${milestones} milestones claimed (${player.milestones} VP)`,
        gameId: game.id,
        playedAt: game.played_at,
        corporation: player.corporation,
        rankScore: milestones,
      };
    },
  },
  {
    id: "century-club",
    title: "Century Club",
    description: "Reach 100 or more total VP in a single game.",
    accentColor: "#F0D060",
    evaluate: (game, player) => {
      if (player.total < 100) return null;
      return {
        value: player.total,
        unit: "VP",
        subtitle: `${player.total} total VP (${player.corporation || "Unknown"})`,
        gameId: game.id,
        playedAt: game.played_at,
        corporation: player.corporation,
        rankScore: player.total,
      };
    },
  },
  {
    id: "metropolis-architect",
    title: "Metropolis Architect",
    description: "Score 15 or more City VP in a single game.",
    accentColor: "#8C97A8",
    evaluate: (game, player) => {
      if (player.city < 15) return null;
      return {
        value: player.city,
        unit: "VP",
        subtitle: `${player.city} city VP in one game`,
        gameId: game.id,
        playedAt: game.played_at,
        corporation: player.corporation,
        rankScore: player.city,
      };
    },
  },
  {
    id: "terraform-titan",
    title: "Terraform Titan",
    description: "Finish with a Terraform Rating of 50 or higher.",
    accentColor: "#E0693A",
    evaluate: (game, player) => {
      if (player.tr < 50) return null;
      return {
        value: player.tr,
        unit: "TR",
        subtitle: `${player.tr} Terraform Rating`,
        gameId: game.id,
        playedAt: game.played_at,
        corporation: player.corporation,
        rankScore: player.tr,
      };
    },
  },
  {
    id: "award-mogul",
    title: "Award Mogul",
    description: "Score 10 or more Award VP in a single game.",
    accentColor: "#F0D060",
    evaluate: (game, player) => {
      if (player.awards < 10) return null;
      return {
        value: player.awards,
        unit: "VP",
        subtitle: `${player.awards} award VP in one game`,
        gameId: game.id,
        playedAt: game.played_at,
        corporation: player.corporation,
        rankScore: player.awards,
      };
    },
  },
];

/**
 * Computes all earned Terraforming Mars hexagonal achievements for a player
 * across a list of games. Pure and deterministic.
 */
export function computePlayerAchievements(
  games: GameRecord[],
  playerName: string
): PlayerAchievement[] {
  const normalizedName = playerName.trim().toLowerCase();
  if (!normalizedName || games.length === 0) return [];

  const earned: PlayerAchievement[] = [];

  for (const rule of ACHIEVEMENT_RULES) {
    let best: AchievementMatch | null = null;
    let count = 0;

    for (const game of games) {
      const player = game.players.find(
        (p) => p.player_name.trim().toLowerCase() === normalizedName
      );
      if (!player) continue;

      const match = rule.evaluate(game, player, normalizedName);
      if (!match) continue;

      count += 1;
      if (
        !best ||
        match.rankScore > best.rankScore ||
        (match.rankScore === best.rankScore &&
          new Date(match.playedAt).getTime() > new Date(best.playedAt).getTime())
      ) {
        best = match;
      }
    }

    if (best) {
      earned.push({
        id: rule.id,
        title: rule.title,
        subtitle: best.subtitle,
        description: rule.description,
        accentColor: rule.accentColor,
        value: best.value,
        unit: best.unit,
        count,
        gameId: best.gameId,
        playedAt: best.playedAt,
        corporation: best.corporation,
      });
    }
  }

  return earned;
}
