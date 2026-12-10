import { describe, expect, it } from "vitest";
import { computeEloRatings, normalizeGamesWithAliases } from "@/lib/analytics";
import { DEMO_ALIASES, getDemoGames } from "@/lib/demo-data";
import {
  computeCardStats,
  computeEloHistory,
  computeGlobalAttackStats,
  computeMilestoneAwardStats,
  computePreludeStats,
} from "@/lib/extended-analytics";
import type { GameRecord } from "@/lib/types";

describe("extended-analytics", () => {
  const normalizedDemo = normalizeGamesWithAliases(getDemoGames(), DEMO_ALIASES);

  describe("computeCardStats", () => {
    it("aggregates card plays, win rates, and average generation from demo games", () => {
      const stats = computeCardStats(normalizedDemo);
      expect(stats.length).toBeGreaterThan(40);

      const totalPlays = stats.reduce((sum, c) => sum + c.plays, 0);
      expect(totalPlays).toBeGreaterThan(40);

      for (const card of stats) {
        expect(card.plays).toBeGreaterThanOrEqual(1);
        expect(card.wins).toBeGreaterThanOrEqual(0);
        expect(card.wins).toBeLessThanOrEqual(card.plays);
        expect(card.winRate).toBeGreaterThanOrEqual(0);
        expect(card.winRate).toBeLessThanOrEqual(1);
        expect(card.avgGeneration).toBeGreaterThanOrEqual(1);
        expect(card.avgScore).toBeGreaterThan(0);
      }

      // Deterministic across repeated calls
      expect(computeCardStats(normalizedDemo)).toEqual(stats);
    });

    it("returns an empty array when no games have logs", () => {
      const noLogGames = normalizedDemo.map((g) => ({ ...g, log_summary: null }));
      expect(computeCardStats(noLogGames)).toEqual([]);
      expect(computeCardStats([])).toEqual([]);
    });
  });

  describe("computePreludeStats", () => {
    it("computes pick counts, win rates, and scores for all demo preludes", () => {
      const preludes = computePreludeStats(normalizedDemo);
      expect(preludes.map((p) => p.prelude)).toEqual(
        expect.arrayContaining([
          "Biolab",
          "Corporate Archives",
          "Galilean Mining",
          "Strategic Base Planning",
          "Prospecting",
          "Research Grant",
        ])
      );
      expect(preludes).toHaveLength(6);

      const biolab = preludes.find((p) => p.prelude === "Biolab");
      expect(biolab).toMatchObject({
        games: 1,
        wins: 1,
        winRate: 1,
        avgScore: 118,
        bestScore: 118,
      });

      const prospecting = preludes.find((p) => p.prelude === "Prospecting");
      expect(prospecting).toMatchObject({
        games: 1,
        wins: 0,
        winRate: 0,
        avgScore: 104,
        bestScore: 104,
      });
    });
  });

  describe("computeMilestoneAwardStats", () => {
    it("computes milestone and award win rates and average claim/fund generations", () => {
      const { milestones, awards } = computeMilestoneAwardStats(normalizedDemo);

      expect(milestones.map((m) => m.name)).toEqual(
        expect.arrayContaining(["Coastguard", "Gardener", "Sponsor"])
      );
      expect(awards.map((a) => a.name)).toEqual(
        expect.arrayContaining(["Botanist", "Thermalist", "Contractor"])
      );

      const coastguard = milestones.find((m) => m.name === "Coastguard")!;
      expect(coastguard.claims).toBe(1);
      expect(coastguard.wins).toBe(1);
      expect(coastguard.winRate).toBe(1);
      expect(coastguard.avgClaimGen).toBeGreaterThanOrEqual(1);
      expect(coastguard.avgClaimGen).toBeLessThanOrEqual(10);

      const sponsor = milestones.find((m) => m.name === "Sponsor")!;
      expect(sponsor.claims).toBe(1);
      expect(sponsor.wins).toBe(0);
      expect(sponsor.winRate).toBe(0);

      const botanist = awards.find((a) => a.name === "Botanist")!;
      expect(botanist.fundings).toBe(1);
      expect(botanist.funderWins).toBe(1);
      expect(botanist.winRate).toBe(1);

      const thermalist = awards.find((a) => a.name === "Thermalist")!;
      expect(thermalist.fundings).toBe(1);
      expect(thermalist.funderWins).toBe(0);
      expect(thermalist.winRate).toBe(0);
    });
  });

  describe("computeGlobalAttackStats", () => {
    it("aggregates attackers, victims, plants/M€ destroyed, and rivalries", () => {
      const stats = computeGlobalAttackStats(normalizedDemo);

      expect(stats.gamesWithLogs).toBe(1);
      expect(stats.totalAttacks).toBeGreaterThanOrEqual(7);
      expect(stats.totalPlantsDestroyed).toBeGreaterThan(0);
      expect(stats.totalMcDestroyed).toBeGreaterThan(0);

      const dealtSum = stats.attackers.reduce((sum, a) => sum + a.attacksDealt, 0);
      const recvSum = stats.victims.reduce((sum, v) => sum + v.attacksReceived, 0);
      const rivalrySum = stats.rivalries.reduce((sum, r) => sum + r.totalAttacks, 0);
      expect(dealtSum).toBe(stats.totalAttacks);
      expect(recvSum).toBe(stats.totalAttacks);
      expect(rivalrySum).toBe(stats.totalAttacks);

      // Yeongbok is the top attacker in sample_game_log.txt
      expect(stats.attackers[0].player).toBe("Yeongbok");
      expect(stats.attackers[0].plantsDestroyed).toBeGreaterThan(0);
      expect(stats.rivalries.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe("computeEloHistory", () => {
    it("matches standard computeEloRatings when marginWeighted is false", () => {
      const history = computeEloHistory(normalizedDemo, {
        marginWeighted: false,
        playerCountFilter: "all",
      });
      const standardElo = computeEloRatings(normalizedDemo);

      expect(history.points).toHaveLength(3);
      expect(history.players).toEqual(expect.arrayContaining(["Yeongbok", "Rishi", "Raj", "Colin"]));

      for (const player of history.players) {
        expect(history.finalRatings[player]).toBe(Math.round(standardElo[player]));
      }
    });

    it("applies margin weighting and preserves zero-sum rating conservation", () => {
      const standard = computeEloHistory(normalizedDemo, { marginWeighted: false });
      const weighted = computeEloHistory(normalizedDemo, { marginWeighted: true });

      expect(weighted.points).toHaveLength(3);
      // Larger VP margins should amplify Yeongbok's gain or Raj's drop relative to standard Elo
      const differs = weighted.players.some(
        (p) => weighted.finalRatings[p] !== standard.finalRatings[p]
      );
      expect(differs).toBe(true);

      // Zero-sum property: sum of ratings stays near 1500 * N (within rounding error <= N)
      const totalElo = weighted.players.reduce((sum, p) => sum + weighted.finalRatings[p], 0);
      expect(Math.abs(totalElo - weighted.players.length * 1500)).toBeLessThanOrEqual(
        weighted.players.length
      );
    });

    it("filters games by 2p and 3p+ player counts", () => {
      const only3p = computeEloHistory(normalizedDemo, { playerCountFilter: "3p+" });
      expect(only3p.points).toHaveLength(3);

      const only2pDemo = computeEloHistory(normalizedDemo, { playerCountFilter: "2p" });
      expect(only2pDemo.points).toHaveLength(0);
      expect(only2pDemo.players).toEqual([]);

      const synthetic2p: GameRecord = {
        ...normalizedDemo[0],
        id: "demo-game-2p",
        played_at: "2026-12-07T18:00:00.000Z",
        players: normalizedDemo[0].players.slice(0, 2),
      };
      const with2p = computeEloHistory([...normalizedDemo, synthetic2p], {
        playerCountFilter: "2p",
      });
      expect(with2p.points).toHaveLength(1);
      expect(with2p.points[0].gameId).toBe("demo-game-2p");
      expect(with2p.points[0].playerCount).toBe(2);
      expect(with2p.players).toHaveLength(2);
    });
  });
});
