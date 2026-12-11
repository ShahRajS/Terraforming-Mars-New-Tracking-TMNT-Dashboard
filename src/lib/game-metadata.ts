import type { ParsedGameLog } from "./types";

export const TM_MAPS = [
  "Tharsis",
  "Hellas",
  "Elysium",
  "Amazonis Planitia",
  "Terra Cimmeria",
  "Vastitas Borealis",
  "Utopia Planitia",
] as const;

export type TmMapName = (typeof TM_MAPS)[number];

export const TM_EXPANSIONS = [
  "Prelude",
  "Prelude 2",
  "Venus Next",
  "Colonies",
  "Turmoil",
  "Corporate Era",
  "Draft",
  "WGT",
  "Promo",
  "Pathfinders",
] as const;

export type TmExpansionName = (typeof TM_EXPANSIONS)[number];

const THARSIS_MILESTONES = new Set(["terraformer", "mayor", "gardener", "builder", "planner"]);
const THARSIS_AWARDS = new Set(["landlord", "banker", "scientist", "thermalist", "miner"]);

const HELLAS_MILESTONES = new Set(["diversifier", "tactician", "polar explorer", "energizer", "rim settler"]);
const HELLAS_AWARDS = new Set(["cultivator", "magnate", "space baron", "excentric", "contractor"]);

const ELYSIUM_MILESTONES = new Set(["generalist", "specialist", "ecologist", "tycoon", "legend"]);
const ELYSIUM_AWARDS = new Set(["celebrity", "industrialist", "desert settler", "estate dealer", "benefactor"]);

const AMAZONIS_MILESTONES = new Set(["colonizer", "minimalist", "terranean", "tropicalist"]);
const CIMMERIA_MILESTONES = new Set(["collector", "firestarter", "terra pioneer", "spacefarer", "gambler"]);
const VASTITAS_MILESTONES = new Set(["electrician", "smith", "tradesman", "irrigator", "capitalist"]);

const HEROKU_BOARD_MAP: Record<string, TmMapName> = {
  tharsis: "Tharsis",
  hellas: "Hellas",
  elysium: "Elysium",
  "amazonis planitia": "Amazonis Planitia",
  amazonis: "Amazonis Planitia",
  "terra cimmeria": "Terra Cimmeria",
  cimmeria: "Terra Cimmeria",
  "vastitas borealis": "Vastitas Borealis",
  vastitas: "Vastitas Borealis",
  "utopia planitia": "Utopia Planitia",
  utopia: "Utopia Planitia",
};

export function normalizeMapName(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const key = trimmed.toLowerCase();
  if (HEROKU_BOARD_MAP[key]) return HEROKU_BOARD_MAP[key];
  const exact = TM_MAPS.find((m) => m.toLowerCase() === key);
  return exact ?? trimmed;
}

export function normalizeExpansions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const canonical =
      TM_EXPANSIONS.find((e) => e.toLowerCase() === trimmed.toLowerCase()) ?? trimmed;
    const key = canonical.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(canonical);
    }
  }
  return out;
}

/**
 * Deterministically infers map name and active expansions from a parsed game log + optional raw log text.
 */
