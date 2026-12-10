import { describe, expect, it } from "vitest";
import { computePlayerAchievements } from "@/lib/achievements";
import { normalizeGamesWithAliases } from "@/lib/analytics";
import { DEMO_ALIASES, getDemoGames } from "@/lib/demo-data";
import type { GameRecord } from "@/lib/types";

function makeBaseGame(overrides: Partial<GameRecord> = {}): GameRecord {
  return {
    id: "test-game-1",
    played_at: "2026-12-07T18:00:00.000Z",
    generations: 10,
    winner_name: "Alice",
    heroku_game_id: null,
    image_hash: null,
    fingerprint: null,
    screenshot_url: "/samples/game1.png",
    log_url: null,
    log_summary: null,
    notes: null,
    uploader_id: "test-user",
    created_at: "2026-12-07T18:00:00.000Z",
    players: [],
    ...overrides,
  };
}

describe("computePlayerAchievements", () => {
  it("awards expected achievements on getDemoGames() for Yeongbok", () => {
    const games = normalizeGamesWithAliases(getDemoGames(), DEMO_ALIASES);
    const achievements = computePlayerAchievements(games, "Yeongbok");
    const byId = new Map(achievements.map((a) => [a.id, a]));

    // demo-game-1: greenery 15, city 15, tr 59, total 124
    // demo-game-2 (alias yb): city 20, total 98
    // demo-game-3: milestones 10 (2 milestones), total 118
    expect(byId.get("forestry-baron")).toMatchObject({
      value: 15,
      gameId: "demo-game-1",
      count: 1,
    });
    expect(byId.get("milestone-sweeper")).toMatchObject({
      value: 2,
      gameId: "demo-game-3",
      count: 1,
    });
    expect(byId.get("century-club")).toMatchObject({
      value: 124,
      gameId: "demo-game-1",
      count: 2,
    });
    expect(byId.get("metropolis-architect")).toMatchObject({
      value: 20,
      gameId: "demo-game-2",
      count: 2,
    });
    expect(byId.get("terraform-titan")).toMatchObject({
      value: 59,
      gameId: "demo-game-1",
      count: 1,
    });
    expect(byId.has("card-shark")).toBe(false);
    expect(byId.has("photo-finish")).toBe(false);
  });

  it("awards Card Shark, Milestone Sweeper, and Century Club to Rishi on getDemoGames()", () => {
    const games = getDemoGames();
    const achievements = computePlayerAchievements(games, "rishi");
    const byId = new Map(achievements.map((a) => [a.id, a]));

    expect(byId.get("card-shark")).toMatchObject({
      value: 58,
      gameId: "demo-game-1",
      count: 1,
    });
    expect(byId.get("milestone-sweeper")).toMatchObject({
      value: 2,
      gameId: "demo-game-2",
      count: 1,
    });
    expect(byId.get("century-club")).toMatchObject({
      value: 119,
      gameId: "demo-game-1",
      count: 2,
    });
    expect(byId.has("forestry-baron")).toBe(false);
  });

  it("awards Century Club and Award Mogul to Colin and Raj on getDemoGames()", () => {
    const games = getDemoGames();

    const colinIds = computePlayerAchievements(games, "Colin").map((a) => a.id);
    expect(colinIds).toContain("century-club");
    expect(colinIds).toContain("award-mogul");

    const rajById = new Map(computePlayerAchievements(games, "Raj").map((a) => [a.id, a]));
    expect(rajById.get("century-club")).toMatchObject({
      value: 104,
      gameId: "demo-game-3",
      count: 2,
    });
    expect(rajById.get("award-mogul")).toMatchObject({
      value: 10,
      gameId: "demo-game-3",
      count: 1,
    });
  });

  it("awards Photo Finish for <=2 VP wins and M€ tiebreak wins only to the winner", () => {
    const closeWinGame = makeBaseGame({
      id: "close-win",
      played_at: "2026-12-07T18:00:00.000Z",
      winner_name: "Alice",
      players: [
        {
          player_name: "Alice",
          corporation: "Tharsis Republic",
          tr: 40,
          milestones: 5,
          awards: 5,
          greenery: 10,
          city: 10,
          cards: 25,
          escape_penalty: 0,
          total: 95,
          megacredits: 30,
          time_seconds: null,
          actions: null,
          placement: 1,
          vp_by_generation: [],
        },
        {
          player_name: "Bob",
          corporation: "CrediCor",
          tr: 40,
          milestones: 5,
          awards: 0,
          greenery: 8,
          city: 10,
          cards: 30,
          escape_penalty: 0,
          total: 93,
          megacredits: 40,
          time_seconds: null,
          actions: null,
          placement: 2,
          vp_by_generation: [],
        },
      ],
    });

    const tiebreakGame = makeBaseGame({
      id: "tiebreak-win",
      played_at: "2026-12-08T18:00:00.000Z",
      winner_name: "Alice",
      players: [
        {
          player_name: "Alice",
          corporation: "Ecoline",
          tr: 35,
          milestones: 5,
          awards: 5,
          greenery: 10,
          city: 5,
          cards: 30,
          escape_penalty: 0,
          total: 90,
          megacredits: 52,
          time_seconds: null,
          actions: null,
          placement: 1,
          vp_by_generation: [],
        },
        {
          player_name: "Bob",
          corporation: "Helion",
          tr: 35,
          milestones: 5,
          awards: 5,
          greenery: 10,
          city: 5,
          cards: 30,
          escape_penalty: 0,
          total: 90,
          megacredits: 44,
          time_seconds: null,
          actions: null,
          placement: 2,
          vp_by_generation: [],
        },
      ],
    });

    const aliceAchievements = computePlayerAchievements([closeWinGame, tiebreakGame], "Alice");
    const photoFinish = aliceAchievements.find((a) => a.id === "photo-finish");
    expect(photoFinish).toMatchObject({
      count: 2,
      gameId: "tiebreak-win",
      value: 0,
      unit: "M€ tie",
    });
    expect(photoFinish?.subtitle).toContain("M€ tiebreak");

    const bobAchievements = computePlayerAchievements([closeWinGame, tiebreakGame], "Bob");
    expect(bobAchievements.find((a) => a.id === "photo-finish")).toBeUndefined();
  });

  it("awards Asteroid Menace when >=10 opponent plants are destroyed in one log", () => {
    const loggedGame = makeBaseGame({
      id: "asteroid-game",
      winner_name: "Alice",
      players: [
        {
          player_name: "Alice",
          corporation: "Interplanetary Cinematics",
          tr: 45,
          milestones: 5,
          awards: 0,
          greenery: 4,
          city: 4,
          cards: 30,
          escape_penalty: 0,
          total: 88,
          megacredits: 20,
          time_seconds: null,
          actions: null,
          placement: 1,
          vp_by_generation: [],
        },
        {
          player_name: "Bob",
          corporation: "Ecoline",
          tr: 40,
          milestones: 0,
          awards: 0,
          greenery: 6,
          city: 2,
          cards: 20,
          escape_penalty: 0,
          total: 68,
          megacredits: 15,
          time_seconds: null,
          actions: null,
          placement: 2,
          vp_by_generation: [],
        },
      ],
      log_summary: {
        herokuGameId: "gtest123",
        generations: 10,
        players: ["Alice", "Bob"],
        firstPlayerByGen: {},
        milestones: [],
        awards: [],
        cardPlays: [],
        attacks: [
          {
            generation: 4,
            attacker: "Alice",
            victim: "Bob",
            resource: "plant",
            amount: 4,
            kind: "destroyed",
          },
          {
            generation: 7,
            attacker: "Alice",
            victim: "Bob",
            resource: "plants",
            amount: 8,
            kind: "destroyed",
          },
          {
            generation: 8,
            attacker: "Bob",
            victim: "Alice",
            resource: "plant",
            amount: 5,
            kind: "destroyed",
          },
          {
            generation: 9,
            attacker: "Bob",
            victim: "Alice",
            resource: "mc",
            amount: 12,
            kind: "stole",
          },
        ],
        cardsPlayedByGen: {},
        playerSummaries: {},
        totalLines: 100,
      },
    });

    const aliceMenace = computePlayerAchievements([loggedGame], "Alice").find(
      (a) => a.id === "asteroid-menace"
    );
    expect(aliceMenace).toMatchObject({
      value: 12,
      unit: "plants",
      gameId: "asteroid-game",
      count: 1,
    });

    const bobMenace = computePlayerAchievements([loggedGame], "Bob").find(
      (a) => a.id === "asteroid-menace"
    );
    expect(bobMenace).toBeUndefined();
  });

  it("returns empty array for unknown player or empty game list", () => {
    expect(computePlayerAchievements([], "Raj")).toEqual([]);
    expect(computePlayerAchievements(getDemoGames(), "")).toEqual([]);
    expect(computePlayerAchievements(getDemoGames(), "UnknownCommander")).toEqual([]);
  });
});
