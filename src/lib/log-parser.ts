import { detectMetadataFromLog } from "./game-metadata";
import type { AttackEvent, CardPlayEvent, ParsedGameLog, PlayerLogSummary } from "./types";

function ensurePlayer(
  map: Record<string, PlayerLogSummary>,
  name: string
): PlayerLogSummary {
  if (!map[name]) {
    map[name] = {
      name,
      corporation: null,
      preludes: [],
      cardsKeptGen1: 0,
      cardsBought: 0,
      cardsDrawn: 0,
      cardsPlayedCount: 0,
      milestonesClaimed: [],
      awardsFunded: [],
      coloniesBuilt: [],
      tradesCount: 0,
      tradesByColony: {},
      standardProjects: {},
      tilesPlaced: { ocean: 0, city: 0, greenery: 0, special: 0 },
      mcSpentOnCards: 0,
      steelSpentOnCards: 0,
      titaniumSpentOnCards: 0,
      attacksDealt: 0,
      attacksReceived: 0,
    };
  }
  return map[name];
}

function parseCostBracket(bracket: string): { mc: number; steel: number; titanium: number } {
  let mc = 0;
  let steel = 0;
  let titanium = 0;

  const mcMatch = bracket.match(/-(\d+):r:mc:/);
  if (mcMatch) mc = Number.parseInt(mcMatch[1], 10);

  const steelMatch = bracket.match(/-(\d+):r:steel:/);
  if (steelMatch) steel = Number.parseInt(steelMatch[1], 10);

  const tiMatch = bracket.match(/-(\d+):r:titanium:/);
  if (tiMatch) titanium = Number.parseInt(tiMatch[1], 10);

  return { mc, steel, titanium };
}

/**
 * Deterministically parses a full game log (.txt) exported from terraforming-mars.herokuapp.com.
 */
