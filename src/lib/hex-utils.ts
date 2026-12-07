export type VpSourceKey = "tr" | "milestones" | "awards" | "greenery" | "city" | "cards";

export interface VpBreakdown {
  tr?: number | null;
  milestones?: number | null;
  awards?: number | null;
  greenery?: number | null;
  city?: number | null;
  cards?: number | null;
}

export interface VpSourceMeta {
  key: VpSourceKey;
  label: string;
  singular: string;
  plural: string;
  color: string;
}

export const VP_SOURCES: readonly VpSourceMeta[] = [
  { key: "tr", label: "TR", singular: "TR", plural: "TR", color: "#E0693A" },
  { key: "milestones", label: "Milestones", singular: "milestone", plural: "milestones", color: "#E8A03A" },
  { key: "awards", label: "Awards", singular: "award", plural: "awards", color: "#F0D060" },
  { key: "greenery", label: "Greenery", singular: "greenery", plural: "greenery", color: "#5DB97E" },
  { key: "city", label: "City", singular: "city", plural: "city", color: "#8C97A8" },
  { key: "cards", label: "Cards", singular: "card", plural: "cards", color: "#4A86E8" },
] as const;

export const VP_COLOR_MAP: Record<VpSourceKey | "neutral", string> = {
  tr: "#E0693A",
  milestones: "#E8A03A",
  awards: "#F0D060",
  greenery: "#5DB97E",
  city: "#8C97A8",
  cards: "#4A86E8",
  neutral: "#E8D5BC",
};

export interface VpHexCounts {
  tr: number;
  milestones: number;
  awards: number;
  greenery: number;
  city: number;
  cards: number;
  totalHexes: number;
  totalVp: number;
}

/**
 * Converts a player's VP breakdown into hex counts (1 hex = 5 VP) using
 * largest-remainder rounding so the total equals round(totalVp / 5) with zero drift.
 */
export function computeVpHexCounts(vp: VpBreakdown, vpPerHex = 5): VpHexCounts {
  const values = VP_SOURCES.map((s) => Math.max(0, Number(vp[s.key] ?? 0) || 0));
  const totalVp = values.reduce((acc, v) => acc + v, 0);
  const targetTotal = Math.round(totalVp / vpPerHex);

  const exact = values.map((v) => v / vpPerHex);
  const floors = exact.map((e) => Math.floor(e));
  let remainderHexes = targetTotal - floors.reduce((acc, f) => acc + f, 0);

  const remainders = exact
    .map((e, idx) => ({ idx, rem: e - floors[idx], val: values[idx] }))
    .sort((a, b) => b.rem - a.rem || b.val - a.val || a.idx - b.idx);

  const counts = [...floors];
  for (let i = 0; i < remainders.length && remainderHexes > 0; i++) {
    counts[remainders[i].idx] += 1;
    remainderHexes -= 1;
  }

  return {
    tr: counts[0],
    milestones: counts[1],
    awards: counts[2],
    greenery: counts[3],
    city: counts[4],
    cards: counts[5],
    totalHexes: targetTotal,
    totalVp,
  };
}

export interface PositionedHex {
  x: number;
  y: number;
  source: VpSourceKey;
  color: string;
}

export interface HexClusterLayout {
  hexes: PositionedHex[];
  viewBoxWidth: number;
  viewBoxHeight: number;
  rows: number;
}

const HEX_STEP_X = 38.1;
const HEX_STEP_Y = 33;
const HEX_START_X = 24;
const HEX_HALF_STEP_X = HEX_STEP_X / 2; // 19.05

/**
 * Positions hexes from bottom row up. Row capacity alternates 5, 4, 5, 4...
 * Odd rows (1, 3, 5...) are offset horizontally by half a step.
 * Fill order from bottom up: TR, Milestones, Awards, Greenery, City, Cards.
 */
export function layoutHexCluster(counts: VpHexCounts): HexClusterLayout {
  const flat: { source: VpSourceKey; color: string }[] = [];
  for (const s of VP_SOURCES) {
    const n = counts[s.key];
    for (let i = 0; i < n; i++) {
      flat.push({ source: s.key, color: s.color });
    }
  }

  if (flat.length === 0) {
    return { hexes: [], viewBoxWidth: 200, viewBoxHeight: 60, rows: 0 };
  }

  // Group into bottom-up rows with alternating capacity 5, 4, 5, 4...
  const rowsData: { source: VpSourceKey; color: string }[][] = [];
  let cursor = 0;
  let rowIndex = 0;
  while (cursor < flat.length) {
    const capacity = rowIndex % 2 === 0 ? 5 : 4;
    rowsData.push(flat.slice(cursor, cursor + capacity));
    cursor += capacity;
    rowIndex += 1;
  }

  const totalRows = rowsData.length;
  const viewBoxWidth = 200;
  const viewBoxHeight = Math.max(60, totalRows * HEX_STEP_Y + 25);
  const bottomY = viewBoxHeight - 30;

  const hexes: PositionedHex[] = [];
  for (let r = 0; r < totalRows; r++) {
    const rowItems = rowsData[r];
    const y = Number((bottomY - r * HEX_STEP_Y).toFixed(2));
    const xOffset = r % 2 === 1 ? HEX_HALF_STEP_X : 0;

    for (let col = 0; col < rowItems.length; col++) {
      const x = Number((HEX_START_X + xOffset + col * HEX_STEP_X).toFixed(2));
      hexes.push({
        x,
        y,
        source: rowItems[col].source,
        color: rowItems[col].color,
      });
    }
  }

  return { hexes, viewBoxWidth, viewBoxHeight, rows: totalRows };
}

export function buildClusterAriaLabel(
  playerName: string,
  displayVp: number | string,
  counts: VpHexCounts
): string {
  const parts = VP_SOURCES.filter((s) => counts[s.key] > 0).map((s) => {
    const n = counts[s.key];
    const unit = n === 1 ? s.singular : s.plural;
    return `${n} ${unit}`;
  });
  const detail = parts.length > 0 ? parts.join(", ") : "0 hexes";
  return `${playerName}: ${displayVp} VP. ${detail}`;
}
