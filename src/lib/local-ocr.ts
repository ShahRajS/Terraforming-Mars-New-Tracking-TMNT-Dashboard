import { parseTimeToSeconds } from "./extractor";
import type { ExtractedGame, ExtractedPlayer, ParsedGameLog } from "./types";
import { extractVpCurveFromCanvas } from "./vp-curve-ocr";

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
  hasPenaltyColumn: boolean;
}

/**
 * Deterministically parses the numeric portion of a single Terraforming Mars standings row.
 * Uses the VP sum invariant (TR + M + A + Green + City + Cards [+ Pen] === Total)
 * to reliably distinguish standard games from Escape Velocity (Penalty column) games.
 * Per user policy: when no Penalty column is present, time_seconds is ignored (set to null).
 */
export function parseOcrRowNumbers(
  rawText: string,
  forcePenaltyColumn?: boolean
): ParsedRowNumbers {
  const cleaned = rawText
    .replace(/[|]/g, " ")
    .replace(/[Oo](?=\d)/g, "0")
    .replace(/(?<=\d)[Oo]/g, "0")
    .replace(/\s+/g, " ")
    .trim();

  // Extract time token (e.g. 25:49 or 1:14:19)
  const timeMatch = cleaned.match(/\b(\d{1,2}:\d{2}(?::\d{2})?)\b/);
  const parsedTime = timeMatch ? parseTimeToSeconds(timeMatch[1]) : null;

  let beforeTime = cleaned;
  let afterTime = "";
  if (timeMatch && timeMatch.index !== undefined) {
    beforeTime = cleaned.slice(0, timeMatch.index);
    afterTime = cleaned.slice(timeMatch.index + timeMatch[0].length);
  }

  const numsBefore = (beforeTime.match(/-?\d+/g) ?? []).map((n) => Number.parseInt(n, 10));
  const numsAfter = (afterTime.match(/-?\d+/g) ?? []).map((n) => Number.parseInt(n, 10));
  const actions = numsAfter.length > 0 ? numsAfter[0] : null;

  const tr = numsBefore[0] ?? 20;
  const milestones = numsBefore[1] ?? 0;
  const awards = numsBefore[2] ?? 0;
  const greenery = numsBefore[3] ?? 0;
  const city = numsBefore[4] ?? 0;
  const cards = numsBefore[5] ?? 0;
  const sum6 = tr + milestones + awards + greenery + city + cards;

  // Determine whether a Penalty column exists using math first, then column count
  let hasPenaltyColumn: boolean;
  if (forcePenaltyColumn !== undefined) {
    hasPenaltyColumn = forcePenaltyColumn;
  } else if (numsBefore.length >= 7 && numsBefore[6] === sum6) {
    // Exact 6-category match -> standard table without Penalty column
    hasPenaltyColumn = false;
  } else if (numsBefore.length >= 8 && sum6 + numsBefore[6] === numsBefore[7]) {
    // Exact 7-category match (with Penalty) -> Escape Velocity table
    hasPenaltyColumn = true;
  } else {
    // Fallback by count: 9 numbers before time = 6 VP + pen + total + M€
    hasPenaltyColumn = numsBefore.length >= 9;
  }

  let escape_penalty = 0;
  let total: number;
  let megacredits: number | null;

  if (hasPenaltyColumn) {
    escape_penalty = numsBefore[6] ?? 0;
    total = numsBefore[7] ?? sum6 + escape_penalty;
    megacredits = numsBefore[8] ?? null;
  } else {
    total = numsBefore[6] ?? sum6;
    megacredits = numsBefore[7] ?? null;
  }

  // Self-heal clipped leading digit on TR (e.g. OCR read "5" instead of "55", or "0" instead of "40")
  // when all other columns add up cleanly to Total.
  let repairedTr = tr;
  const currentSum = repairedTr + milestones + awards + greenery + city + cards + escape_penalty;
  if (currentSum !== total) {
    const expectedTr = total - (milestones + awards + greenery + city + cards + escape_penalty);
    if (
      expectedTr >= 20 &&
      expectedTr <= 150 &&
      (String(expectedTr).endsWith(String(repairedTr)) ||
        String(expectedTr).startsWith(String(repairedTr)))
    ) {
      repairedTr = expectedTr;
    }
  }

  return {
    tr: repairedTr,
    milestones,
    awards,
    greenery,
    city,
    cards,
    escape_penalty,
    total,
    megacredits,
    // Ignore time taken in metrics when there is no Penalty column
    time_seconds: hasPenaltyColumn ? parsedTime : null,
    actions,
    hasPenaltyColumn,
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
 * to snap player names, exact corporations, generation count, and verify/repair
 * Milestones VP (5 per claimed milestone), Greenery VP (1 per greenery tile), and TR.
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

    if (!bestName) return p;

    usedLogPlayers.add(bestName);
    const summary = log.playerSummaries[bestName];
    let tr = p.tr;
    let milestones = p.milestones;
    let greenery = p.greenery;

    if (summary) {
      // Exact Milestones VP from log (each claimed milestone = 5 VP)
      const logMilestonesVp = summary.milestonesClaimed.length * 5;
      if (milestones !== logMilestonesVp) {
        milestones = logMilestonesVp;
      }

      // Exact Greenery VP from log (each greenery tile = 1 VP)
      const logGreeneryVp = summary.tilesPlaced.greenery;
      if (greenery !== logGreeneryVp && logGreeneryVp >= 0) {
        greenery = logGreeneryVp;
      }

      // Re-check TR against Total after snapping exact Milestones & Greenery from log
      const sumNow = tr + milestones + p.awards + greenery + p.city + p.cards + p.escape_penalty;
      if (sumNow !== p.total) {
        const expectedTr =
          p.total - (milestones + p.awards + greenery + p.city + p.cards + p.escape_penalty);
        if (
          expectedTr >= 20 &&
          expectedTr <= 150 &&
          (tr < 20 ||
            String(expectedTr).endsWith(String(tr)) ||
            String(expectedTr).startsWith(String(tr)))
        ) {
          tr = expectedTr;
        }
      }
    }

    return {
      ...p,
      name: bestName,
      corporation: summary?.corporation || p.corporation,
      tr,
      milestones,
      greenery,
    };
  });

  const winnerMatch = players.find(
    (p) => similarityScore(p.name, game.winner) > 0.5
  );

  return {
    winner: winnerMatch?.name || players[0]?.name || game.winner,
    generations: log.generations || game.generations,
    has_penalty_column: game.has_penalty_column,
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
      has_penalty_column: false,
      players,
    };
  }

  return {
    winner: "Player 1",
    generations: 10,
    has_penalty_column: false,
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
  bgR: number;
  bgG: number;
  bgB: number;
}

