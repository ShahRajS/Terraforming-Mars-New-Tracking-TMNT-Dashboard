import { GoogleGenAI } from "@google/genai";
import type { ExtractedGame, ExtractedPlayer } from "./types";

const EXTRACTION_PROMPT = `You are reading an end-of-game screenshot from the Terraforming Mars web app (terraforming-mars.herokuapp.com).
Extract the standings table and VP chart and return ONLY valid JSON matching this schema:

{
  "is_tm_result": boolean,          // false if this is not a Terraforming Mars end-game score screen
  "winner": string,                 // name in the "<name> won!" banner
  "generations": number,            // from "Victory point breakdown after N generations"
  "has_penalty_column": boolean,    // true ONLY if the hourglass (Escape Velocity penalty) column is present between VP and Total
  "players": [
    {
      "name": string,               // underlined player name
      "corporation": string,        // corporation name below the player name
      "tr": number,                 // orange globe icon column (Terraform Rating)
      "milestones": number,         // "M" column
      "awards": number,             // "A" column
      "greenery": number,           // green tree icon column
      "city": number,               // grey city icon column
      "cards": number,              // "VP" circle column
      "escape_penalty": number,     // hourglass column if present, else 0 (usually 0 or negative)
      "total": number,              // "Total" column
      "megacredits": number | null, // yellow M€ column (grey text)
      "time": string | null,        // clock column, e.g. "25:49" or "1:02:03"
      "actions": number | null,     // red arrow column
      "vp_by_generation": number[]  // best-effort VP reading per generation from the line chart (1..generations); [] if unreadable
    }
  ]
}
List players in the exact row order shown in the table.`;

export class NotAResultScreenshotError extends Error {
  constructor(message = "This image does not appear to be a Terraforming Mars results screen.") {
    super(message);
    this.name = "NotAResultScreenshotError";
  }
}

export function parseTimeToSeconds(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "number" && Number.isFinite(raw)) return Math.max(0, Math.round(raw));
  const parts = String(raw).trim().split(":").map((part) => Number.parseInt(part, 10));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return null;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

export function formatSeconds(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds)) return "—";
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function toInt(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

function toNullableInt(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n) : null;
}

export function computeComponentSum(p: ExtractedPlayer): number {
  return p.tr + p.milestones + p.awards + p.greenery + p.city + p.cards + p.escape_penalty;
}

export function validateExtractedGame(game: ExtractedGame): string[] {
  const warnings: string[] = [];
  if (!game.generations || game.generations < 1) {
    warnings.push("Generation count looks invalid.");
  }
  if (game.players.length < 1) {
    warnings.push("No players detected in standings table.");
    return warnings;
  }

  for (const p of game.players) {
    const sum = computeComponentSum(p);
    if (sum !== p.total) {
      warnings.push(`${p.name}: VP categories sum to ${sum}, but Total is ${p.total}.`);
    }
  }

  const maxScore = Math.max(...game.players.map((p) => p.total));
  const winnerRow = game.players.find(
    (p) => p.name.toLowerCase() === game.winner.toLowerCase()
  );
  if (!winnerRow) {
    warnings.push(`Winner "${game.winner}" does not match any player row.`);
  } else if (winnerRow.total !== maxScore) {
    warnings.push(`Winner "${game.winner}" (${winnerRow.total} VP) does not have the highest score (${maxScore} VP).`);
  }

  return warnings;
}

export function computePlacements(game: ExtractedGame): Record<string, number> {
  const sorted = [...game.players].sort((a, b) => {
    const aWin = a.name.toLowerCase() === game.winner.toLowerCase() ? 0 : 1;
    const bWin = b.name.toLowerCase() === game.winner.toLowerCase() ? 0 : 1;
    if (aWin !== bWin) return aWin - bWin;
    if (b.total !== a.total) return b.total - a.total;
    return (b.megacredits ?? 0) - (a.megacredits ?? 0);
  });
  const map: Record<string, number> = {};
  sorted.forEach((p, idx) => {
    map[p.name] = idx + 1;
  });
  return map;
}