export function detectMetadataFromLog(
  log: ParsedGameLog | null,
  rawText?: string | null
): { mapName: string | null; expansions: string[] } {
  const expansions = new Set<string>();
  let mapName: string | null = null;

  if (log) {
    // Detect map from milestones & awards
    const milestoneNames = log.milestones.map((m) => m.name.trim().toLowerCase());
    const awardNames = log.awards.map((a) => a.name.trim().toLowerCase());

    const scores: Record<TmMapName, number> = {
      Tharsis: 0,
      Hellas: 0,
      Elysium: 0,
      "Amazonis Planitia": 0,
      "Terra Cimmeria": 0,
      "Vastitas Borealis": 0,
      "Utopia Planitia": 0,
    };

    for (const m of milestoneNames) {
      if (THARSIS_MILESTONES.has(m)) scores.Tharsis += 2;
      if (HELLAS_MILESTONES.has(m)) scores.Hellas += 2;
      if (ELYSIUM_MILESTONES.has(m)) scores.Elysium += 2;
      if (AMAZONIS_MILESTONES.has(m)) scores["Amazonis Planitia"] += 2;
      if (CIMMERIA_MILESTONES.has(m)) scores["Terra Cimmeria"] += 2;
      if (VASTITAS_MILESTONES.has(m)) scores["Vastitas Borealis"] += 2;
      if (m === "hoverlord") expansions.add("Venus Next");
    }
    for (const a of awardNames) {
      if (THARSIS_AWARDS.has(a)) scores.Tharsis += 1;
      if (HELLAS_AWARDS.has(a)) scores.Hellas += 1;
      if (ELYSIUM_AWARDS.has(a)) scores.Elysium += 1;
      if (a === "venuphile") expansions.add("Venus Next");
    }

    let bestMap: TmMapName | null = null;
    let bestScore = 0;
    for (const [m, sc] of Object.entries(scores) as [TmMapName, number][]) {
      if (sc > bestScore) {
        bestScore = sc;
        bestMap = m;
      }
    }
    if (bestMap && bestScore >= 2) {
      mapName = bestMap;
    }

    // Detect expansions from player summaries
    const summaries = Object.values(log.playerSummaries);
    if (summaries.some((s) => s.preludes.length > 0)) {
      expansions.add("Prelude");
    }
    if (summaries.some((s) => s.coloniesBuilt.length > 0 || s.tradesCount > 0)) {
      expansions.add("Colonies");
    }
  }

  if (rawText) {
    const lower = rawText.toLowerCase();
    if (/\bvenus\b|hoverlord|venuphile|morning star inc|celestic|aphrodite|manutech/i.test(rawText)) {
      if (/\bvenus\b|hoverlord|venuphile|aphrodite|celestic|morning star inc/i.test(rawText)) {
        expansions.add("Venus Next");
      }
    }
    if (/\bcolony\b|\bcolonies\b|traded with|built a colony/i.test(rawText)) {
      expansions.add("Colonies");
    }
    if (/\bdelegate\b|\bturmoil\b|\bchairman\b|ruling party|global event/i.test(rawText)) {
      expansions.add("Turmoil");
    }
    if (/world government|solar phase/i.test(rawText)) {
      expansions.add("WGT");
    }
    if (/drafted|draft phase/i.test(rawText)) {
      expansions.add("Draft");
    }
    if (!mapName) {
      if (lower.includes("hellas")) mapName = "Hellas";
      else if (lower.includes("elysium")) mapName = "Elysium";
      else if (lower.includes("amazonis")) mapName = "Amazonis Planitia";
      else if (lower.includes("cimmeria")) mapName = "Terra Cimmeria";
      else if (lower.includes("vastitas")) mapName = "Vastitas Borealis";
    }
  }

  return {
    mapName,
    expansions: Array.from(expansions),
  };
}

export interface HerokuGameOptions {
  boardName?: string;
  preludeExtension?: boolean;
  prelude2Expansion?: boolean;
  venusNextExtension?: boolean;
  coloniesExtension?: boolean;
  turmoilExtension?: boolean;
  corporateEra?: boolean;
  draftVariant?: boolean;
  solarPhaseOption?: boolean;
  promoCardsOption?: boolean;
  pathfindersExpansion?: boolean;
}

/**
 * Extracts map name and active expansions from Heroku /api/player or /api/game `gameOptions`.
 */
export function detectMetadataFromHerokuOptions(
  opts: HerokuGameOptions | null | undefined
): { mapName: string | null; expansions: string[] } {
  if (!opts) return { mapName: null, expansions: [] };
  const mapName = normalizeMapName(opts.boardName);
  const expansions: string[] = [];
  if (opts.preludeExtension) expansions.push("Prelude");
  if (opts.prelude2Expansion) expansions.push("Prelude 2");
  if (opts.venusNextExtension) expansions.push("Venus Next");
  if (opts.coloniesExtension) expansions.push("Colonies");
  if (opts.turmoilExtension) expansions.push("Turmoil");
  if (opts.corporateEra) expansions.push("Corporate Era");
  if (opts.draftVariant) expansions.push("Draft");
  if (opts.solarPhaseOption) expansions.push("WGT");
  if (opts.promoCardsOption) expansions.push("Promo");
  if (opts.pathfindersExpansion) expansions.push("Pathfinders");
  return { mapName, expansions };
}