/**
 * Detects individual colored player rows in the standings table.
 * Splits adjacent rows whenever the dominant horizontal band RGB color shifts
 * (e.g. Red row immediately touching Purple row with 0px gap).
 */
function detectColoredRowBands(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): RowBand[] {
  const scanHeight = Math.floor(height * 0.65);
  const imgData = ctx.getImageData(0, 0, width, scanHeight).data;

  interface ScanlineInfo {
    saturated: boolean;
    minX: number;
    maxX: number;
    r: number;
    g: number;
    b: number;
  }

  const lines: ScanlineInfo[] = [];

  for (let y = 0; y < scanHeight; y++) {
    let satCount = 0;
    let minX = width;
    let maxX = 0;
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;

    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = imgData[idx];
      const g = imgData[idx + 1];
      const b = imgData[idx + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (max - min > 35 && max > 55) {
        satCount++;
        rSum += r;
        gSum += g;
        bSum += b;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }

    const saturated = satCount > width * 0.35;
    lines.push({
      saturated,
      minX,
      maxX,
      r: satCount > 0 ? Math.round(rSum / satCount) : 0,
      g: satCount > 0 ? Math.round(gSum / satCount) : 0,
      b: satCount > 0 ? Math.round(bSum / satCount) : 0,
    });
  }

  const bands: RowBand[] = [];
  let active: {
    yStart: number;
    yEnd: number;
    minX: number;
    maxX: number;
    rSum: number;
    gSum: number;
    bSum: number;
    count: number;
  } | null = null;

  const flush = () => {
    if (!active) return;
    if (active.yEnd - active.yStart + 1 >= 22) {
      bands.push({
        yStart: active.yStart,
        yEnd: active.yEnd,
        xStart: active.minX,
        xEnd: active.maxX,
        bgR: Math.round(active.rSum / active.count),
        bgG: Math.round(active.gSum / active.count),
        bgB: Math.round(active.bSum / active.count),
      });
    }
    active = null;
  };

  for (let y = 0; y < scanHeight; y++) {
    const line = lines[y];
    if (!line.saturated) {
      flush();
      continue;
    }

    if (!active) {
      active = {
        yStart: y,
        yEnd: y,
        minX: line.minX,
        maxX: line.maxX,
        rSum: line.r,
        gSum: line.g,
        bSum: line.b,
        count: 1,
      };
    } else {
      const avgR = active.rSum / active.count;
      const avgG = active.gSum / active.count;
      const avgB = active.bSum / active.count;
      const colorDiff =
        Math.abs(line.r - avgR) + Math.abs(line.g - avgG) + Math.abs(line.b - avgB);

      if (colorDiff > 45) {
        // Adjacent player row with a different color!
        flush();
        active = {
          yStart: y,
          yEnd: y,
          minX: line.minX,
          maxX: line.maxX,
          rSum: line.r,
          gSum: line.g,
          bSum: line.b,
          count: 1,
        };
      } else {
        active.yEnd = y;
        if (line.minX < active.minX) active.minX = line.minX;
        if (line.maxX > active.maxX) active.maxX = line.maxX;
        active.rSum += line.r;
        active.gSum += line.g;
        active.bSum += line.b;
        active.count += 1;
      }
    }
  }
  flush();

  return bands;
}

/**
 * Finds the safest vertical split point between the Player/Corp column (left)
 * and the TR numeric column (right) across ALL rows combined so every row shares
 * the exact same column boundary and never clips the first digit of TR.
 */
function findTableNameSplitX(
  fullCtx: CanvasRenderingContext2D,
  bands: RowBand[]
): number {
  const xStart = Math.min(...bands.map((b) => b.xStart));
  const xEnd = Math.max(...bands.map((b) => b.xEnd));
  const rowWidth = xEnd - xStart;

  // In TM herokuapp standings, Name/Corp is within [0%, 28%] and TR starts around 29%–33%.
  // Keep searchStart/searchEnd strictly before the TR column center so we never split inside TR.
  const searchStart = Math.round(rowWidth * 0.21);
  const searchEnd = Math.round(rowWidth * 0.30);

  // Count foreground pixels at each column x across all player rows
  const colFg = new Int32Array(rowWidth);
  for (const band of bands) {
    const bw = band.xEnd - band.xStart;
    const bh = band.yEnd - band.yStart + 1;
    const bgLuma = 0.299 * band.bgR + 0.587 * band.bgG + 0.114 * band.bgB;
    const imgData = fullCtx.getImageData(band.xStart, band.yStart, bw, bh).data;

    for (let x = 0; x < bw; x++) {
      const globalX = band.xStart - xStart + x;
      if (globalX < searchStart || globalX > searchEnd) continue;
      for (let y = 3; y < bh - 3; y++) {
        const idx = (y * bw + x) * 4;
        const r = imgData[idx];
        const g = imgData[idx + 1];
        const b = imgData[idx + 2];
        const dist = Math.hypot(r - band.bgR, g - band.bgG, b - band.bgB);
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (dist > 34 && luma > bgLuma + 12) {
          colFg[globalX]++;
        }
      }
    }
  }

  let bestGapCenter = Math.round(rowWidth * 0.27);
  let bestGapWidth = 0;
  let curStart = -1;

  for (let x = searchStart; x <= searchEnd; x++) {
    if (colFg[x] <= 1) {
      if (curStart === -1) curStart = x;
    } else if (curStart !== -1) {
      const w = x - curStart;
      if (w > bestGapWidth) {
        bestGapWidth = w;
        bestGapCenter = Math.round(curStart + w / 2);
      }
      curStart = -1;
    }
  }

  if (curStart !== -1) {
    const w = searchEnd - curStart;
    if (w > bestGapWidth) {
      bestGapCenter = Math.round(curStart + w / 2);
    }
  }

  return xStart + bestGapCenter;
}

/**
 * Crops a region and binarizes foreground text against the row's actual background RGB.
 * Preserves both bright white VP numbers and dimmer grey M€/Time/Actions text.
 */
function cropToHighContrastCanvas(
  source: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  bg: { r: number; g: number; b: number } | null,
  scale = 2.5
): HTMLCanvasElement {
  const pad = 12;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sw * scale)) + pad * 2;
  canvas.height = Math.max(1, Math.round(sh * scale)) + pad * 2;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Draw onto an offscreen canvas first so we only threshold the image area
  const work = document.createElement("canvas");
  work.width = Math.max(1, Math.round(sw * scale));
  work.height = Math.max(1, Math.round(sh * scale));
  const wctx = work.getContext("2d")!;
  wctx.imageSmoothingEnabled = true;
  wctx.drawImage(source, sx, sy, sw, sh, 0, 0, work.width, work.height);

  const img = wctx.getImageData(0, 0, work.width, work.height);
  const d = img.data;
  const bgLuma = bg ? 0.299 * bg.r + 0.587 * bg.g + 0.114 * bg.b : 55;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;

    let isText: boolean;
    if (bg) {
      const dist = Math.hypot(r - bg.r, g - bg.g, b - bg.b);
      isText = dist > 32 && luma > bgLuma + 14;
    } else {
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      isText = luma > 145 && sat < 65;
    }

    const v = isText ? 0 : 255;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  wctx.putImageData(img, 0, 0);
  ctx.drawImage(work, pad, pad);
  return canvas;
}