export function parseGameLog(rawText: string): ParsedGameLog {
  const lines = rawText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  let herokuGameId: string | null = null;
  let currentGen = 1;
  let maxGen = 1;
  const playerOrder: string[] = [];
  const playerSet = new Set<string>();
  const firstPlayerByGen: Record<number, string> = {};
  const milestones: { generation: number; player: string; name: string }[] = [];
  const awards: { generation: number; player: string; name: string }[] = [];
  const cardPlays: CardPlayEvent[] = [];
  const attacks: AttackEvent[] = [];
  const cardsPlayedByGen: Record<number, Record<string, number>> = {};
  const playerSummaries: Record<string, PlayerLogSummary> = {};

  // Track whether each player has already kept Gen 1 cards (everything played before keeping is Corp,
  // and immediately after keeping without a cost bracket in Gen 1 are Preludes)
  const keptGen1Done = new Set<string>();

  const registerPlayer = (name: string) => {
    if (!playerSet.has(name)) {
      playerSet.add(name);
      playerOrder.push(name);
    }
    return ensurePlayer(playerSummaries, name);
  };

  // First pass: discover players from "Good luck <Player>!" and "First player this generation is <Player>"
  for (const line of lines) {
    const gl = line.match(/^Good luck (.+)!$/);
    if (gl) registerPlayer(gl[1].trim());
    const fp = line.match(/^First player this generation is (.+)$/);
    if (fp) registerPlayer(fp[1].trim());
  }

  // Sort known players longest-first so multi-word names match cleanly
  const matchPlayerPrefix = (line: string): { player: string; rest: string } | null => {
    const sortedNames = [...playerOrder].sort((a, b) => b.length - a.length);
    for (const name of sortedNames) {
      if (line.startsWith(name + " ")) {
        return { player: name, rest: line.slice(name.length + 1) };
      }
    }
    // Fallback for logs missing "Good luck" header
    const fallback = line.match(
      /^(.+?) (played|kept|bought|drew|claimed|funded|built|spent|used|placed|lost|stole|removed|passed|ended)\b(.*)$/
    );
    if (fallback && !fallback[1].startsWith("You") && !fallback[1].startsWith("Cards ")) {
      const p = fallback[1].trim();
      registerPlayer(p);
      return { player: p, rest: `${fallback[2]}${fallback[3]}` };
    }
    return null;
  };

  for (const line of lines) {
    const idMatch = line.match(/^This game id was ([a-zA-Z0-9_-]+)$/);
    if (idMatch) {
      herokuGameId = idMatch[1];
      continue;
    }

    const genMatch = line.match(/^Generation (\d+)$/);
    if (genMatch) {
      currentGen = Number.parseInt(genMatch[1], 10);
      if (currentGen > maxGen) maxGen = currentGen;
      continue;
    }

    const fpMatch = line.match(/^First player this generation is (.+)$/);
    if (fpMatch) {
      const name = fpMatch[1].trim();
      registerPlayer(name);
      firstPlayerByGen[currentGen] = name;
      continue;
    }

    if (
      line.startsWith("Good luck ") ||
      line.startsWith("You drew ") ||
      line.startsWith("You bought ") ||
      line.startsWith("Cards played by ") ||
      line === "Final greenery placement"
    ) {
      continue;
    }

    const prefixed = matchPlayerPrefix(line);
    if (!prefixed) continue;

    const { player, rest } = prefixed;
    const summary = registerPlayer(player);

    // 1. Kept Gen 1 project cards
    const keptMatch = rest.match(/^kept (\d+) project cards?$/);
    if (keptMatch) {
      summary.cardsKeptGen1 = Number.parseInt(keptMatch[1], 10);
      keptGen1Done.add(player);
      continue;
    }

    // 2. Bought cards
    const boughtMatch = rest.match(/^bought (\d+) card\(s\)$/);
    if (boughtMatch) {
      summary.cardsBought += Number.parseInt(boughtMatch[1], 10);
      continue;
    }

    // 3. Drew cards
    const drewMatch = rest.match(/^drew (\d+) card\(s\)$/);
    if (drewMatch) {
      summary.cardsDrawn += Number.parseInt(drewMatch[1], 10);
      continue;
    }

    // 4. Played card (Corporation, Prelude, or Project Card)
    const playedMatch = rest.match(/^played (.+?)(?:\s+\[(.*)\])?$/);
    if (playedMatch) {
      const cardName = playedMatch[1].trim();
      const costRaw = playedMatch[2];

      if (currentGen === 1 && !summary.corporation && !keptGen1Done.has(player) && !costRaw) {
        summary.corporation = cardName;
        continue;
      }

      if (currentGen === 1 && keptGen1Done.has(player) && !costRaw && summary.preludes.length < 2 && summary.cardsPlayedCount === 0) {
        summary.preludes.push(cardName);
        continue;
      }

      const costs = costRaw ? parseCostBracket(costRaw) : { mc: 0, steel: 0, titanium: 0 };
      summary.cardsPlayedCount += 1;
      summary.mcSpentOnCards += costs.mc;
      summary.steelSpentOnCards += costs.steel;
      summary.titaniumSpentOnCards += costs.titanium;

      cardPlays.push({
        generation: currentGen,
        player,
        card: cardName,
        mcSpent: costs.mc,
        steelSpent: costs.steel,
        titaniumSpent: costs.titanium,
      });

      if (!cardsPlayedByGen[currentGen]) cardsPlayedByGen[currentGen] = {};
      cardsPlayedByGen[currentGen][player] = (cardsPlayedByGen[currentGen][player] ?? 0) + 1;
      continue;
    }

    // 5. Claimed milestone
    const milestoneMatch = rest.match(/^claimed (.+) milestone$/);
    if (milestoneMatch) {
      const name = milestoneMatch[1].trim();
      summary.milestonesClaimed.push(name);
      milestones.push({ generation: currentGen, player, name });
      continue;
    }

    // 6. Funded award
    const awardMatch = rest.match(/^funded (.+) award$/);
    if (awardMatch) {
      const name = awardMatch[1].trim();
      summary.awardsFunded.push(name);
      awards.push({ generation: currentGen, player, name });
      continue;
    }

    // 7. Built colony
    const colonyMatch = rest.match(/^built a colony on (.+)$/);
    if (colonyMatch) {
      summary.coloniesBuilt.push(colonyMatch[1].trim());
      continue;
    }

    // 8. Traded with colony
    const tradeMatch = rest.match(/^spent .+ to trade with (.+)$/);
    if (tradeMatch) {
      const colony = tradeMatch[1].trim();
      summary.tradesCount += 1;
      summary.tradesByColony[colony] = (summary.tradesByColony[colony] ?? 0) + 1;
      continue;
    }

    // 9. Standard project
    const spMatch = rest.match(/^used (.+) standard project$/);
    if (spMatch) {
      const sp = spMatch[1].trim();
      summary.standardProjects[sp] = (summary.standardProjects[sp] ?? 0) + 1;
      continue;
    }

    // 10. Placed tile
    const tileMatch = rest.match(/^placed (.+) tile at /);
    if (tileMatch) {
      const tileType = tileMatch[1].trim().toLowerCase();
      if (tileType === "ocean") summary.tilesPlaced.ocean += 1;
      else if (tileType === "city") summary.tilesPlaced.city += 1;
      else if (tileType === "greenery") summary.tilesPlaced.greenery += 1;
      else summary.tilesPlaced.special += 1;
      continue;
    }

    // 11. Take-that attack: "<Victim> lost N:r:<res>: because of <Attacker>"
    const lostMatch = rest.match(/^lost (\d+):([a-z]+):([a-z]+): because of (.+)$/);
    if (lostMatch) {
      const amount = Number.parseInt(lostMatch[1], 10);
      const resource = lostMatch[3];
      const attacker = lostMatch[4].trim();
      if (attacker !== player) {
        const attackerSummary = registerPlayer(attacker);
        attackerSummary.attacksDealt += 1;
        summary.attacksReceived += 1;
        attacks.push({
          generation: currentGen,
          attacker,
          victim: player,
          resource,
          amount,
          kind: "destroyed",
        });
      }
      continue;
    }

    // 12. Steal: "<Attacker> stole N :r:mc: from <Victim>"
    const stoleMatch = rest.match(/^stole (\d+)\s*:([a-z]+):([a-z]+): from (.+)$/);
    if (stoleMatch) {
      const amount = Number.parseInt(stoleMatch[1], 10);
      const resource = stoleMatch[3];
      const victim = stoleMatch[4].trim();
      if (victim !== player) {
        const victimSummary = registerPlayer(victim);
        summary.attacksDealt += 1;
        victimSummary.attacksReceived += 1;
        attacks.push({
          generation: currentGen,
          attacker: player,
          victim,
          resource,
          amount,
          kind: "stole",
        });
      }
      continue;
    }

    // 13. Removed card resource from opponent (e.g. Ants): "<Attacker> removed 1:cr:microbe: from <Victim>'s <Card>"
    const remMatch = rest.match(/^removed (\d+):cr:([a-z]+): from (.+?)'s (.+)$/);
    if (remMatch) {
      const amount = Number.parseInt(remMatch[1], 10);
      const resource = remMatch[2];
      const victim = remMatch[3].trim();
      if (victim !== player) {
        const victimSummary = registerPlayer(victim);
        summary.attacksDealt += 1;
        victimSummary.attacksReceived += 1;
        attacks.push({
          generation: currentGen,
          attacker: player,
          victim,
          resource,
          amount,
          kind: "removed_resource",
        });
      }
    }
  }

  const parsed: ParsedGameLog = {
    herokuGameId,
    generations: maxGen,
    players: playerOrder,
    firstPlayerByGen,
    milestones,
    awards,
    cardPlays,
    attacks,
    cardsPlayedByGen,
    playerSummaries,
    totalLines: lines.length,
  };

  const detected = detectMetadataFromLog(parsed, rawText);
  parsed.detectedMap = detected.mapName;
  parsed.detectedExpansions = detected.expansions;

  return parsed;
}
