import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import {
  computeCorpStats,
  computeEloRatings,
  computeHeadToHead,
  computeLeaderboard,
  normalizeGamesWithAliases,
} from "@/lib/analytics";
import { DEMO_ALIASES, getDemoGames } from "@/lib/demo-data";
import {
  buildGameFingerprint,
  computePlacements,
  parseExtractionPayload,
  parseTimeToSeconds,
  validateExtractedGame,
} from "@/lib/extractor";
import { parseGameLog } from "@/lib/log-parser";
import {
  buildManualTemplate,
  enrichWithGameLog,
  parseHeaderText,
  parseOcrRowNumbers,
} from "@/lib/local-ocr";

describe("screenshot extractor validation", () => {
  it("validates sample game 1 and computes placements", () => {
    const game = parseExtractionPayload({
      is_tm_result: true,
      winner: "Yeongbok",
      generations: 11,
      players: [
        {
          name: "Yeongbok",
          corporation: "Playwrights",
          tr: 59,
          milestones: 5,
          awards: 7,
          greenery: 15,
          city: 15,
          cards: 23,
          total: 124,
          megacredits: 80,
          time: "25:49",
          actions: 153,
        },
        {
          name: "Rishi",
          corporation: "PhoboLog",
          tr: 43,
          milestones: 5,
          awards: 4,
          greenery: 5,
          city: 4,
          cards: 58,
          total: 119,
          megacredits: 77,
          time: "30:19",
          actions: 170,
        },
        {
          name: "Raj",
          corporation: "Morning Star Inc.",
          tr: 39,
          milestones: 5,
          awards: 5,
          greenery: 0,
          city: 6,
          cards: 45,
          total: 100,
          megacredits: 64,
          time: "42:34",
          actions: 172,
        },
      ],
    });

    expect(validateExtractedGame(game)).toEqual([]);
    expect(computePlacements(game)).toEqual({ Yeongbok: 1, Rishi: 2, Raj: 3 });
    // No penalty column in GAME1 -> time_seconds is ignored (null)
    expect(game.has_penalty_column).toBe(false);
    expect(game.players[2].time_seconds).toBeNull();
    expect(buildGameFingerprint(game)).toContain("11|");
  });

  it("breaks ties by megacredits and flags bad VP sums", () => {
    const game = parseExtractionPayload({
      is_tm_result: true,
      winner: "Colin",
      generations: 10,
      players: [
        {
          name: "Colin",
          corporation: "Aphrodite",
          tr: 36,
          milestones: 5,
          awards: 12,
          greenery: 4,
          city: 7,
          cards: 45,
          total: 109,
          megacredits: 78,
        },
        {
          name: "yb",
          corporation: "Mars Maths",
          tr: 41,
          milestones: 0,
          awards: 7,
          greenery: 12,
          city: 20,
          cards: 18,
          total: 98,
          megacredits: 80,
        },
        {
          name: "Rishi",
          corporation: "Point Luna",
          tr: 40,
          milestones: 10,
          awards: 2,
          greenery: 1,
          city: 3,
          cards: 42,
          total: 98,
          megacredits: 89,
        },
      ],
    });

    expect(computePlacements(game)).toEqual({ Colin: 1, Rishi: 2, yb: 3 });
    expect(parseTimeToSeconds("1:02:03")).toBe(3723);

    game.players[0].total = 110;
    expect(validateExtractedGame(game).some((w) => w.includes("VP categories sum"))).toBe(true);
  });
});

describe("game log parser", () => {
  it("parses the full sample herokuapp .txt log accurately", () => {
    const raw = fs.readFileSync(
      path.join(process.cwd(), "sample-data", "sample_game_log.txt"),
      "utf8"
    );
    const parsed = parseGameLog(raw);

    expect(parsed.herokuGameId).toBe("gb7e0c0a22efb");
    expect(parsed.generations).toBe(10);
    expect(parsed.players).toEqual(expect.arrayContaining(["Raj", "Rishi", "Yeongbok"]));

    expect(parsed.playerSummaries.Raj.corporation).toBe("Curiosity II");
    expect(parsed.playerSummaries.Yeongbok.corporation).toBe("Ecoline");
    expect(parsed.playerSummaries.Rishi.corporation).toBe("Polaris");

    expect(parsed.playerSummaries.Raj.preludes).toEqual(["Prospecting", "Research Grant"]);
    expect(parsed.playerSummaries.Yeongbok.preludes).toEqual(["Biolab", "Corporate Archives"]);
    expect(parsed.playerSummaries.Rishi.preludes).toEqual([
      "Galilean Mining",
      "Strategic Base Planning",
    ]);

    expect(parsed.milestones.map((m) => `${m.player}:${m.name}`)).toEqual([
      "Yeongbok:Coastguard",
      "Yeongbok:Gardener",
      "Rishi:Sponsor",
    ]);
    expect(parsed.awards.map((a) => `${a.player}:${a.name}`)).toEqual([
      "Yeongbok:Botanist",
      "Raj:Thermalist",
      "Raj:Contractor",
    ]);

    expect(parsed.playerSummaries.Yeongbok.tilesPlaced.greenery).toBeGreaterThanOrEqual(10);
    expect(parsed.playerSummaries.Rishi.tilesPlaced.ocean).toBeGreaterThanOrEqual(4);
    expect(parsed.attacks.length).toBeGreaterThanOrEqual(7);
    expect(parsed.cardPlays.length).toBeGreaterThan(40);
  });
});

