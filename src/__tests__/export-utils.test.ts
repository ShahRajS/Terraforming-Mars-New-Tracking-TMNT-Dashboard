import { describe, expect, it } from "vitest";
import { computeLeaderboard, normalizeGamesWithAliases } from "@/lib/analytics";
import { DEMO_ALIASES, getDemoGames } from "@/lib/demo-data";
import {
  downloadBlob,
  escapeCsvCell,
  GAMES_CSV_HEADERS,
  gamesToCsv,
  gamesToJson,
  LEADERBOARD_CSV_HEADERS,
  leaderboardToCsv,
  leaderboardToJson,
} from "@/lib/export-utils";
import type { GameRecord } from "@/lib/types";

describe("escapeCsvCell", () => {
  it("handles primitives, null, undefined, and non-finite numbers", () => {
    expect(escapeCsvCell("Raj")).toBe("Raj");
    expect(escapeCsvCell(42)).toBe("42");
    expect(escapeCsvCell(-5)).toBe("-5");
    expect(escapeCsvCell(true)).toBe("true");
    expect(escapeCsvCell(false)).toBe("false");
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell(undefined)).toBe("");
    expect(escapeCsvCell(Number.NaN)).toBe("");
    expect(escapeCsvCell(Number.POSITIVE_INFINITY)).toBe("");
  });

  it("quotes and escapes commas, double quotes, and newlines per RFC 4180", () => {
    expect(escapeCsvCell("Morning Star, Inc.")).toBe('"Morning Star, Inc."');
    expect(escapeCsvCell('Said "Mars"')).toBe('"Said ""Mars"""');
    expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"');
    expect(escapeCsvCell("line1\r\nline2")).toBe('"line1\r\nline2"');
  });

  it("neutralizes formula injection on leading =, +, -, @, tab, and CR", () => {
    expect(escapeCsvCell("=SUM(A1:A10)")).toBe("'=SUM(A1:A10)");
    expect(escapeCsvCell("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(escapeCsvCell("-1+1")).toBe("'-1+1");
    expect(escapeCsvCell("@SUM(1+1)")).toBe("'@SUM(1+1)");
    expect(escapeCsvCell("  =HYPERLINK(\"http://evil.test\")")).toBe(
      "\"'  =HYPERLINK(\"\"http://evil.test\"\")\""
    );
    expect(escapeCsvCell("\t=1+1")).toBe("'\t=1+1");
    expect(escapeCsvCell("\r=1+1")).toBe("\"'\\r=1+1\"".replace("\\r", "\r"));
  });

  it("quotes formula cells that also contain commas or quotes", () => {
    expect(escapeCsvCell('=HYPERLINK("https://example.com","click")')).toBe(
      '"\'=HYPERLINK(""https://example.com"",""click"")"'
    );
  });
});

describe("gamesToCsv & gamesToJson", () => {
  it("exports demo games to CSV with exact header and player rows", () => {
    const games = normalizeGamesWithAliases(getDemoGames(), DEMO_ALIASES);
    const csv = gamesToCsv(games);
    const lines = csv.split("\n");

    expect(lines[0]).toBe(GAMES_CSV_HEADERS.join(","));

    const expectedPlayerRows = games.reduce((sum, g) => sum + g.players.length, 0);
    expect(lines).toHaveLength(1 + expectedPlayerRows);

    // Check first player row values match first game's first player
    const firstGame = games[0];
    const firstPlayer = firstGame.players[0];
    expect(lines[1]).toContain(firstGame.id);
    expect(lines[1]).toContain(firstPlayer.player_name);
    expect(lines[1]).toContain(firstPlayer.corporation);
    expect(lines[1]).toContain(`,${firstPlayer.total},`);
  });

  it("neutralizes formula-injection payloads inside game player and notes fields", () => {
    const maliciousGame: GameRecord = {
      id: "game-sec-1",
      played_at: "2026-01-15T12:00:00Z",
      generations: 10,
      winner_name: "=CMD()",
      heroku_game_id: null,
      image_hash: null,
      fingerprint: null,
      screenshot_url: "",
      log_url: null,
      log_summary: null,
      notes: '@IMPORTXML("http://evil.test", "//a")',
      uploader_id: "u1",
      created_at: "2026-01-15T12:00:00Z",
      players: [
        {
          player_name: "=CMD()",
          corporation: "+Evil, Corp",
          tr: 35,
          milestones: 5,
          awards: 5,
          greenery: 4,
          city: 6,
          cards: 20,
          escape_penalty: 0,
          total: 75,
          megacredits: 40,
          time_seconds: null,
          actions: 110,
          placement: 1,
          vp_by_generation: [],
        },
      ],
    };

    const csv = gamesToCsv([maliciousGame]);
    const [, row] = csv.split("\n");

    expect(row).toContain("'=CMD()");
    expect(row).toContain("\"'+" + "Evil, Corp\"");
    expect(row).toContain('"\'@IMPORTXML(""http://evil.test"", ""//a"")"');
  });

  it("returns only the header row when games list is empty", () => {
    expect(gamesToCsv([])).toBe(GAMES_CSV_HEADERS.join(","));
  });

  it("exports games to valid JSON matching original records", () => {
    const games = normalizeGamesWithAliases(getDemoGames(), DEMO_ALIASES);
    const json = gamesToJson(games);
    const parsed = JSON.parse(json) as GameRecord[];

    expect(parsed).toHaveLength(games.length);
    expect(parsed[0].id).toBe(games[0].id);
    expect(parsed[0].players[0].total).toBe(games[0].players[0].total);
  });
});

describe("leaderboardToCsv & leaderboardToJson", () => {
  it("exports leaderboard entries accurately with 1-based ranks", () => {
    const games = normalizeGamesWithAliases(getDemoGames(), DEMO_ALIASES);
    const leaderboard = computeLeaderboard(games);

    const csv = leaderboardToCsv(leaderboard);
    const lines = csv.split("\n");

    expect(lines[0]).toBe(LEADERBOARD_CSV_HEADERS.join(","));
    expect(lines).toHaveLength(1 + leaderboard.length);

    const firstRowCols = lines[1].split(",");
    expect(firstRowCols[0]).toBe("1");
    expect(firstRowCols[1]).toBe(leaderboard[0].name);
    expect(firstRowCols[2]).toBe(String(leaderboard[0].elo));
    expect(firstRowCols[3]).toBe(String(leaderboard[0].wins));
    expect(firstRowCols[4]).toBe(String(leaderboard[0].games));
  });

  it("neutralizes formula-like player names and handles null avgTimeSeconds", () => {
    const csv = leaderboardToCsv([
      {
        name: "-BobbyTables",
        games: 2,
        wins: 1,
        winRate: 0.5,
        avgScore: 95.5,
        bestScore: 102,
        avgPlacement: 1.5,
        avgTr: 40,
        avgMilestones: 5,
        avgAwards: 5,
        avgGreenery: 6,
        avgCity: 8,
        avgCards: 31.5,
        avgTimeSeconds: null,
        elo: 1512,
      },
    ]);

    const [, row] = csv.split("\n");
    expect(row).toBe(
      "1,'-BobbyTables,1512,1,2,50,95.5,102,1.5,40,5,5,6,8,31.5,"
    );
  });

  it("returns only the header row when leaderboard is empty", () => {
    expect(leaderboardToCsv([])).toBe(LEADERBOARD_CSV_HEADERS.join(","));
  });

  it("exports leaderboard to valid JSON matching original entries", () => {
    const games = normalizeGamesWithAliases(getDemoGames(), DEMO_ALIASES);
    const leaderboard = computeLeaderboard(games);
    const json = leaderboardToJson(leaderboard);
    const parsed = JSON.parse(json);

    expect(parsed).toEqual(leaderboard);
  });
});

describe("downloadBlob", () => {
  it("no-ops safely in non-browser (SSR/Node) environments", () => {
    expect(() =>
      downloadBlob("test.csv", "a,b\n1,2", "text/csv;charset=utf-8;")
    ).not.toThrow();
  });
});
