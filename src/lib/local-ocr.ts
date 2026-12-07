import { parseTimeToSeconds } from "./extractor";
import type { ExtractedGame, ExtractedPlayer, ParsedGameLog } from "./types";

export interface ParsedRowNumbers {
  tr: number;
  milestones: number;
  awards: number;
  greenery: number;
  city: number;
  cards: number;
  escape_penalty: number;
  total: number;
  megacredits: number | null;
  time_seconds: number | null;
  actions: number | null;
}

/**
 * Deterministically parses the numeric portion of a Terraforming Mars standings row.
 * Handles both standard (6 VP cols + Total + M€ + Time + Actions)
 * and Escape Velocity (7 VP cols + Total + M€ + Time + Actions) layouts.
 */
export function parseOcrRowNumbers(rawText: string): ParsedRowNumbers {
  const cleaned = rawText
    .replace(/[|]/g, " ")
    .replace(/[Oo](?=\d)/g, "0")
    .replace(/(?<=\d)[Oo]/g, "0")
    .replace(/\s+/g, " ")
    .trim();

  // Extract time token (e.g. 25:49 or 1:02:03)
  const timeMatch = cleaned.match(/\b(\d{1,2}:\d{2}(?::\d{2})?)\b/);
  const time_seconds = timeMatch ? parseTimeToSeconds(timeMatch[1]) : null;

  let beforeTime = cleaned;
  let afterTime = "";
  if (timeMatch && timeMatch.index !== undefined) {
    beforeTime = cleaned.slice(0, timeMatch.index);
    afterTime = cleaned.slice(timeMatch.index + timeMatch[0].length);
  }

  const numsBefore = (beforeTime.match(/-?\d+/g) ?? []).map((n) => Number.parseInt(n, 10));
  const numsAfter = (afterTime.match(/-?\d+/g) ?? []).map((n) => Number.parseInt(n, 10));

  const actions = numsAfter.length > 0 ? numsAfter[0] : null;

  // Layout with Escape Velocity hourglass column (9 numbers before time: 6 VP + pen + total + M€)
  if (numsBefore.length >= 9) {
    const [tr, milestones, awards, greenery, city, cards, escape_penalty, total, megacredits] =
      numsBefore;
    return {
      tr,
      milestones,
      awards,
      greenery,
      city,
      cards,
      escape_penalty,
      total,
      megacredits,
      time_seconds,
      actions,
    };
  }

  // Standard layout (8 numbers before time: 6 VP + total + M€)
  if (numsBefore.length === 8) {
    const [tr, milestones, awards, greenery, city, cards, total, megacredits] = numsBefore;
    return {
      tr,
      milestones,
      awards,
      greenery,
      city,
      cards,
      escape_penalty: 0,
      total,
      megacredits,
      time_seconds,
      actions,
    };
  }

  // Fallback if M€ wasn't read (7 numbers before time: 6 VP + total)
  const tr = numsBefore[0] ?? 20;
  const milestones = numsBefore[1] ?? 0;
  const awards = numsBefore[2] ?? 0;
  const greenery = numsBefore[3] ?? 0;
  const city = numsBefore[4] ?? 0;
  const cards = numsBefore[5] ?? 0;
  const total = numsBefore[6] ?? tr + milestones + awards + greenery + city + cards;

  return {
    tr,
    milestones,
    awards,
    greenery,
    city,
    cards,
    escape_penalty: 0,
    total,
    megacredits: numsBefore[7] ?? null,
    time_seconds,
    actions,
  };
}

export function parseHeaderText(rawText: string): { winner: string | null; generations: number | null } {
  const genMatch = rawText.match(/after\s+(\d+)\s+generation/i);
  const generations = genMatch ? Number.parseInt(genMatch[1], 10) : null;

  const winnerMatch = rawText.match(/([A-Za-z0-9_.\- ]{1,30}?)\s+won!/i);
  const winner = winnerMatch ? winnerMatch[1].trim() : null;

  return { winner, generations };
}

function similarityScore(a: string, b: string): number {
  const s1 = a.toLowerCase().replace(/[^a-z0-9]/g, "");
  const s2 = b.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;
  if (s1.includes(s2) || s2.includes(s1)) return 0.8;
  let matches = 0;
  const set2 = new Set(s2.split(""));
  for (const ch of s1) {
    if (set2.has(ch)) matches++;
  }
  return matches / Math.max(s1.length, s2.length);
}

/**
 * Cross-checks OCR-extracted results against the deterministic .txt game log
 * to snap player names, exact corporations, and generation count.
 */
