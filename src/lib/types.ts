export interface ExtractedPlayer {
  name: string;
  corporation: string;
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
  vp_by_generation: number[];
}

export interface ExtractedGame {
  winner: string;
  generations: number;
  has_penalty_column?: boolean;
  map_name?: string | null;
  expansions?: string[];
  players: ExtractedPlayer[];
}

export interface CardPlayEvent {
  generation: number;
  player: string;
  card: string;
  mcSpent: number;
  steelSpent: number;
  titaniumSpent: number;
}

export interface AttackEvent {
  generation: number;
  attacker: string;
  victim: string;
  resource: string;
  amount: number;
  kind: "destroyed" | "stole" | "removed_resource";
}

export interface PlayerLogSummary {
  name: string;
  corporation: string | null;
  preludes: string[];
  cardsKeptGen1: number;
  cardsBought: number;
  cardsDrawn: number;
  cardsPlayedCount: number;
  milestonesClaimed: string[];
  awardsFunded: string[];
  coloniesBuilt: string[];
  tradesCount: number;
  tradesByColony: Record<string, number>;
  standardProjects: Record<string, number>;
  tilesPlaced: {
    ocean: number;
    city: number;
    greenery: number;
    special: number;
  };
  mcSpentOnCards: number;
  steelSpentOnCards: number;
  titaniumSpentOnCards: number;
  attacksDealt: number;
  attacksReceived: number;
}

export interface ParsedGameLog {
  herokuGameId: string | null;
  generations: number;
  players: string[];
  firstPlayerByGen: Record<number, string>;
  milestones: { generation: number; player: string; name: string }[];
  awards: { generation: number; player: string; name: string }[];
  cardPlays: CardPlayEvent[];
  attacks: AttackEvent[];
  cardsPlayedByGen: Record<number, Record<string, number>>;
  playerSummaries: Record<string, PlayerLogSummary>;
  totalLines: number;
  detectedMap?: string | null;
  detectedExpansions?: string[];
}

export interface GamePlayerRow {
  id?: string;
  game_id?: string;
  player_name: string;
  corporation: string;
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
  placement: number;
  vp_by_generation: number[];
}

export interface GameRecord {
  id: string;
  played_at: string;
  generations: number;
  winner_name: string;
  heroku_game_id: string | null;
  image_hash: string | null;
  fingerprint: string | null;
  screenshot_url: string;
  log_url: string | null;
  log_summary: ParsedGameLog | null;
  notes: string | null;
  map_name?: string | null;
  expansions?: string[];
  moment_of_game?: string | null;
  uploader_id: string;
  uploader_name?: string;
  created_at: string;
  players: GamePlayerRow[];
}

export interface PlayerAliasRow {
  alias: string;
  canonical_name: string;
}

export interface UserProfile {
  id: string;
  display_name: string;
  linked_player_name: string | null;
  favorite_color: string | null;
  favorite_card: string | null;
  favorite_corporation: string | null;
  discord_webhook_url?: string | null;
}
