import { NextResponse } from "next/server";
import { detectMetadataFromHerokuOptions, type HerokuGameOptions } from "@/lib/game-metadata";
import type { ExtractedGame, ExtractedPlayer } from "@/lib/types";

export const runtime = "nodejs";

const HEROKU_HOST = "terraforming-mars.herokuapp.com";
const HEROKU_GAME_ID_REGEX = /^[a-zA-Z0-9_-]{8,24}$/;
const FETCH_TIMEOUT_MS = 8_000;

interface HerokuVpb {
  terraformRating?: number;
  milestones?: number;
  awards?: number;
  greenery?: number;
  city?: number;
  victoryPoints?: number;
  cards?: number;
  escapeVelocity?: number;
  total?: number;
}

interface HerokuPlayerPayload {
  id?: string;
  name?: string;
  color?: string;
  corporation?: string;
  tableau?: Array<{ name?: string }>;
  victoryPointsBreakdown?: HerokuVpb;
  victoryPointsByGeneration?: number[];
  terraformRating?: number;
  megaCredits?: number;
  timer?: { sumElapsed?: number };
  actionsTakenThisGame?: number;
}

interface HerokuGameResponse {
  id?: string;
  phase?: string;
  generation?: number;
  gameOptions?: HerokuGameOptions;
  game?: {
    id?: string;
    generation?: number;
    phase?: string;
    gameOptions?: HerokuGameOptions;
  };
  players?: HerokuPlayerPayload[];
}

function extractValidatedHerokuId(rawInput: string): { id: string | null; error?: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      id: null,
      error: "Provide a Terraforming Mars /the-end URL (e.g. https://terraforming-mars.herokuapp.com/the-end?id=p...) or ID.",
    };
  }

  let candidate = trimmed;

  if (/^https?:\/\//i.test(trimmed)) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { id: null, error: "Invalid URL format." };
    }

    if (parsed.hostname.toLowerCase() !== HEROKU_HOST) {
      return {
        id: null,
        error: `Only ${HEROKU_HOST} URLs or raw IDs are allowed.`,
      };
    }

    if (parsed.pathname.replace(/\/+$/, "") !== "/the-end") {
      return {
        id: null,
        error: `Use the end-of-game URL format: https://${HEROKU_HOST}/the-end?id=<id>`,
      };
    }

    const queryId = parsed.searchParams.get("id")?.trim() ?? "";
    if (!queryId) {
      return {
        id: null,
        error: "URL is missing the ?id=<id> query parameter.",
      };
    }
    candidate = queryId;
  }

  if (!HEROKU_GAME_ID_REGEX.test(candidate)) {
    return {
      id: null,
      error:
        "Invalid Heroku ID format. Expected 8–24 alphanumeric, hyphen, or underscore characters.",
    };
  }

  return { id: candidate };
}

function resolveHerokuApiUrl(id: string): string {
  const encoded = encodeURIComponent(id);
  if (id.startsWith("p")) {
    return `https://${HEROKU_HOST}/api/player?id=${encoded}`;
  }
  if (id.startsWith("s")) {
    return `https://${HEROKU_HOST}/api/spectator?id=${encoded}`;
  }
  return `https://${HEROKU_HOST}/api/game?id=${encoded}`;
}