export function enrichWithGameLog(
  game: ExtractedGame,
  log: ParsedGameLog | null
): ExtractedGame {
  if (!log) return game;

  const usedLogPlayers = new Set<string>();
  const players = game.players.map((p) => {
    let bestName: string | null = null;
    let bestScore = 0.45;
    for (const lp of log.players) {
      if (usedLogPlayers.has(lp)) continue;
      const sc = similarityScore(p.name, lp);
      if (sc > bestScore) {
        bestScore = sc;
        bestName = lp;
      }
    }

    if (bestName) {
      usedLogPlayers.add(bestName);
      const summary = log.playerSummaries[bestName];
      return {
        ...p,
        name: bestName,
        corporation: summary?.corporation || p.corporation,
      };
    }
    return p;
  });

  const winnerMatch = players.find(
    (p) => similarityScore(p.name, game.winner) > 0.5
  );

  return {
    winner: winnerMatch?.name || players[0]?.name || game.winner,
    generations: log.generations || game.generations,
    players,
  };
}

/**
 * Creates a zero-AI manual entry template, pre-filled from the .txt game log if provided.
 */
export function buildManualTemplate(log: ParsedGameLog | null): ExtractedGame {
  if (log && log.players.length > 0) {
    const players: ExtractedPlayer[] = log.players.map((name) => ({
      name,
      corporation: log.playerSummaries[name]?.corporation ?? "",
      tr: 20,
      milestones: (log.playerSummaries[name]?.milestonesClaimed.length ?? 0) * 5,
      awards: 0,
      greenery: log.playerSummaries[name]?.tilesPlaced.greenery ?? 0,
      city: 0,
      cards: 0,
      escape_penalty: 0,
      total: 20,
      megacredits: null,
      time_seconds: null,
      actions: null,
      vp_by_generation: [],
    }));

    return {
      winner: players[0].name,
      generations: log.generations,
      players,
    };
  }

  return {
    winner: "Player 1",
    generations: 10,
    players: [
      {
        name: "Player 1",
        corporation: "",
        tr: 20,
        milestones: 0,
        awards: 0,
        greenery: 0,
        city: 0,
        cards: 0,
        escape_penalty: 0,
        total: 20,
        megacredits: null,
        time_seconds: null,
        actions: null,
        vp_by_generation: [],
      },
      {
        name: "Player 2",
        corporation: "",
        tr: 20,
        milestones: 0,
        awards: 0,
        greenery: 0,
        city: 0,
        cards: 0,
        escape_penalty: 0,
        total: 20,
        megacredits: null,
        time_seconds: null,
        actions: null,
        vp_by_generation: [],
      },
    ],
  };
}

interface RowBand {
  yStart: number;
  yEnd: number;
  xStart: number;
  xEnd: number;
}

