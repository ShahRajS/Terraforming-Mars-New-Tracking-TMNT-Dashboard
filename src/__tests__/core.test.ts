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
    expect(game.players[2].time_seconds).toBe(42 * 60 + 34);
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