function toInt(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

function mapHerokuPayloadToExtractedGame(payload: HerokuGameResponse): {
  game: ExtractedGame;
  partial: boolean;
  warnings: string[];
} {
  const rawPlayers = Array.isArray(payload.players) ? payload.players : [];
  const warnings: string[] = [];
  let hasAnyVpb = false;
  let hasPenalty = false;

  const players: ExtractedPlayer[] = rawPlayers.map((p, idx) => {
    const vpb = p.victoryPointsBreakdown;
    if (vpb) hasAnyVpb = true;
    if (vpb && typeof vpb.escapeVelocity === "number" && vpb.escapeVelocity !== 0) {
      hasPenalty = true;
    }

    const tr = toInt(vpb?.terraformRating ?? p.terraformRating, 20);
    const milestones = toInt(vpb?.milestones, 0);
    const awards = toInt(vpb?.awards, 0);
    const greenery = toInt(vpb?.greenery, 0);
    const city = toInt(vpb?.city, 0);
    const cards = toInt(vpb?.victoryPoints ?? vpb?.cards, 0);
    const escape_penalty = toInt(vpb?.escapeVelocity, 0);
    const computedTotal = tr + milestones + awards + greenery + city + cards + escape_penalty;
    const total = vpb?.total !== undefined ? toInt(vpb.total, computedTotal) : computedTotal;

    const corpName =
      (typeof p.corporation === "string" && p.corporation.trim()) ||
      (Array.isArray(p.tableau) && typeof p.tableau[0]?.name === "string"
        ? p.tableau[0].name.trim()
        : "");

    const timeSeconds =
      typeof p.timer?.sumElapsed === "number" && Number.isFinite(p.timer.sumElapsed)
        ? Math.max(0, Math.round(p.timer.sumElapsed / 1000))
        : null;

    return {
      name: (typeof p.name === "string" && p.name.trim()) || `Player ${idx + 1}`,
      corporation: corpName,
      tr,
      milestones,
      awards,
      greenery,
      city,
      cards,
      escape_penalty,
      total,
      megacredits:
        typeof p.megaCredits === "number" && Number.isFinite(p.megaCredits)
          ? Math.round(p.megaCredits)
          : null,
      time_seconds: hasPenalty ? timeSeconds : null,
      actions:
        typeof p.actionsTakenThisGame === "number" && Number.isFinite(p.actionsTakenThisGame)
          ? Math.round(p.actionsTakenThisGame)
          : null,
      vp_by_generation: Array.isArray(p.victoryPointsByGeneration)
        ? p.victoryPointsByGeneration
            .map((v) => Number(v))
            .filter((v) => Number.isFinite(v))
            .map((v) => Math.round(v))
        : [],
    };
  });

  if (!hasAnyVpb) {
    warnings.push(
      "Heroku did not return a VP breakdown for this ID. Use a /the-end?id=p... player link, fill in VP numbers, or upload the end-game screenshot."
    );
  }

  const phase = payload.phase ?? payload.game?.phase ?? null;
  if (phase && phase !== "end") {
    warnings.push(`Game is currently in phase "${phase}" (not finished yet).`);
  }

  const sortedByScore = [...players].sort((a, b) => b.total - a.total);
  const winner = sortedByScore[0]?.name ?? "";
  const generations = toInt(payload.generation ?? payload.game?.generation, 10);
  const meta = detectMetadataFromHerokuOptions(
    payload.game?.gameOptions ?? payload.gameOptions
  );

  return {
    game: {
      winner,
      generations: Math.max(1, generations),
      has_penalty_column: hasPenalty,
      map_name: meta.mapName,
      expansions: meta.expansions,
      players,
    },
    partial: !hasAnyVpb,
    warnings,
  };
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const rawInput =
    typeof body.input === "string"
      ? body.input
      : typeof body.url === "string"
        ? body.url
        : typeof body.gameId === "string"
          ? body.gameId
          : "";

  const validated = extractValidatedHerokuId(rawInput);
  if (!validated.id) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const inputId = validated.id;
  const targetUrl = resolveHerokuApiUrl(inputId);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(targetUrl, {
      method: "GET",
      headers: { Accept: "application/json" },
      redirect: "error",
      signal: controller.signal,
    });

    if (res.status === 404 || res.status === 410) {
      return NextResponse.json(
        {
          error:
            "Game is no longer in Heroku server memory (404/410). Completed games expire on terraforming-mars.herokuapp.com — please upload a screenshot or .txt log instead.",
          gameId: inputId,
        },
        { status: res.status }
      );
    }

    if (!res.ok) {
      return NextResponse.json(
        {
          error: `Heroku server returned HTTP ${res.status} for ID ${inputId}.`,
          gameId: inputId,
        },
        { status: 502 }
      );
    }

    let payload: HerokuGameResponse;
    try {
      payload = (await res.json()) as HerokuGameResponse;
    } catch {
      return NextResponse.json(
        { error: "Heroku server returned non-JSON data.", gameId: inputId },
        { status: 502 }
      );
    }

    if (!Array.isArray(payload.players) || payload.players.length === 0) {
      return NextResponse.json(
        {
          error:
            "Game record on Heroku contained no players or has expired from memory.",
          gameId: inputId,
        },
        { status: 410 }
      );
    }

    const mapped = mapHerokuPayloadToExtractedGame(payload);
    return NextResponse.json({
      game: mapped.game,
      herokuGameId: payload.game?.id ?? payload.id ?? inputId,
      phase: payload.phase ?? payload.game?.phase ?? null,
      partial: mapped.partial,
      warnings: mapped.warnings,
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return NextResponse.json(
        {
          error: `Timed out after ${FETCH_TIMEOUT_MS / 1000}s contacting ${HEROKU_HOST}.`,
          gameId: inputId,
        },
        { status: 504 }
      );
    }
    return NextResponse.json(
      {
        error: `Failed to reach ${HEROKU_HOST}.`,
        gameId: inputId,
      },
      { status: 502 }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