export function buildGameFingerprint(
  game: ExtractedGame,
  resolveName?: (rawName: string) => string
): string {
  const parts = game.players
    .map((p) => {
      const name = (resolveName ? resolveName(p.name) : p.name).trim().toLowerCase();
      return `${name}:${p.corporation.trim().toLowerCase()}:${p.total}`;
    })
    .sort();
  return `${game.generations}|${parts.join("|")}`;
}

/**
 * Name-independent VP breakdown signature (generations + sorted per-player VP breakdown).
 * Catches duplicate uploads even when OCR slightly misspells a player/corp name or an alias differs.
 */
export function buildScoreSignature(
  generations: number,
  players: Array<{
    tr: number;
    milestones: number;
    awards: number;
    greenery: number;
    city: number;
    cards: number;
    total: number;
  }>
): string {
  const rows = players
    .map(
      (p) =>
        `${p.tr}:${p.milestones}:${p.awards}:${p.greenery}:${p.city}:${p.cards}:${p.total}`
    )
    .sort();
  return `${generations}|${rows.join("|")}`;
}

export function parseExtractionPayload(raw: Record<string, unknown>): ExtractedGame {
  if (raw.is_tm_result === false || !Array.isArray(raw.players) || raw.players.length === 0) {
    throw new NotAResultScreenshotError();
  }

  const hasPenaltyColumn =
    typeof raw.has_penalty_column === "boolean"
      ? raw.has_penalty_column
      : raw.players.some((item) => {
          const p = item as Record<string, unknown>;
          return p.escape_penalty !== undefined && p.escape_penalty !== null;
        });

  const players: ExtractedPlayer[] = raw.players.map((item) => {
    const p = item as Record<string, unknown>;
    const vpArr = Array.isArray(p.vp_by_generation)
      ? p.vp_by_generation.map((v) => toInt(v, 0)).filter((v) => v >= 0)
      : [];

    return {
      name: String(p.name ?? "").trim(),
      corporation: String(p.corporation ?? "").trim(),
      tr: toInt(p.tr),
      milestones: toInt(p.milestones),
      awards: toInt(p.awards),
      greenery: toInt(p.greenery),
      city: toInt(p.city),
      cards: toInt(p.cards),
      escape_penalty: hasPenaltyColumn ? toInt(p.escape_penalty) : 0,
      total: toInt(p.total),
      megacredits: toNullableInt(p.megacredits),
      time_seconds: hasPenaltyColumn
        ? parseTimeToSeconds(
            (p.time as string | number | null | undefined) ??
              (p.time_seconds as number | null | undefined)
          )
        : null,
      actions: toNullableInt(p.actions),
      vp_by_generation: vpArr,
    };
  });

  return {
    winner: String(raw.winner ?? players[0]?.name ?? "").trim(),
    generations: toInt(raw.generations, 1),
    has_penalty_column: hasPenaltyColumn,
    players,
  };
}

const DEFAULT_MODEL_CHAIN = [
  "gemini-3.8-flash",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
];

function isRetryableGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("404") ||
    msg.includes("NOT_FOUND") ||
    msg.includes("high demand")
  );
}

export async function extractGameFromScreenshot(
  imageBuffer: Buffer,
  mimeType: string
): Promise<{ game: ExtractedGame; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const envModel = process.env.GEMINI_MODEL?.trim();
  const modelsToTry = envModel
    ? [envModel, ...DEFAULT_MODEL_CHAIN.filter((m) => m !== envModel)]
    : DEFAULT_MODEL_CHAIN;

  let lastError: unknown = null;

  for (const model of modelsToTry) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [
            {
              inlineData: {
                data: imageBuffer.toString("base64"),
                mimeType,
              },
            },
            EXTRACTION_PROMPT,
          ],
          config: {
            responseMimeType: "application/json",
            temperature: 0,
          },
        });

        const text = response.text;
        if (!text) {
          throw new Error(`Model ${model} returned an empty response.`);
        }

        const parsed = JSON.parse(text) as Record<string, unknown>;
        return { game: parseExtractionPayload(parsed), modelUsed: model };
      } catch (err) {
        lastError = err;
        if (err instanceof NotAResultScreenshotError) throw err;
        if (!isRetryableGeminiError(err)) throw err;
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 700));
        }
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All Gemini models are currently unavailable. Use Local OCR or Manual Entry instead.");
}