function detectColoredRowBands(ctx: CanvasRenderingContext2D, width: number, height: number): RowBand[] {
  // Standings table is always in the top ~65% of the screenshot (above the VP chart)
  const scanHeight = Math.floor(height * 0.65);
  const imgData = ctx.getImageData(0, 0, width, scanHeight).data;

  const rowFlags: { saturated: boolean; minX: number; maxX: number }[] = [];

  for (let y = 0; y < scanHeight; y++) {
    let satCount = 0;
    let minX = width;
    let maxX = 0;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = imgData[idx];
      const g = imgData[idx + 1];
      const b = imgData[idx + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      // Saturated colored player row background (distinct from grey #36393f and white text)
      if (max - min > 38 && max > 60) {
        satCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
    // Player row spans at least 35% of image width
    rowFlags.push({
      saturated: satCount > width * 0.35,
      minX,
      maxX,
    });
  }

  const rawBands: RowBand[] = [];
  let inBand = false;
  let startY = 0;
  let bandMinX = width;
  let bandMaxX = 0;

  for (let y = 0; y < scanHeight; y++) {
    const f = rowFlags[y];
    if (f.saturated) {
      if (!inBand) {
        inBand = true;
        startY = y;
        bandMinX = f.minX;
        bandMaxX = f.maxX;
      } else {
        if (f.minX < bandMinX) bandMinX = f.minX;
        if (f.maxX > bandMaxX) bandMaxX = f.maxX;
      }
    } else if (inBand) {
      if (y - startY >= 24) {
        rawBands.push({ yStart: startY, yEnd: y - 1, xStart: bandMinX, xEnd: bandMaxX });
      }
      inBand = false;
    }
  }
  if (inBand && scanHeight - startY >= 24) {
    rawBands.push({ yStart: startY, yEnd: scanHeight - 1, xStart: bandMinX, xEnd: bandMaxX });
  }

  // Split very tall merged bands if two adjacent player rows have similar saturated colors
  // (typical single player row height is ~40-85px; if a band is >1.7x the median/minimum height, split it)
  if (rawBands.length === 0) return [];
  const minH = Math.min(...rawBands.map((b) => b.yEnd - b.yStart + 1));
  const finalBands: RowBand[] = [];

  for (const band of rawBands) {
    const h = band.yEnd - band.yStart + 1;
    const count = Math.max(1, Math.round(h / Math.max(minH, 45)));
    if (count > 1 && h > minH * 1.7) {
      const step = h / count;
      for (let i = 0; i < count; i++) {
        finalBands.push({
          yStart: Math.round(band.yStart + i * step),
          yEnd: Math.round(band.yStart + (i + 1) * step) - 1,
          xStart: band.xStart,
          xEnd: band.xEnd,
        });
      }
    } else {
      finalBands.push(band);
    }
  }

  return finalBands;
}

function cropToHighContrastCanvas(
  source: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  scale = 2
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sw * scale));
  canvas.height = Math.max(1, Math.round(sh * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  // Convert light/white text on dark/colored row into crisp black text on pure white
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    // White / light-grey text has high luminance and low saturation
    const isText = luma > 155 && sat < 65;
    const v = isText ? 0 : 255;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Runs 100% deterministic browser-side OCR (Tesseract.js + canvas row segmentation)
 * on a Terraforming Mars standings screenshot. Zero AI API calls.
 */
export async function extractGameLocallyInBrowser(
  file: File,
  logSummary: ParsedGameLog | null = null,
  onProgress?: (status: string) => void
): Promise<ExtractedGame> {
  onProgress?.("Loading screenshot into canvas...");
  const imageUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image file."));
      el.src = imageUrl;
    });

    const fullCanvas = document.createElement("canvas");
    fullCanvas.width = img.naturalWidth;
    fullCanvas.height = img.naturalHeight;
    const fullCtx = fullCanvas.getContext("2d")!;
    fullCtx.drawImage(img, 0, 0);

    const bands = detectColoredRowBands(fullCtx, img.naturalWidth, img.naturalHeight);
    if (bands.length === 0) {
      throw new Error(
        "Could not detect colored player rows automatically. Try Gemini Vision or Manual Entry."
      );
    }

    onProgress?.("Initializing local OCR engine...");
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng");

    try {
      // 1. Read header region above the first player row
      onProgress?.("Reading header & generation count...");
      const headerHeight = Math.max(40, bands[0].yStart);
      const headerCanvas = cropToHighContrastCanvas(img, 0, 0, img.naturalWidth, headerHeight, 2);
      const headerRes = await worker.recognize(headerCanvas);
      const { winner: headerWinner, generations: headerGens } = parseHeaderText(
        headerRes.data.text
      );

      // 2. Read each detected player row (split into Left Name/Corp + Right Numeric Columns)
      const players: ExtractedPlayer[] = [];
      for (let i = 0; i < bands.length; i++) {
        onProgress?.(`Reading player row ${i + 1} of ${bands.length}...`);
        const b = bands[i];
        const rowWidth = b.xEnd - b.xStart;
        const rowHeight = b.yEnd - b.yStart + 1;
        const splitX = b.xStart + Math.round(rowWidth * 0.27);

        const leftCanvas = cropToHighContrastCanvas(
          img,
          b.xStart,
          b.yStart,
          splitX - b.xStart,
          rowHeight,
          2.5
        );
        const rightCanvas = cropToHighContrastCanvas(
          img,
          splitX,
          b.yStart,
          b.xEnd - splitX,
          rowHeight,
          2.5
        );

        const [leftRes, rightRes] = await Promise.all([
          worker.recognize(leftCanvas),
          worker.recognize(rightCanvas),
        ]);

        const leftLines = leftRes.data.text
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean);
        const name = leftLines[0] || `Player ${i + 1}`;
        const corporation = leftLines.slice(1).join(" ").trim();

        const nums = parseOcrRowNumbers(rightRes.data.text);

        players.push({
          name,
          corporation,
          ...nums,
          vp_by_generation: [],
        });
      }

      const rawGame: ExtractedGame = {
        winner: headerWinner || players[0]?.name || "Player 1",
        generations: headerGens || logSummary?.generations || 10,
        players,
      };

      return enrichWithGameLog(rawGame, logSummary);
    } finally {
      await worker.terminate();
    }
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
