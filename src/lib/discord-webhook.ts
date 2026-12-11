import type { GameRecord } from "./types";

const DISCORD_WEBHOOK_REGEX =
  /^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/webhooks\/\d{15,25}\/[A-Za-z0-9_-]{30,120}\/?$/;

export function validateDiscordWebhookUrl(raw: string | null | undefined): {
  valid: boolean;
  normalized: string | null;
  error?: string;
} {
  if (!raw || !raw.trim()) {
    return { valid: true, normalized: null };
  }
  const trimmed = raw.trim();
  if (!DISCORD_WEBHOOK_REGEX.test(trimmed)) {
    return {
      valid: false,
      normalized: null,
      error:
        "Webhook URL must be a valid Discord webhook (https://discord.com/api/webhooks/<id>/<token>).",
    };
  }
  return { valid: true, normalized: trimmed };
}

export interface DiscordEmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

export interface DiscordWebhookPayload {
  username?: string;
  embeds: Array<{
    title: string;
    url?: string;
    description?: string;
    color: number;
    fields: DiscordEmbedField[];
    footer?: { text: string };
    timestamp?: string;
  }>;
}

export function buildGamePublishedDiscordPayload(params: {
  game: GameRecord;
  gameUrl: string;
  eloDeltas?: Record<string, number>;
  brokenRecords?: string[];
}): DiscordWebhookPayload {
  const { game, gameUrl, eloDeltas = {}, brokenRecords = [] } = params;
  const medals = ["🥇", "🥈", "🥉"];

  const standingsLines = [...game.players]
    .sort((a, b) => a.placement - b.placement)
    .map((p, idx) => {
      const medal = medals[idx] ?? `#${p.placement}`;
      const corp = p.corporation ? ` (${p.corporation})` : "";
      const delta = eloDeltas[p.player_name];
      const deltaStr =
        typeof delta === "number"
          ? ` · Elo ${delta >= 0 ? `+${delta}` : delta}`
          : "";
      return `${medal} **${p.player_name}**${corp} — **${p.total} VP**${deltaStr}`;
    });

  const fields: DiscordEmbedField[] = [
    {
      name: "Standings",
      value: standingsLines.join("\n").slice(0, 1024) || "No players recorded",
      inline: false,
    },
  ];

  if (game.map_name || (game.expansions && game.expansions.length > 0)) {
    const metaParts: string[] = [];
    if (game.map_name) metaParts.push(`Map: **${game.map_name}**`);
    if (game.expansions && game.expansions.length > 0) {
      metaParts.push(`Expansions: ${game.expansions.join(", ")}`);
    }
    fields.push({
      name: "Setup",
      value: metaParts.join(" · ").slice(0, 1024),
      inline: false,
    });
  }

  if (game.moment_of_game) {
    fields.push({
      name: "Moment of the Game",
      value: `“${game.moment_of_game}”`.slice(0, 1024),
      inline: false,
    });
  }

  if (brokenRecords.length > 0) {
    fields.push({
      name: "Hall of Records Broken",
      value: brokenRecords.map((r) => `🏅 ${r}`).join("\n").slice(0, 1024),
      inline: false,
    });
  }

  return {
    username: "Mars Ledger",
    embeds: [
      {
        title: `🏆 ${game.winner_name} won in ${game.generations} ${
          game.generations === 1 ? "generation" : "generations"
        }`,
        url: gameUrl,
        description: `New Terraforming Mars match logged on Mars Ledger.`,
        color: 0xe0693a,
        fields,
        footer: { text: "Mars Ledger · Terraforming Mars Stats" },
        timestamp: game.played_at,
      },
    ],
  };
}

export async function postDiscordWebhook(
  webhookUrl: string,
  payload: DiscordWebhookPayload
): Promise<{ ok: boolean; status: number; error?: string }> {
  const checked = validateDiscordWebhookUrl(webhookUrl);
  if (!checked.valid || !checked.normalized) {
    return { ok: false, status: 400, error: checked.error ?? "Invalid webhook URL." };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);
  try {
    const res = await fetch(checked.normalized, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, status: res.status, error: `Discord returned HTTP ${res.status}.` };
    }
    return { ok: true, status: res.status };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : "Failed to reach Discord webhook.",
    };
  } finally {
    clearTimeout(timer);
  }
}
