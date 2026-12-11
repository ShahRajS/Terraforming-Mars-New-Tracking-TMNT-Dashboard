import { describe, expect, it } from "vitest";
import {
  buildGamePublishedDiscordPayload,
  validateDiscordWebhookUrl,
} from "../discord-webhook";
import { buildGameFingerprint, buildScoreSignature } from "../extractor";
import {
  detectMetadataFromHerokuOptions,
  detectMetadataFromLog,
  normalizeMapName,
} from "../game-metadata";
import { computeGameSwings, computePlayerSwingSummary } from "../swings";
import { computePlayerCorpSynergy } from "../synergy";
import type { GameRecord, ParsedGameLog } from "../types";

function makeGame(overrides: Partial<GameRecord> = {}): GameRecord {
  return {
    id: "g-1",
    played_at: "2026-12-10T18:00:00.000Z",
    generations: 10,
    winner_name: "Colin",
    heroku_game_id: null,
    image_hash: null,
    fingerprint: null,
    screenshot_url: "",
    log_url: null,
    log_summary: null,
    notes: null,
    map_name: "Hellas",
    expansions: ["Prelude", "Colonies"],
    moment_of_game: "Colin dropped +27 VP in Gen 9 to take the lead.",
    uploader_id: "u1",
    created_at: "2026-12-10T18:00:00.000Z",
    players: [
      {
        player_name: "Colin",
        corporation: "Aphrodite",
        tr: 36,
        milestones: 5,
        awards: 12,
        greenery: 4,
        city: 7,
        cards: 45,
        escape_penalty: 0,
        total: 109,
        megacredits: 78,
        time_seconds: null,
        actions: 163,
        placement: 1,
        vp_by_generation: [25, 27, 28, 36, 42, 46, 52, 56, 83, 109],
      },
      {
        player_name: "Rishi",
        corporation: "Point Luna",
        tr: 40,
        milestones: 10,
        awards: 2,
        greenery: 1,
        city: 3,
        cards: 42,
        escape_penalty: 0,
        total: 98,
        megacredits: 89,
        time_seconds: null,
        actions: 169,
        placement: 2,
        vp_by_generation: [26, 29, 33, 39, 46, 51, 56, 67, 79, 98],
      },
    ],
    ...overrides,
  };
}

describe("game-metadata detection", () => {
  it("normalizes Heroku board names and extracts expansion flags", () => {
    expect(normalizeMapName("elysium")).toBe("Elysium");
    expect(normalizeMapName("amazonis")).toBe("Amazonis Planitia");

    const meta = detectMetadataFromHerokuOptions({
      boardName: "hellas",
      preludeExtension: true,
      coloniesExtension: true,
      draftVariant: true,
      venusNextExtension: false,
    });
    expect(meta.mapName).toBe("Hellas");
    expect(meta.expansions).toEqual(["Prelude", "Colonies", "Draft"]);
  });

  it("detects map and expansions from parsed log milestones and summaries", () => {
    const mockLog: ParsedGameLog = {
      herokuGameId: "g12345678",
      generations: 10,
      players: ["Raj", "Rishi"],
      firstPlayerByGen: {},
      milestones: [
        { generation: 5, player: "Raj", name: "Diversifier" },
        { generation: 6, player: "Rishi", name: "Polar Explorer" },
      ],
      awards: [{ generation: 8, player: "Raj", name: "Cultivator" }],
      cardPlays: [],
      attacks: [],
      cardsPlayedByGen: {},
      playerSummaries: {
        Raj: {
          name: "Raj",
          corporation: "Ecoline",
          preludes: ["Allied Banks"],
          cardsKeptGen1: 4,
          cardsBought: 10,
          cardsDrawn: 12,
          cardsPlayedCount: 20,
          milestonesClaimed: ["Diversifier"],
          awardsFunded: ["Cultivator"],
          coloniesBuilt: ["Luna"],
          tradesCount: 2,
          tradesByColony: { Luna: 2 },
          standardProjects: {},
          tilesPlaced: { ocean: 1, city: 1, greenery: 3, special: 0 },
          mcSpentOnCards: 100,
          steelSpentOnCards: 0,
          titaniumSpentOnCards: 0,
          attacksDealt: 0,
          attacksReceived: 0,
        },
      },
      totalLines: 50,
    };

    const detected = detectMetadataFromLog(mockLog, "World Government Terraforming");
    expect(detected.mapName).toBe("Hellas");
    expect(detected.expansions).toContain("Prelude");
    expect(detected.expansions).toContain("Colonies");
    expect(detected.expansions).toContain("WGT");
  });
});

