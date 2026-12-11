import crypto from "crypto";
import { NextResponse } from "next/server";
import { computeLeaderboard, computeRecords, resolveAlias } from "@/lib/analytics";
import { fetchAliases, fetchAllGames } from "@/lib/data";
import {
  buildGamePublishedDiscordPayload,
  postDiscordWebhook,
} from "@/lib/discord-webhook";
import {
  buildGameFingerprint,
  buildScoreSignature,
  computePlacements,
  validateExtractedGame,
} from "@/lib/extractor";
import { normalizeExpansions, normalizeMapName } from "@/lib/game-metadata";
import { parseGameLog } from "@/lib/log-parser";
import { scanGameLogText } from "@/lib/log-security";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ExtractedGame } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  const { games, demoMode } = await fetchAllGames();
  return NextResponse.json({ games, demoMode });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to publish games.",
      },
      { status: 503 }
    );
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase client unavailable." }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  if (!user.email_confirmed_at) {
    return NextResponse.json(
      { error: "Verify your email address before publishing games." },
      { status: 403 }
    );
  }

  try {
    const formData = await request.formData();
    const screenshot = formData.get("screenshot");
    const logFile = formData.get("log");
    const pastedLogRaw = formData.get("logText");
    const gameJsonRaw = formData.get("game");
    const notes = String(formData.get("notes") ?? "").trim() || null;
    const momentOfGame = String(formData.get("momentOfGame") ?? "").trim().slice(0, 400) || null;
    const mapNameRaw = String(formData.get("mapName") ?? "").trim();
    const expansionsRaw = formData.get("expansions");
    let parsedExpansions: string[] = [];
    if (typeof expansionsRaw === "string" && expansionsRaw.trim()) {
      try {
        parsedExpansions = normalizeExpansions(JSON.parse(expansionsRaw));
      } catch {
        parsedExpansions = normalizeExpansions(expansionsRaw.split(","));
      }
    }
    const playedAtRaw = String(formData.get("playedAt") ?? "").trim();
    const submittedHerokuIdRaw = String(formData.get("herokuGameId") ?? "").trim();
    const submittedHerokuId = /^[a-zA-Z0-9_-]{8,24}$/.test(submittedHerokuIdRaw)
      ? submittedHerokuIdRaw
      : null;

    const hasScreenshot = screenshot instanceof File && screenshot.size > 0;
    if (!hasScreenshot && !submittedHerokuId) {
      return NextResponse.json(
        { error: "Either a standings screenshot or a Heroku /the-end link import is required." },
        { status: 400 }
      );
    }
    if (typeof gameJsonRaw !== "string") {
      return NextResponse.json({ error: "Parsed game payload is required." }, { status: 400 });
    }

    const game = JSON.parse(gameJsonRaw) as ExtractedGame;
    const warnings = validateExtractedGame(game);
    if (game.players.length === 0) {
      return NextResponse.json({ error: "At least one player is required." }, { status: 400 });
    }

    let imgBuf: Buffer | null = null;
    let imageHash: string | null = null;
    if (hasScreenshot) {
      imgBuf = Buffer.from(await screenshot.arrayBuffer());
      imageHash = crypto.createHash("sha256").update(imgBuf).digest("hex");
    }
    const aliases = await fetchAliases();
    const rawFingerprint = buildGameFingerprint(game);
    const canonicalFingerprint = buildGameFingerprint(game, (name) =>
      resolveAlias(name, aliases)
    );
    const fingerprint = canonicalFingerprint;

    let logSummary = null;
    let logText: string | null = null;
    let rawLogCandidate: string | null = null;

    if (logFile instanceof File && logFile.size > 0) {
      rawLogCandidate = await logFile.text();
    } else if (typeof pastedLogRaw === "string" && pastedLogRaw.trim().length > 0) {
      rawLogCandidate = pastedLogRaw;
    }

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
      logText = scan.sanitizedText;
      logSummary = parseGameLog(logText);
    }

    const herokuGameId = logSummary?.herokuGameId ?? submittedHerokuId ?? null;

    // Duplicate check (4 layers: canonical fingerprint, raw fingerprint, screenshot SHA-256, Heroku ID, + VP breakdown signature)
    const dupConditions = [`fingerprint.eq.${fingerprint}`];
    if (rawFingerprint !== fingerprint) dupConditions.push(`fingerprint.eq.${rawFingerprint}`);
    if (imageHash) dupConditions.push(`image_hash.eq.${imageHash}`);
    if (herokuGameId) dupConditions.push(`heroku_game_id.eq.${herokuGameId}`);

    const { data: existing } = await supabase
      .from("games")
      .select("id")
      .or(dupConditions.join(","))
      .limit(1);

    if (existing && existing.length > 0) {
      return NextResponse.json(
        {
          error: "Duplicate game detected: this match has already been uploaded.",
          existingGameId: existing[0].id,
        },
        { status: 409 }
      );
    }

    // Score-breakdown signature check catches duplicates even if OCR typoed a player/corp name
    const incomingSig = buildScoreSignature(game.generations, game.players);
    const { data: sameGenGames } = await supabase
      .from("games")
      .select("id, generations, game_players(tr, milestones, awards, greenery, city, cards, total)")
      .eq("generations", game.generations);

    if (sameGenGames && sameGenGames.length > 0) {
      for (const candidate of sameGenGames) {
        const candPlayers =
          (candidate.game_players as Array<{
            tr: number;
            milestones: number;
            awards: number;
            greenery: number;
            city: number;
            cards: number;
            total: number;
          }> | null) ?? [];
        if (candPlayers.length !== game.players.length) continue;
        const candSig = buildScoreSignature(candidate.generations as number, candPlayers);
        if (candSig === incomingSig) {
          return NextResponse.json(
            {
              error:
                "Duplicate game detected: a match with the exact same generations and VP breakdown already exists.",
              existingGameId: candidate.id,
            },
            { status: 409 }
          );
        }
      }
    }

    const filePrefix = `${user.id}/${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
    let screenshotUrl = "";

    if (hasScreenshot && imgBuf) {
      const ext = screenshot.name.split(".").pop()?.toLowerCase() || "png";
      const screenshotPath = `${filePrefix}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("game-uploads")
        .upload(screenshotPath, imgBuf, {
          contentType: screenshot.type || "image/png",
          upsert: false,
        });

      if (uploadErr) {
        return NextResponse.json(
          { error: `Screenshot upload failed: ${uploadErr.message}` },
          { status: 500 }
        );
      }

      screenshotUrl = supabase.storage
        .from("game-uploads")
        .getPublicUrl(screenshotPath).data.publicUrl;
    }

    let logUrl: string | null = null;
    if (logText) {
      const logPath = `${filePrefix}.txt`;
      const { error: logErr } = await supabase.storage
        .from("game-uploads")
        .upload(logPath, Buffer.from(logText, "utf8"), {
          contentType: "text/plain; charset=utf-8",
          upsert: false,
        });
      if (!logErr) {
        logUrl = supabase.storage.from("game-uploads").getPublicUrl(logPath).data.publicUrl;
      }
    }

    const playedAt = playedAtRaw ? new Date(playedAtRaw).toISOString() : new Date().toISOString();
    const resolvedMapName =
      normalizeMapName(mapNameRaw) ??
      normalizeMapName(game.map_name) ??
      logSummary?.detectedMap ??
      null;
    const resolvedExpansions =
      parsedExpansions.length > 0
        ? parsedExpansions
        : normalizeExpansions(game.expansions ?? logSummary?.detectedExpansions ?? []);

    const baseInsert = {
      played_at: playedAt,
      generations: game.generations,
      winner_name: game.winner,
      heroku_game_id: herokuGameId,
      image_hash: imageHash,
      fingerprint,
      screenshot_url: screenshotUrl,
      log_url: logUrl,
      log_summary: logSummary,
      notes,
      uploader_id: user.id,
    };

    let { data: insertedGame, error: gameErr } = await supabase
      .from("games")
      .insert({
        ...baseInsert,
        map_name: resolvedMapName,
        expansions: resolvedExpansions,
        moment_of_game: momentOfGame,
      })
      .select("id")
      .single();

    if (
      gameErr &&
      (gameErr.code === "42703" || /column|schema cache/i.test(gameErr.message))
    ) {
      const retry = await supabase
        .from("games")
        .insert(baseInsert)
        .select("id")
        .single();
      insertedGame = retry.data;
      gameErr = retry.error;
    }

    if (gameErr || !insertedGame) {
      return NextResponse.json(
        { error: `Failed to save game: ${gameErr?.message ?? "Unknown error"}` },
        { status: 500 }
      );
    }

    const placements = computePlacements(game);
    const playerRows = game.players.map((p) => ({
      game_id: insertedGame.id,
      player_name: p.name.trim(),
      corporation: p.corporation.trim(),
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
      vp_by_generation: p.vp_by_generation ?? [],
    }));

    const { error: playersErr } = await supabase.from("game_players").insert(playerRows);
    if (playersErr) {
      await supabase.from("games").delete().eq("id", insertedGame.id);
      return NextResponse.json(
        { error: `Failed to save player standings: ${playersErr.message}` },
        { status: 500 }
      );
    }

    // Best-effort Discord webhook notification (non-blocking for upload success)
    try {
      const { data: profileRow } = await supabase
        .from("profiles")
        .select("discord_webhook_url")
        .eq("id", user.id)
        .maybeSingle();

      const webhookUrl =
        ((profileRow?.discord_webhook_url as string | null) ?? "").trim() ||
        (process.env.DISCORD_WEBHOOK_URL ?? "").trim();

      if (webhookUrl) {
        const { games: allAfter } = await fetchAllGames();
        const savedGame = allAfter.find((g) => g.id === insertedGame.id);
        if (savedGame) {
          const gamesBefore = allAfter.filter((g) => g.id !== insertedGame.id);
          const beforeElo = new Map(computeLeaderboard(gamesBefore).map((e) => [e.name, e.elo]));
          const afterElo = new Map(computeLeaderboard(allAfter).map((e) => [e.name, e.elo]));
          const eloDeltas: Record<string, number> = {};
          for (const p of savedGame.players) {
            const prev = beforeElo.get(p.player_name) ?? 1500;
            const next = afterElo.get(p.player_name) ?? prev;
            eloDeltas[p.player_name] = next - prev;
          }

          const prevRecMap = new Map(computeRecords(gamesBefore).map((r) => [r.label, r]));
          const nextRecs = computeRecords(allAfter);
          const brokenRecords: string[] = [];
          for (const rec of nextRecs) {
            const prev = prevRecMap.get(rec.label);
            if (rec.gameId === savedGame.id && (!prev || rec.value > prev.value)) {
              brokenRecords.push(`${rec.label}: ${rec.value} ${rec.unit} by ${rec.player}`);
            }
          }

          const origin = new URL(request.url).origin;
          const payload = buildGamePublishedDiscordPayload({
            game: savedGame,
            gameUrl: `${origin}/games/${savedGame.id}`,
            eloDeltas,
            brokenRecords,
          });
          await postDiscordWebhook(webhookUrl, payload);
        }
      }
    } catch {
      // Never fail the game publish if Discord notification fails
    }

    return NextResponse.json({ id: insertedGame.id, warnings }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to publish game.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