/**
 * Runs 100% deterministic browser-side OCR (Tesseract.js + color-transition row segmentation)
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
      const headerCanvas = cropToHighContrastCanvas(
        img,
        0,
        0,
        img.naturalWidth,
        headerHeight,
        null,
        2
      );
      const headerRes = await worker.recognize(headerCanvas);
      const { winner: headerWinner, generations: headerGens } = parseHeaderText(
        headerRes.data.text
      );

      // 2. Read each detected player row (Left Name/Corp + Right Numeric Columns)
      const rawRows: { name: string; corporation: string; numbersText: string }[] = [];
      const tableSplitX = findTableNameSplitX(fullCtx, bands);

      for (let i = 0; i < bands.length; i++) {
        onProgress?.(`Reading player row ${i + 1} of ${bands.length}...`);
        const b = bands[i];
        const rowHeight = b.yEnd - b.yStart + 1;
        const splitX = tableSplitX;
        const bg = { r: b.bgR, g: b.bgG, b: b.bgB };

        const leftCanvas = cropToHighContrastCanvas(
          img,
          b.xStart + 2,
          b.yStart + 2,
          Math.max(10, splitX - b.xStart - 2),
          Math.max(10, rowHeight - 4),
          bg,
          2.5
        );
        const rightCanvas = cropToHighContrastCanvas(
          img,
          splitX,
          b.yStart + 2,
          Math.max(10, b.xEnd - splitX - 2),
          Math.max(10, rowHeight - 4),
          bg,
          3
        );

        await worker.setParameters({ tessedit_char_whitelist: "" });
        const leftRes = await worker.recognize(leftCanvas);

        await worker.setParameters({ tessedit_char_whitelist: "0123456789:- " });
        const rightRes = await worker.recognize(rightCanvas);

        const leftLines = leftRes.data.text
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean);

        rawRows.push({
          name: leftLines[0] || `Player ${i + 1}`,
          corporation: leftLines.slice(1).join(" ").trim(),
          numbersText: rightRes.data.text,
        });
      }

      // First pass to detect whether the table has a Penalty column across rows (majority vote)
      const firstPass = rawRows.map((r) => parseOcrRowNumbers(r.numbersText));
      const penaltyVotes = firstPass.filter((r) => r.hasPenaltyColumn).length;
      const tableHasPenalty = penaltyVotes > rawRows.length / 2;

      const players: ExtractedPlayer[] = rawRows.map((r) => {
        const nums = parseOcrRowNumbers(r.numbersText, tableHasPenalty);
        return {
          name: r.name,
          corporation: r.corporation,
          tr: nums.tr,
          milestones: nums.milestones,
          awards: nums.awards,
          greenery: nums.greenery,
          city: nums.city,
          cards: nums.cards,
          escape_penalty: nums.escape_penalty,
          total: nums.total,
          megacredits: nums.megacredits,
          time_seconds: nums.time_seconds,
          actions: nums.actions,
          vp_by_generation: [],
        };
      });

      const generations = headerGens || logSummary?.generations || 10;

      // Sample VP progression curves from the bottom chart region using each row's RGB color
      let vpCurves: number[][] = [];
      try {
        onProgress?.("Sampling VP progression chart...");
        const rowColors = bands.map((b) => ({ r: b.bgR, g: b.bgG, b: b.bgB }));
        const finalTotals = players.map((p) => p.total);
        vpCurves = extractVpCurveFromCanvas(
          fullCtx,
          img.naturalWidth,
          img.naturalHeight,
          generations,
          rowColors,
          finalTotals
        );
      } catch {
        vpCurves = [];
      }

      const playersWithCurves: ExtractedPlayer[] = players.map((p, idx) => ({
        ...p,
        vp_by_generation: vpCurves[idx] ?? [],
      }));

      const rawGame: ExtractedGame = {
        winner: headerWinner || playersWithCurves[0]?.name || "Player 1",
        generations,
        has_penalty_column: tableHasPenalty,
        players: playersWithCurves,
      };

      return enrichWithGameLog(rawGame, logSummary);
    } finally {
      await worker.terminate();
    }
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