describe("analytics engine", () => {
  it("merges aliases, computes Elo, leaderboard, corps, and head-to-head", () => {
    const games = normalizeGamesWithAliases(getDemoGames(), DEMO_ALIASES);
    const lb = computeLeaderboard(games);
    const yeongbok = lb.find((p) => p.name === "Yeongbok");
    expect(yeongbok?.games).toBe(3);
    expect(yeongbok?.wins).toBe(2);

    const h2h = computeHeadToHead(games, "Yeongbok", "Rishi");
    expect(h2h.sharedGames).toBe(3);
    expect(h2h.aAhead).toBe(2);
    expect(h2h.bAhead).toBe(1);

    const corps = computeCorpStats(games);
    expect(corps.length).toBeGreaterThanOrEqual(6);

    const elo = computeEloRatings(games);
    expect(elo.Yeongbok).toBeGreaterThan(elo.Raj);
  });

  it("automatically merges case-only player name differences without needing an alias", () => {
    const demo = getDemoGames();
    // Simulate a lowercase "raj" in one game and capitalized "Raj" in another
    demo[0].players[2].player_name = "raj";
    const normalized = normalizeGamesWithAliases(demo, []);
    const lb = computeLeaderboard(normalized);
    const rajEntries = lb.filter((e) => e.name.toLowerCase() === "raj");
    expect(rajEntries).toHaveLength(1);
    expect(rajEntries[0].name).toBe("Raj");
    expect(rajEntries[0].games).toBe(2);
  });
});

describe("deterministic local OCR helpers", () => {
  it("parses standard rows (ignoring time when no penalty column) and escape-velocity rows", () => {
    // Exact numbers from user's Yeongbo / Raj 2-player screenshot (no Penalty column)
    const yeongbo = parseOcrRowNumbers("55 15 5 5 5 19 104 70 1:14:19 131");
    expect(yeongbo).toEqual({
      tr: 55,
      milestones: 15,
      awards: 5,
      greenery: 5,
      city: 5,
      cards: 19,
      escape_penalty: 0,
      total: 104,
      megacredits: 70,
      time_seconds: null,
      actions: 131,
      hasPenaltyColumn: false,
    });

    const raj = parseOcrRowNumbers("40 0 5 7 11 24 87 59 56:42 157");
    expect(raj).toEqual({
      tr: 40,
      milestones: 0,
      awards: 5,
      greenery: 7,
      city: 11,
      cards: 24,
      escape_penalty: 0,
      total: 87,
      megacredits: 59,
      time_seconds: null,
      actions: 157,
      hasPenaltyColumn: false,
    });

    // Escape velocity row (has Penalty column -> keeps time_seconds)
    const colin = parseOcrRowNumbers("36 5 12 4 7 45 0 109 78 29:24 163");
    expect(colin.hasPenaltyColumn).toBe(true);
    expect(colin.escape_penalty).toBe(0);
    expect(colin.total).toBe(109);
    expect(colin.megacredits).toBe(78);
    expect(colin.time_seconds).toBe(29 * 60 + 24);
    expect(colin.actions).toBe(163);

    // Self-heals clipped leading digit on TR ("5" -> "55") using Total
    const clippedYeongbo = parseOcrRowNumbers("5 15 5 5 5 19 104 70 1:14:19 131");
    expect(clippedYeongbo.tr).toBe(55);
    expect(clippedYeongbo.total).toBe(104);
    expect(clippedYeongbo.megacredits).toBe(70);
    expect(clippedYeongbo.actions).toBe(131);
  });

  it("parses header banner and enriches noisy OCR names using the .txt log", () => {
    const hdr = parseHeaderText("Yeongbok won!\nVictory point breakdown after 11 generations");
    expect(hdr).toEqual({ winner: "Yeongbok", generations: 11 });

    const raw = fs.readFileSync(
      path.join(process.cwd(), "sample-data", "sample_game_log.txt"),
      "utf8"
    );
    const log = parseGameLog(raw);

    const template = buildManualTemplate(log);
    expect(template.generations).toBe(10);
    expect(template.players.map((p) => p.corporation)).toEqual(
      expect.arrayContaining(["Curiosity II", "Ecoline", "Polaris"])
    );

    const enriched = enrichWithGameLog(
      {
        winner: "Yeongb0k",
        generations: 9,
        players: [
          {
            name: "Yeongb0k",
            corporation: "Eco1ine",
            tr: 9, // clipped from 49
            milestones: 5, // log knows Yeongbok claimed 2 milestones (10 VP)
            awards: 9,
            greenery: 4, // log knows Yeongbok placed 14 greeneries (14 VP, incl. final greenery)
            city: 14,
            cards: 24,
            escape_penalty: 0,
            total: 120,
            megacredits: 52,
            time_seconds: null,
            actions: null,
            vp_by_generation: [],
          },
        ],
      },
      log
    );
    expect(enriched.generations).toBe(10);
    expect(enriched.players[0].name).toBe("Yeongbok");
    expect(enriched.players[0].corporation).toBe("Ecoline");
    expect(enriched.players[0].milestones).toBe(10);
    expect(enriched.players[0].greenery).toBe(14);
    expect(enriched.players[0].tr).toBe(49);
  });
});
