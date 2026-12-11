import { normalizeGamesWithAliases } from "./analytics";
import { DEMO_ALIASES, getDemoGames } from "./demo-data";
import { isSupabaseConfigured } from "./supabase/config";
import { createServerSupabaseClient } from "./supabase/server";
import type { GamePlayerRow, GameRecord, ParsedGameLog, PlayerAliasRow, UserProfile } from "./types";

export interface AuthSessionInfo {
  user: {
    id: string;
    email: string;
    displayName: string;
    emailVerified: boolean;
  } | null;
  demoMode: boolean;
}

export async function getAuthSession(): Promise<AuthSessionInfo> {
  if (!isSupabaseConfigured()) {
    return { user: null, demoMode: true };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { user: null, demoMode: true };

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { user: null, demoMode: false };

  return {
    demoMode: false,
    user: {
      id: user.id,
      email: user.email ?? "",
      displayName:
        (user.user_metadata?.display_name as string | undefined) ||
        (user.email ? user.email.split("@")[0] : "Commander"),
      emailVerified: Boolean(user.email_confirmed_at),
    },
  };
}

export async function fetchAliases(): Promise<PlayerAliasRow[]> {
  if (!isSupabaseConfigured()) return DEMO_ALIASES;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return DEMO_ALIASES;

  const { data, error } = await supabase
    .from("player_aliases")
    .select("alias, players(display_name)");

  if (error || !data) return [];

  return data
    .map((row) => {
      const playerObj = row.players as unknown as { display_name: string } | null;
      return {
        alias: row.alias as string,
        canonical_name: playerObj?.display_name ?? (row.alias as string),
      };
    })
    .filter((a) => a.alias.toLowerCase() !== a.canonical_name.toLowerCase());
}

export async function fetchAllGames(): Promise<{
  games: GameRecord[];
  aliases: PlayerAliasRow[];
  demoMode: boolean;
}> {
  if (!isSupabaseConfigured()) {
    const games = normalizeGamesWithAliases(getDemoGames(), DEMO_ALIASES);
    return { games, aliases: DEMO_ALIASES, demoMode: true };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    const games = normalizeGamesWithAliases(getDemoGames(), DEMO_ALIASES);
    return { games, aliases: DEMO_ALIASES, demoMode: true };
  }

  const [gamesRes, aliases] = await Promise.all([
    supabase
      .from("games")
      .select("*, game_players(*)")
      .order("played_at", { ascending: false }),
    fetchAliases(),
  ]);

  if (gamesRes.error || !gamesRes.data) {
    return { games: [], aliases, demoMode: false };
  }

  const rawGames: GameRecord[] = gamesRes.data.map((g) => {
    const players = ((g.game_players as GamePlayerRow[] | null) ?? []).sort(
      (a, b) => a.placement - b.placement
    );
    const logSummary = (g.log_summary as ParsedGameLog | null) ?? null;
    const rawExpansions = Array.isArray(g.expansions)
      ? (g.expansions as string[])
      : (logSummary?.detectedExpansions ?? []);
    return {
      id: g.id as string,
      played_at: g.played_at as string,
      generations: g.generations as number,
      winner_name: g.winner_name as string,
      heroku_game_id: (g.heroku_game_id as string | null) ?? null,
      image_hash: (g.image_hash as string | null) ?? null,
      fingerprint: (g.fingerprint as string | null) ?? null,
      screenshot_url: g.screenshot_url as string,
      log_url: (g.log_url as string | null) ?? null,
      log_summary: logSummary,
      notes: (g.notes as string | null) ?? null,
      map_name: (g.map_name as string | null) ?? logSummary?.detectedMap ?? null,
      expansions: rawExpansions,
      moment_of_game: (g.moment_of_game as string | null) ?? null,
      uploader_id: g.uploader_id as string,
      created_at: g.created_at as string,
      players,
    };
  });

  return {
    games: normalizeGamesWithAliases(rawGames, aliases),
    aliases,
    demoMode: false,
  };
}

export async function fetchGameById(id: string): Promise<{
  game: GameRecord | null;
  demoMode: boolean;
}> {
  const { games, demoMode } = await fetchAllGames();
  const game = games.find((g) => g.id === id) ?? null;
  return { game, demoMode };
}

export async function fetchAllProfiles(): Promise<UserProfile[]> {
  if (!isSupabaseConfigured()) {
    return [
      {
        id: "demo-user",
        display_name: "Raj",
        linked_player_name: "Raj",
        favorite_color: "Purple",
        favorite_card: "Earth Catapult",
        favorite_corporation: "Morning Star Inc.",
      },
    ];
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, linked_player_name, favorite_color, favorite_card, favorite_corporation");

  if (error || !data) {
    // Graceful fallback if migration_account_profiles.sql hasn't been run yet
    const fallback = await supabase.from("profiles").select("id, display_name");
    if (fallback.error || !fallback.data) return [];
    return fallback.data.map((r) => ({
      id: r.id as string,
      display_name: r.display_name as string,
      linked_player_name: null,
      favorite_color: null,
      favorite_card: null,
      favorite_corporation: null,
    }));
  }

  return data.map((r) => ({
    id: r.id as string,
    display_name: r.display_name as string,
    linked_player_name: (r.linked_player_name as string | null) ?? null,
    favorite_color: (r.favorite_color as string | null) ?? null,
    favorite_card: (r.favorite_card as string | null) ?? null,
    favorite_corporation: (r.favorite_corporation as string | null) ?? null,
  }));
}

export async function fetchCurrentUserProfile(): Promise<UserProfile | null> {
  const session = await getAuthSession();
  if (session.demoMode) {
    return {
      id: "demo-user",
      display_name: "Raj",
      linked_player_name: "Raj",
      favorite_color: "Purple",
      favorite_card: "Earth Catapult",
      favorite_corporation: "Morning Star Inc.",
    };
  }
  if (!session.user) return null;

  const profiles = await fetchAllProfiles();
  const found = profiles.find((p) => p.id === session.user!.id);

  let discordWebhookUrl: string | null = null;
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data: privateRow } = await supabase
      .from("profiles")
      .select("discord_webhook_url")
      .eq("id", session.user.id)
      .maybeSingle();
    discordWebhookUrl = (privateRow?.discord_webhook_url as string | null) ?? null;
  }

  if (found) {
    return {
      ...found,
      discord_webhook_url: discordWebhookUrl,
    };
  }

  return {
    id: session.user.id,
    display_name: session.user.displayName,
    linked_player_name: session.user.displayName,
    favorite_color: null,
    favorite_card: null,
    favorite_corporation: null,
    discord_webhook_url: discordWebhookUrl,
  };
}