describe("comeback & swing detector", () => {
  it("detects biggest single-gen surge, lead changes, and comeback win", () => {
    const game = makeGame();
    const swings = computeGameSwings(game);

    expect(swings.hasCurveData).toBe(true);
    expect(swings.biggestSurge).toMatchObject({
      player: "Colin",
      generation: 9,
      delta: 27,
      fromVp: 56,
      toVp: 83,
    });
    expect(swings.leadChanges).toBe(1);
    expect(swings.comeback).not.toBeNull();
    expect(swings.comeback?.winner).toBe("Colin");
    expect(swings.comeback?.deficitAtLateGen).toBe(11);
    expect(swings.comeback?.lateGen).toBe(8);
    expect(swings.wireToWire).toBe(false);

    const summary = computePlayerSwingSummary([game], "Colin");
    expect(summary.comebackWins).toBe(1);
    expect(summary.biggestSurge?.delta).toBe(27);
  });
});

describe("player x corporation synergy matrix", () => {
  it("identifies signature corp and cursed corp across games", () => {
    const g1 = makeGame({ id: "g1" });
    const g2 = makeGame({
      id: "g2",
      winner_name: "Colin",
      players: [
        { ...makeGame().players[0], player_name: "Colin", corporation: "Aphrodite", placement: 1, total: 112 },
        { ...makeGame().players[1], player_name: "Rishi", corporation: "Point Luna", placement: 2, total: 91 },
      ],
    });

    const matrix = computePlayerCorpSynergy([g1, g2]);
    const colin = matrix.profiles.find((p) => p.player === "Colin");
    const rishi = matrix.profiles.find((p) => p.player === "Rishi");

    expect(colin?.signatureCorp?.corporation).toBe("Aphrodite");
    expect(colin?.signatureCorp?.wins).toBe(2);
    expect(rishi?.cursedCorp?.corporation).toBe("Point Luna");
    expect(rishi?.cursedCorp?.games).toBe(2);
    expect(rishi?.cursedCorp?.wins).toBe(0);
  });
});

describe("discord webhook validation & embed builder", () => {
  it("strictly validates Discord webhook URLs to prevent SSRF", () => {
    expect(validateDiscordWebhookUrl("").valid).toBe(true);
    expect(validateDiscordWebhookUrl("http://localhost:3000/api/webhooks/123/abc").valid).toBe(
      false
    );
    expect(validateDiscordWebhookUrl("https://evil.example.com/api/webhooks/123/abc").valid).toBe(
      false
    );
    expect(
      validateDiscordWebhookUrl(
        "https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz0123456789_-"
      ).valid
    ).toBe(true);
  });

  it("builds a rich Discord embed with Elo deltas, setup, moment, and broken records", () => {
    const payload = buildGamePublishedDiscordPayload({
      game: makeGame(),
      gameUrl: "https://tmnt-dashboard.vercel.app/games/g-1",
      eloDeltas: { Colin: 16, Rishi: -16 },
      brokenRecords: ["Top Score: 109 by Colin"],
    });

    expect(payload.embeds).toHaveLength(1);
    const embed = payload.embeds[0];
    expect(embed.title).toContain("Colin won in 10 generations");
    expect(embed.url).toBe("https://tmnt-dashboard.vercel.app/games/g-1");
    expect(embed.fields.some((f) => f.name === "Standings" && f.value.includes("+16"))).toBe(true);
    expect(embed.fields.some((f) => f.name === "Setup" && f.value.includes("Hellas"))).toBe(true);
    expect(embed.fields.some((f) => f.name === "Moment of the Game")).toBe(true);
    expect(embed.fields.some((f) => f.name === "Hall of Records Broken")).toBe(true);
  });
});

describe("duplicate game detection helpers", () => {
  it("resolves aliases in fingerprint and matches score signatures despite name typos", () => {
    const gameA = makeGame();
    const extractedA = {
      winner: "Colin",
      generations: 10,
      players: gameA.players.map((p) => ({
        name: p.player_name,
        corporation: p.corporation,
        tr: p.tr,
        milestones: p.milestones,
        awards: p.awards,
        greenery: p.greenery,
        city: p.city,
        cards: p.cards,
        escape_penalty: p.escape_penalty,
        total: p.total,
        megacredits: p.megacredits,
        time_seconds: p.time_seconds,
        actions: p.actions,
        vp_by_generation: p.vp_by_generation,
      })),
    };
    const extractedAlias = {
      ...extractedA,
      players: extractedA.players.map((p) =>
        p.name === "Colin" ? { ...p, name: "col" } : p
      ),
    };

    const resolve = (n: string) => (n.toLowerCase() === "col" ? "Colin" : n);
    expect(buildGameFingerprint(extractedA, resolve)).toBe(
      buildGameFingerprint(extractedAlias, resolve)
    );

    const extractedTypo = {
      ...extractedA,
      players: extractedA.players.map((p) =>
        p.name === "Colin" ? { ...p, name: "Coln", corporation: "Aphrodte" } : p
      ),
    };
    expect(buildScoreSignature(10, extractedA.players)).toBe(
      buildScoreSignature(10, extractedTypo.players)
    );
  });
});
