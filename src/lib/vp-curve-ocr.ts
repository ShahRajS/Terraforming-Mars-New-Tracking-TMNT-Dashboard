export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface MapPixelsOptions {
  yTop: number;
  yBottom: number;
  minVp?: number;
  maxVp: number;
  finalTotal?: number;
}

/**
 * Pure helper that converts sampled Y-pixel coordinates (one per generation)
 * from a chart plot box into integer VP values.
 *
 * Canvas Y coordinates increase downward, so `yTop` maps to `maxVp` and
 * `yBottom` maps to `minVp` (default 0). Missing (`null`) samples caused by
 * overlapping lines are linearly interpolated from neighboring valid samples.
 */
export function mapPixelsToVpValues(
  ySamples: (number | null)[],
  options: MapPixelsOptions
): number[] {
  const { yTop, yBottom, maxVp, finalTotal } = options;
  const minVp = options.minVp ?? 0;

  if (ySamples.length === 0 || yBottom <= yTop || !Number.isFinite(maxVp)) {
    return [];
  }

  const validIndices: number[] = [];
  for (let i = 0; i < ySamples.length; i++) {
    const y = ySamples[i];
    if (y !== null && Number.isFinite(y)) {
      validIndices.push(i);
    }
  }

  if (validIndices.length === 0) {
    return [];
  }

  const spanY = yBottom - yTop;
  const spanVp = maxVp - minVp;

  const rawValues: (number | null)[] = ySamples.map((y) => {
    if (y === null || !Number.isFinite(y)) return null;
    const normalized = Math.max(0, Math.min(1, (yBottom - y) / spanY));
    return minVp + normalized * spanVp;
  });

  // Fill null gaps: carry nearest valid for leading/trailing, linear interpolation for interior
  const filled: number[] = new Array(ySamples.length).fill(minVp);

  const firstValid = validIndices[0];
  const lastValid = validIndices[validIndices.length - 1];

  for (let i = 0; i < firstValid; i++) {
    filled[i] = rawValues[firstValid] as number;
  }

  for (let i = lastValid + 1; i < ySamples.length; i++) {
    filled[i] = rawValues[lastValid] as number;
  }

  for (let v = 0; v < validIndices.length; v++) {
    const idx = validIndices[v];
    filled[idx] = rawValues[idx] as number;

    if (v + 1 < validIndices.length) {
      const nextIdx = validIndices[v + 1];
      const gap = nextIdx - idx;
      if (gap > 1) {
        const startVal = rawValues[idx] as number;
        const endVal = rawValues[nextIdx] as number;
        for (let step = 1; step < gap; step++) {
          const ratio = step / gap;
          filled[idx + step] = startVal + ratio * (endVal - startVal);
        }
      }
    }
  }

  const ceiling = Math.max(maxVp, finalTotal ?? maxVp);
  const rounded = filled.map((val) =>
    Math.max(Math.round(minVp), Math.min(Math.round(ceiling), Math.round(val)))
  );

  if (finalTotal !== undefined && Number.isFinite(finalTotal) && rounded.length > 0) {
    rounded[rounded.length - 1] = Math.round(finalTotal);
  }

  return rounded;
}

function colorDistance(r: number, g: number, b: number, target: RgbColor): number {
  const dr = r - target.r;
  const dg = g - target.g;
  const db = b - target.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Deterministically samples colored line pixels in the bottom VP chart region
 * of a terraforming-mars.herokuapp.com end-game screenshot to estimate
 * per-generation VP curves with zero AI calls.
 */
export function extractVpCurveFromCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  generations: number,
  rowColors: RgbColor[],
  finalTotals?: number[]
): number[][] {
  if (
    rowColors.length === 0 ||
    generations < 2 ||
    width < 40 ||
    height < 40
  ) {
    return rowColors.map(() => []);
  }

  const scanYStart = Math.floor(height * 0.52);
  const scanYEnd = Math.floor(height * 0.96);
  const scanXStart = Math.floor(width * 0.05);
  const scanXEnd = Math.floor(width * 0.96);
  const scanW = scanXEnd - scanXStart;
  const scanH = scanYEnd - scanYStart;

  if (scanW <= 10 || scanH <= 10) {
    return rowColors.map(() => []);
  }

  const imgData = ctx.getImageData(scanXStart, scanYStart, scanW, scanH).data;

  const MAX_COLOR_DIST = 72;
  const MIN_SATURATION = 25;

  // First pass: detect the tight bounding box of colored line pixels in the chart region
  let plotMinX = scanW;
  let plotMaxX = 0;
  let plotMinY = scanH;
  let plotMaxY = 0;
  let matchedPixels = 0;

  const matchPixelToPlayer = (r: number, g: number, b: number): number => {
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (sat < MIN_SATURATION) return -1;

    let bestIdx = -1;
    let bestDist = MAX_COLOR_DIST;
    for (let p = 0; p < rowColors.length; p++) {
      const dist = colorDistance(r, g, b, rowColors[p]);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = p;
      }
    }
    return bestIdx;
  };

  for (let y = 0; y < scanH; y++) {
    for (let x = 0; x < scanW; x++) {
      const idx = (y * scanW + x) * 4;
      const alpha = imgData[idx + 3];
      if (alpha < 128) continue;

      const playerIdx = matchPixelToPlayer(imgData[idx], imgData[idx + 1], imgData[idx + 2]);
      if (playerIdx !== -1) {
        matchedPixels++;
        if (x < plotMinX) plotMinX = x;
        if (x > plotMaxX) plotMaxX = x;
        if (y < plotMinY) plotMinY = y;
        if (y > plotMaxY) plotMaxY = y;
      }
    }
  }

  if (matchedPixels < generations || plotMaxX - plotMinX < 10 || plotMaxY - plotMinY < 10) {
    return rowColors.map(() => []);
  }

  // Second pass: sample a narrow vertical strip at each generation's X position
  const halfStrip = Math.max(1, Math.min(3, Math.floor((plotMaxX - plotMinX) / (generations * 6))));
  const samplesByPlayer: (number | null)[][] = rowColors.map(() =>
    new Array<number | null>(generations).fill(null)
  );

  for (let g = 0; g < generations; g++) {
    const centerX = Math.round(
      plotMinX + (g / (generations - 1)) * (plotMaxX - plotMinX)
    );
    const xFrom = Math.max(plotMinX, centerX - halfStrip);
    const xTo = Math.min(plotMaxX, centerX + halfStrip);

    const ysByPlayer: number[][] = rowColors.map(() => []);

    for (let y = plotMinY; y <= plotMaxY; y++) {
      for (let x = xFrom; x <= xTo; x++) {
        const idx = (y * scanW + x) * 4;
        if (imgData[idx + 3] < 128) continue;
        const playerIdx = matchPixelToPlayer(imgData[idx], imgData[idx + 1], imgData[idx + 2]);
        if (playerIdx !== -1) {
          ysByPlayer[playerIdx].push(y);
        }
      }
    }

    for (let p = 0; p < rowColors.length; p++) {
      samplesByPlayer[p][g] = median(ysByPlayer[p]);
    }
  }

  const maxVp =
    finalTotals && finalTotals.length > 0
      ? Math.max(...finalTotals.filter((n) => Number.isFinite(n) && n > 0), 20)
      : 100;

  return samplesByPlayer.map((ySamples, p) =>
    mapPixelsToVpValues(ySamples, {
      yTop: plotMinY,
      yBottom: plotMaxY,
      minVp: 0,
      maxVp,
      finalTotal: finalTotals?.[p],
    })
  );
}
