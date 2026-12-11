import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  buildGameFingerprint,
  computePlacements,
  validateExtractedGame,
} from "@/lib/extractor";
import { normalizeExpansions, normalizeMapName } from "@/lib/game-metadata";
import { parseGameLog } from "@/lib/log-parser";
import { scanGameLogText } from "@/lib/log-security";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ExtractedGame, ExtractedPlayer, ParsedGameLog } from "@/lib/types";

export const runtime = "nodejs";

interface PatchPlayerInput {
  player_name?: string;
  name?: string;
  corporation?: string;
  tr?: number;
  milestones?: number;
  awards?: number;
  greenery?: number;
  city?: number;
  cards?: number;
  escape_penalty?: number;
  total?: number;
  megacredits?: number | null;
  time_seconds?: number | null;
  actions?: number | null;
  vp_by_generation?: number[];
}

function toInt(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

function toNullableInt(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n) : null;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Demo mode: cannot edit sample games." },
      { status: 400 }
    );
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  if (!user.email_confirmed_at) {
    return NextResponse.json(
      { error: "Verified account required." },
      { status: 403 }
    );
  }

  const { id } = await context.params;

  const { data: existingGame, error: fetchErr } = await supabase
    .from("games")
    .select("id, uploader_id, generations, winner_name, heroku_game_id, notes")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr) {
    return NextResponse.json({ error: fetchErr.message }, { status: 500 });
  }
  if (!existingGame) {
    return NextResponse.json({ error: "Game not found." }, { status: 404 });
  }
  if (existingGame.uploader_id !== user.id) {
    return NextResponse.json(
      { error: "Only the game uploader can edit this game." },
      { status: 403 }
    );
  }

  let notesProvided = false;
  let notesValue: string | null = null;
  let momentProvided = false;
  let momentValue: string | null = null;
  let mapProvided = false;
  let mapValue: string | null = null;
  let expansionsProvided = false;
  let expansionsValue: string[] = [];
  let generationsProvided = false;
  let generationsValue = existingGame.generations as number;
  let winnerProvided = false;
  let winnerValue = existingGame.winner_name as string;
  let playersInput: PatchPlayerInput[] | null = null;
  let rawLogCandidate: string | null = null;

  const contentType = request.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();

      if (formData.has("notes")) {
        notesProvided = true;
        const raw = String(formData.get("notes") ?? "").trim();
        notesValue = raw.length > 0 ? raw : null;
      }
      if (formData.has("moment_of_game")) {
        momentProvided = true;
        const raw = String(formData.get("moment_of_game") ?? "").trim().slice(0, 400);
        momentValue = raw.length > 0 ? raw : null;
      }
      if (formData.has("map_name")) {
        mapProvided = true;
        mapValue = normalizeMapName(String(formData.get("map_name") ?? ""));
      }
      if (formData.has("expansions")) {
        expansionsProvided = true;
        const rawExp = String(formData.get("expansions") ?? "").trim();
        try {
          expansionsValue = rawExp ? normalizeExpansions(JSON.parse(rawExp)) : [];
        } catch {
          expansionsValue = normalizeExpansions(rawExp.split(","));
        }
      }
      if (formData.has("generations")) {
        generationsProvided = true;
        generationsValue = toInt(formData.get("generations"), 0);
      }
      if (formData.has("winner_name")) {
        winnerProvided = true;
        winnerValue = String(formData.get("winner_name") ?? "").trim();
      }
      if (formData.has("players")) {
        const rawPlayers = String(formData.get("players") ?? "");
        if (rawPlayers.trim().length > 0) {
          playersInput = JSON.parse(rawPlayers) as PatchPlayerInput[];
        }
      }

      const logFile = formData.get("log");
      const pastedLog = formData.get("logText");
      if (logFile instanceof File && logFile.size > 0) {
        rawLogCandidate = await logFile.text();
      } else if (typeof pastedLog === "string" && pastedLog.trim().length > 0) {
        rawLogCandidate = pastedLog;
      }
    } else {
      const body = (await request.json()) as Record<string, unknown>;
      if ("notes" in body) {
        notesProvided = true;
        const raw = typeof body.notes === "string" ? body.notes.trim() : "";
        notesValue = raw.length > 0 ? raw : null;
      }
      if ("moment_of_game" in body) {
        momentProvided = true;
        const raw =
          typeof body.moment_of_game === "string" ? body.moment_of_game.trim().slice(0, 400) : "";
        momentValue = raw.length > 0 ? raw : null;
      }
      if ("map_name" in body) {
        mapProvided = true;
        mapValue = normalizeMapName(typeof body.map_name === "string" ? body.map_name : null);
      }
      if ("expansions" in body) {
        expansionsProvided = true;
        expansionsValue = normalizeExpansions(body.expansions);
      }
      if ("generations" in body) {
        generationsProvided = true;
        generationsValue = toInt(body.generations, 0);
      }
      if ("winner_name" in body) {
        winnerProvided = true;
        winnerValue = typeof body.winner_name === "string" ? body.winner_name.trim() : "";
      }
      if (Array.isArray(body.players)) {
        playersInput = body.players as PatchPlayerInput[];
      }
      if (typeof body.logText === "string" && body.logText.trim().length > 0) {
        rawLogCandidate = body.logText;
      }
    }
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  if (generationsProvided && (generationsValue < 1 || generationsValue > 100)) {
    return NextResponse.json(
      { error: "Generations must be an integer between 1 and 100." },
      { status: 400 }
    );
  }

  if (winnerProvided && !winnerValue) {
    return NextResponse.json(
      { error: "Winner name cannot be empty." },
      { status: 400 }
    );
  }

  const gameUpdates: Record<string, unknown> = {};
  if (notesProvided) gameUpdates.notes = notesValue;
  if (momentProvided) gameUpdates.moment_of_game = momentValue;
  if (mapProvided) gameUpdates.map_name = mapValue;
  if (expansionsProvided) gameUpdates.expansions = expansionsValue;
  if (generationsProvided) gameUpdates.generations = generationsValue;
  if (winnerProvided) gameUpdates.winner_name = winnerValue;

  let logSummary: ParsedGameLog | null = null;
  if (rawLogCandidate !== null) {
    const scan = scanGameLogText(rawLogCandidate);
    if (!scan.safe) {
      return NextResponse.json(
        {
          error: `Game log blocked by security scan: ${scan.findings.map((f) => f.message).join(" ")}`,
          findings: scan.findings,
        },
        { status: 422 }
      );
    }

    logSummary = parseGameLog(scan.sanitizedText);
    const logPath = `${user.id}/${Date.now()}-${crypto.randomBytes(4).toString("hex")}.txt`;
    const { error: uploadErr } = await supabase.storage
      .from("game-uploads")
      .upload(logPath, Buffer.from(scan.sanitizedText, "utf8"), {
        contentType: "text/plain; charset=utf-8",
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        { error: `Failed to upload game log: ${uploadErr.message}` },
        { status: 500 }
      );
    }

    const logUrl = supabase.storage
      .from("game-uploads")
      .getPublicUrl(logPath).data.publicUrl;

    gameUpdates.log_url = logUrl;
    gameUpdates.log_summary = logSummary;
    if (logSummary.herokuGameId && !existingGame.heroku_game_id) {
      gameUpdates.heroku_game_id = logSummary.herokuGameId;
    }
  }

  let warnings: string[] = [];
  let normalizedPlayers: ExtractedPlayer[] | null = null;

  if (playersInput !== null) {
    if (!Array.isArray(playersInput) || playersInput.length === 0) {
      return NextResponse.json(
        { error: "At least one player is required when editing scores." },
        { status: 400 }
      );
    }

    normalizedPlayers = playersInput.map((p) => {
      const name = String(p.player_name ?? p.name ?? "").trim();
      const tr = toInt(p.tr, 0);
      const milestones = toInt(p.milestones, 0);
      const awards = toInt(p.awards, 0);
      const greenery = toInt(p.greenery, 0);
      const city = toInt(p.city, 0);
      const cards = toInt(p.cards, 0);
      const escape_penalty = toInt(p.escape_penalty, 0);
      const computedSum = tr + milestones + awards + greenery + city + cards + escape_penalty;
      const total = p.total !== undefined ? toInt(p.total, computedSum) : computedSum;
      const vpArr = Array.isArray(p.vp_by_generation)
        ? p.vp_by_generation.map((v) => toInt(v, 0)).filter((v) => v >= 0)
        : [];

      return {
        name,
        corporation: String(p.corporation ?? "").trim(),
        tr,
        milestones,
        awards,
        greenery,
        city,
        cards,
        escape_penalty,
        total,
        megacredits: toNullableInt(p.megacredits),
        time_seconds: toNullableInt(p.time_seconds),
        actions: toNullableInt(p.actions),
        vp_by_generation: vpArr,
      };
    });

    if (normalizedPlayers.some((p) => !p.name)) {
      return NextResponse.json(
        { error: "Every player row must have a non-empty name." },
        { status: 400 }
      );
    }

    const extractedForValidation: ExtractedGame = {
      winner: winnerValue,
      generations: generationsValue,
      players: normalizedPlayers,
    };
    warnings = validateExtractedGame(extractedForValidation);
    gameUpdates.fingerprint = buildGameFingerprint(extractedForValidation);
  }

  if (Object.keys(gameUpdates).length === 0 && !normalizedPlayers) {
    return NextResponse.json({ error: "No changes provided." }, { status: 400 });
  }

  if (Object.keys(gameUpdates).length > 0) {
    let { error: updateErr } = await supabase
      .from("games")
      .update(gameUpdates)
      .eq("id", id)
      .eq("uploader_id", user.id);

    if (
      updateErr &&
      (updateErr.code === "42703" || /column|schema cache/i.test(updateErr.message))
    ) {
      const safeUpdates = { ...gameUpdates };
      delete safeUpdates.map_name;
      delete safeUpdates.expansions;
      delete safeUpdates.moment_of_game;
      if (Object.keys(safeUpdates).length > 0) {
        const retry = await supabase
          .from("games")
          .update(safeUpdates)
          .eq("id", id)
          .eq("uploader_id", user.id);
        updateErr = retry.error;
      } else {
        updateErr = null;
      }
    }

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }
  }

  if (normalizedPlayers) {
    const placements = computePlacements({
      winner: winnerValue,
      generations: generationsValue,
      players: normalizedPlayers,
    });

    const { error: delErr } = await supabase
      .from("game_players")
      .delete()
      .eq("game_id", id);

    if (delErr) {
      return NextResponse.json(
        { error: `Failed to replace player scores: ${delErr.message}` },
        { status: 500 }
      );
    }

    const playerRows = normalizedPlayers.map((p) => ({
      game_id: id,
      player_name: p.name,
      corporation: p.corporation,
      tr: p.tr,
      milestones: p.milestones,
      awards: p.awards,
      greenery: p.greenery,
      city: p.city,
      cards: p.cards,
      escape_penalty: p.escape_penalty,
      total: p.total,
      megacredits: p.megacredits,
      time_seconds: p.time_seconds,
      actions: p.actions,
      placement: placements[p.name] ?? 1,
      vp_by_generation: p.vp_by_generation,
    }));

    const { error: insErr } = await supabase.from("game_players").insert(playerRows);
    if (insErr) {
      return NextResponse.json(
        { error: `Failed to save updated player standings: ${insErr.message}` },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    updated: true,
    id,
    warnings,
    logAttached: Boolean(logSummary),
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Demo mode: cannot delete sample games." }, { status: 400 });
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "Unavailable" }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email_confirmed_at) {
    return NextResponse.json({ error: "Verified account required." }, { status: 401 });
  }

  const { id } = await context.params;
  const { error } = await supabase
    .from("games")
    .delete()
    .eq("id", id)
    .eq("uploader_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
