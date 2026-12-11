"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { HexButton } from "@/components/HexButton";
import { computeComponentSum, validateExtractedGame } from "@/lib/extractor";
import { TM_EXPANSIONS, TM_MAPS } from "@/lib/game-metadata";
import { buildManualTemplate, extractGameLocallyInBrowser } from "@/lib/local-ocr";
import { parseGameLog } from "@/lib/log-parser";
import { scanGameLogText, type LogThreatFinding } from "@/lib/log-security";
import type { ExtractedGame, ExtractedPlayer, ParsedGameLog } from "@/lib/types";

interface UploadWizardProps {
  demoMode: boolean;
}

export function UploadWizard({ demoMode }: UploadWizardProps) {
  const router = useRouter();
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [logInputMode, setLogInputMode] = useState<"file" | "paste">("file");
  const [logFile, setLogFile] = useState<File | null>(null);
  const [pastedLogText, setPastedLogText] = useState("");
  const [logFindings, setLogFindings] = useState<LogThreatFinding[]>([]);
  const [logScannedClean, setLogScannedClean] = useState(false);

  const [extractMode, setExtractMode] = useState<"local" | "gemini" | "heroku" | null>(null);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [methodBadge, setMethodBadge] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [herokuInput, setHerokuInput] = useState("");
  const [importedHerokuId, setImportedHerokuId] = useState<string | null>(null);
  const [herokuWarnings, setHerokuWarnings] = useState<string[]>([]);
  const [leagueTag, setLeagueTag] = useState("");

  const [extracted, setExtracted] = useState<ExtractedGame | null>(null);
  const [logSummary, setLogSummary] = useState<ParsedGameLog | null>(null);
  const [mapName, setMapName] = useState<string>("");
  const [expansions, setExpansions] = useState<string[]>([]);
  const [momentOfGame, setMomentOfGame] = useState("");
  const [notes, setNotes] = useState("");
  const [playedAt, setPlayedAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [dragActive, setDragActive] = useState(false);

  const handleScreenshotChange = useCallback((file: File | null) => {
    setError(null);
    if (file && !file.type.startsWith("image/")) {
      setError("Screenshot must be a PNG, JPG, or WEBP image.");
      return;
    }
    setScreenshotFile(file);
    setScreenshotPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
  }, []);

  // Support Cmd+V / Ctrl+V pasting a screenshot anywhere on the upload page
  useEffect(() => {
    function onWindowPaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (!blob) continue;
          const ext = item.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
          const named = new File(
            [blob],
            blob.name && blob.name !== "image.png" ? blob.name : `pasted-screenshot.${ext}`,
            { type: item.type }
          );
          e.preventDefault();
          handleScreenshotChange(named);
          return;
        }
      }
    }

    window.addEventListener("paste", onWindowPaste);
    return () => window.removeEventListener("paste", onWindowPaste);
  }, [handleScreenshotChange]);

  async function handleClipboardButtonPaste() {
    setError(null);
    if (!navigator.clipboard || typeof navigator.clipboard.read !== "function") {
      setError("Press Cmd+V (or Ctrl+V) anywhere on this page to paste a screenshot.");
      return;
    }
    try {
      const clipboardItems = await navigator.clipboard.read();
      for (const item of clipboardItems) {
        const imgType = item.types.find((t) => t.startsWith("image/"));
        if (imgType) {
          const blob = await item.getType(imgType);
          const ext = imgType.split("/")[1]?.replace("jpeg", "jpg") || "png";
          const file = new File([blob], `pasted-screenshot.${ext}`, { type: imgType });
          handleScreenshotChange(file);
          return;
        }
      }
      setError("No image found in your clipboard. Copy a screenshot first, then paste.");
    } catch {
      setError("Clipboard permission was denied. Press Cmd+V (or Ctrl+V) anywhere on this page instead.");
    }
  }

  async function handleLogFileChange(file: File | null) {
    setError(null);
    setLogFile(file);
    setLogFindings([]);
    setLogScannedClean(false);
    if (!file) return;
    const text = await file.text();
    const scan = scanGameLogText(text);
    setLogFindings(scan.findings);
    setLogScannedClean(scan.safe);
  }

  function handlePastedLogChange(value: string) {
    setError(null);
    setPastedLogText(value);
    if (!value.trim()) {
      setLogFindings([]);
      setLogScannedClean(false);
      return;
    }
    const scan = scanGameLogText(value);
    setLogFindings(scan.findings);
    setLogScannedClean(scan.safe);
  }

  async function parseOptionalLogClientSide(): Promise<{
    summary: ParsedGameLog | null;
    blocked: boolean;
  }> {
    let rawText: string | null = null;
    if (logInputMode === "file" && logFile) {
      rawText = await logFile.text();
    } else if (logInputMode === "paste" && pastedLogText.trim()) {
      rawText = pastedLogText;
    }
    if (rawText === null) return { summary: null, blocked: false };

    const scan = scanGameLogText(rawText);
    setLogFindings(scan.findings);
    setLogScannedClean(scan.safe);
    if (!scan.safe) {
      setError(
        `Game log blocked by security scan: ${scan.findings.map((f) => f.message).join(" ")}`
      );
      return { summary: null, blocked: true };
    }
    const summary = parseGameLog(scan.sanitizedText);
    if (summary.detectedMap) setMapName(summary.detectedMap);
    if (summary.detectedExpansions && summary.detectedExpansions.length > 0) {
      setExpansions(summary.detectedExpansions);
    }
    return { summary, blocked: false };
  }

  async function handleLocalOcr() {
    if (!screenshotFile) {
      setError("Please select a standings/VP chart screenshot first.");
      return;
    }
    setError(null);
    setExtractMode("local");
    setProgressText("Starting local OCR...");
    try {
      const { summary: parsedLog, blocked } = await parseOptionalLogClientSide();
      if (blocked) return;
      const result = await extractGameLocallyInBrowser(screenshotFile, parsedLog, setProgressText);
      setExtracted(result);
      setLogSummary(parsedLog);
      setMethodBadge("Local browser OCR (zero AI)");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Local OCR could not parse this screenshot. Try Gemini Vision or Manual entry."
      );
    } finally {
      setExtractMode(null);
      setProgressText(null);
    }
  }

  async function handleGeminiExtract() {
    if (!screenshotFile) {
      setError("Please select a standings/VP chart screenshot first.");
      return;
    }
    setError(null);
    setExtractMode("gemini");
    setProgressText("Reading screenshot with Gemini Vision...");
    try {
      const { blocked } = await parseOptionalLogClientSide();
      if (blocked) return;

      const fd = new FormData();
      fd.append("screenshot", screenshotFile);
      if (logInputMode === "file" && logFile) {
        fd.append("log", logFile);
      } else if (logInputMode === "paste" && pastedLogText.trim()) {
        fd.append("logText", pastedLogText);
      }

      const res = await fetch("/api/extract", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gemini Vision failed. Try Read locally or Enter manually.");
        return;
      }

      setExtracted(data.extracted);
      setLogSummary(data.logSummary ?? null);
      setMethodBadge(`Gemini Vision (${data.modelUsed || "AI"})`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error while calling Gemini.");
    } finally {
      setExtractMode(null);
      setProgressText(null);
    }
  }

  async function handleHerokuImport() {
    const trimmed = herokuInput.trim();
    if (!trimmed) {
      setError("Paste a terraforming-mars.herokuapp.com game URL or game ID first.");
      return;
    }
    setError(null);
    setHerokuWarnings([]);
    setExtractMode("heroku");
    setProgressText("Fetching game from Heroku API...");
    try {
      const { summary: parsedLog, blocked } = await parseOptionalLogClientSide();
      if (blocked) return;

      const res = await fetch("/api/heroku-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not import game from Heroku.");
        return;
      }

      setExtracted(data.game);
      setLogSummary(parsedLog);
      setImportedHerokuId(data.herokuGameId || trimmed);
      setHerokuWarnings(Array.isArray(data.warnings) ? data.warnings : []);
      if (data.game?.map_name || parsedLog?.detectedMap) {
        setMapName(data.game?.map_name || parsedLog?.detectedMap || "");
      }
      const detectedExps = Array.from(
        new Set([...(data.game?.expansions ?? []), ...(parsedLog?.detectedExpansions ?? [])])
      );
      if (detectedExps.length > 0) {
        setExpansions(detectedExps);
      }
      setMethodBadge(`Heroku API import (${data.herokuGameId || trimmed})`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error while contacting Heroku import.");
    } finally {
      setExtractMode(null);
      setProgressText(null);
    }
  }

  function toggleExpansion(exp: string) {
    setExpansions((prev) =>
      prev.includes(exp) ? prev.filter((item) => item !== exp) : [...prev, exp]
    );
  }

  function applyLeagueTag(raw: string) {
    setLeagueTag(raw);
    const cleaned = raw.trim().replace(/[\[\]]/g, "");
    setNotes((prev) => {
      const withoutLeague = prev
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s && !/^\[League:.*\]$/i.test(s));
      if (cleaned) {
        withoutLeague.push(`[League: ${cleaned}]`);
      }
      return withoutLeague.join(", ");
    });
  }

  async function handleManualEntry() {
    if (!screenshotFile) {
      setError("Please select a standings/VP chart screenshot first (it is archived with the game).");
      return;
    }
    setError(null);
    const { summary: parsedLog, blocked } = await parseOptionalLogClientSide();
    if (blocked) return;
    setExtracted(buildManualTemplate(parsedLog));
    setLogSummary(parsedLog);
    setMethodBadge(parsedLog ? "Manual entry (pre-filled from .txt log)" : "Manual entry");
  }

  function updatePlayer(idx: number, patch: Partial<ExtractedPlayer>) {
    if (!extracted) return;
    const players = extracted.players.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    setExtracted({ ...extracted, players });
  }

  function addEmptyPlayer() {
    if (!extracted) return;
    setExtracted({
      ...extracted,
      players: [
        ...extracted.players,
        {
          name: `Player ${extracted.players.length + 1}`,
          corporation: "",
          tr: 20,
          milestones: 0,
          awards: 0,
          greenery: 0,
          city: 0,
          cards: 0,
          escape_penalty: 0,
          total: 20,
          megacredits: null,
          time_seconds: null,
          actions: null,
          vp_by_generation: [],
        },
      ],
    });
  }

  function removePlayer(idx: number) {
    if (!extracted) return;
    setExtracted({
      ...extracted,
      players: extracted.players.filter((_, i) => i !== idx),
    });
  }

  async function handlePublish() {
    if ((!screenshotFile && !importedHerokuId) || !extracted) return;
    if (demoMode) {
      setError(
        "Demo preview mode: Extraction worked. Connect your Supabase project in .env.local or Vercel to save games permanently."
      );
      return;
    }

    setError(null);
    setPublishing(true);
    try {
      const payloadToSave: ExtractedGame = {
        ...extracted,
        players: extracted.players.map((p) =>
          extracted.has_penalty_column
            ? p
            : { ...p, escape_penalty: 0, time_seconds: null }
        ),
      };
      const fd = new FormData();
      if (screenshotFile) {
        fd.append("screenshot", screenshotFile);
      }
      if (importedHerokuId) {
        fd.append("herokuGameId", importedHerokuId);
      }
      if (logInputMode === "file" && logFile) {
        fd.append("log", logFile);
      } else if (logInputMode === "paste" && pastedLogText.trim()) {
        fd.append("logText", pastedLogText);
      }
      fd.append("game", JSON.stringify(payloadToSave));
      fd.append("notes", notes);
      fd.append("momentOfGame", momentOfGame);
      fd.append("mapName", mapName);
      fd.append("expansions", JSON.stringify(expansions));
      fd.append("playedAt", playedAt);

      const res = await fetch("/api/games", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to publish game.");
        return;
      }

      router.push(`/games/${data.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish game.");
    } finally {
      setPublishing(false);
    }
  }

  const liveWarnings = extracted ? validateExtractedGame(extracted) : [];
  const busy = extractMode !== null;

  return (
    <div className="space-y-8">
      {/* Step 1: Select Game Files */}
      <section className="rounded bg-panel p-6 space-y-5">
        <h2 className="num m-0 text-[32px] leading-none text-ink">1. Select game files</h2>

        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="screenshot-input"
                className="text-sm font-semibold text-ink"
              >
                Standings and VP chart screenshot (optional if using Heroku link)
              </label>
              <button
                type="button"
                onClick={handleClipboardButtonPaste}
                className="min-h-[32px] cursor-pointer rounded border border-line bg-oxide px-2.5 text-xs font-semibold text-ink-soft transition-colors hover:border-accent hover:text-ink"
              >
                Paste image
              </button>
            </div>
            <label
              htmlFor="screenshot-input"
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const dropped = e.dataTransfer.files?.[0] ?? null;
                if (dropped) handleScreenshotChange(dropped);
              }}
              className={`flex min-h-[150px] cursor-pointer flex-col items-center justify-center rounded border-2 border-dashed p-5 text-center transition-colors ${
                dragActive
                  ? "border-accent bg-oxide"
                  : screenshotFile
                  ? "border-vp-greenery bg-oxide"
                  : "border-line bg-oxide hover:border-accent"
              }`}
            >
              <span className="text-base font-semibold text-ink">
                {screenshotFile
                  ? screenshotFile.name
                  : "Choose, drag, or paste (Cmd+V / Ctrl+V) a screenshot"}
              </span>
              <span className="mt-1 text-sm text-muted">
                PNG, JPG, or WEBP from terraforming-mars.herokuapp.com
              </span>
              <input
                id="screenshot-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => handleScreenshotChange(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor={logInputMode === "file" ? "log-input" : "log-paste-input"}
                className="text-sm font-semibold text-ink"
              >
                Full game log (optional)
              </label>
              <div className="inline-flex rounded border border-line bg-oxide p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setLogInputMode("file");
                    setLogFindings([]);
                    setLogScannedClean(false);
                  }}
                  className={`min-h-[32px] cursor-pointer rounded px-2.5 font-semibold transition-colors ${
                    logInputMode === "file"
                      ? "bg-accent text-oxide"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  Upload .txt
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLogInputMode("paste");
                    if (pastedLogText.trim()) handlePastedLogChange(pastedLogText);
                    else {
                      setLogFindings([]);
                      setLogScannedClean(false);
                    }
                  }}
                  className={`min-h-[32px] cursor-pointer rounded px-2.5 font-semibold transition-colors ${
                    logInputMode === "paste"
                      ? "bg-accent text-oxide"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  Paste text
                </button>
              </div>
            </div>

            {logInputMode === "file" ? (
              <label
                htmlFor="log-input"
                className={`flex min-h-[150px] cursor-pointer flex-col items-center justify-center rounded border-2 border-dashed p-5 text-center transition-colors ${
                  logFindings.length > 0
                    ? "border-accent bg-oxide"
                    : logFile
                    ? "border-vp-cards bg-oxide"
                    : "border-line bg-oxide hover:border-accent"
                }`}
              >
                <span className="text-base font-semibold text-ink">
                  {logFile ? logFile.name : "Attach .txt game log"}
                </span>
                <span className="mt-1 text-sm text-muted">
                  Scanned for scripts, URLs, and binary payloads before parsing
                </span>
                <input
                  id="log-input"
                  type="file"
                  accept=".txt,text/plain"
                  className="sr-only"
                  onChange={(e) => handleLogFileChange(e.target.files?.[0] ?? null)}
                />
              </label>
            ) : (
              <textarea
                id="log-paste-input"
                rows={5}
                value={pastedLogText}
                onChange={(e) => handlePastedLogChange(e.target.value)}
                placeholder="Paste the full game log from terraforming-mars.herokuapp.com here..."
                className="field-input min-h-[150px] resize-y text-sm"
              />
            )}

            {logFindings.length > 0 && (
              <div
                role="alert"
                className="mt-2 rounded border border-accent bg-oxide px-3 py-2 text-xs text-ink"
              >
                <strong className="font-semibold text-accent">Security scan blocked log: </strong>
                {logFindings.map((f) => f.message).join(" ")}
              </div>
            )}
            {logScannedClean && logFindings.length === 0 && (
              <p className="mt-2 text-xs font-semibold" style={{ color: "var(--vp-greenery)" }}>
                Security scan passed — ready to parse.
              </p>
            )}
          </div>
        </div>

        {screenshotPreview && (
          <div className="overflow-hidden rounded border border-line bg-oxide p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={screenshotPreview}
              alt="Uploaded Terraforming Mars standings preview"
              className="mx-auto max-h-72 object-contain"
            />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded border border-accent bg-oxide p-4 text-sm text-ink"
          >
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <HexButton disabled={!screenshotFile || busy} onClick={handleLocalOcr}>
            {extractMode === "local"
              ? progressText || "Running local OCR..."
              : "Read locally (zero AI)"}
          </HexButton>

          <button
            type="button"
            disabled={!screenshotFile || busy}
            onClick={handleGeminiExtract}
            className="inline-flex min-h-[44px] cursor-pointer items-center rounded border border-line bg-oxide px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            {extractMode === "gemini" ? "Calling Gemini..." : "Use Gemini Vision (reads VP curve)"}
          </button>

          <button
            type="button"
            disabled={!screenshotFile || busy}
            onClick={handleManualEntry}
            className="inline-flex min-h-[44px] cursor-pointer items-center rounded border border-line bg-oxide px-4 py-2 text-sm font-semibold text-ink-soft transition-colors hover:border-accent hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
          >
            Enter manually
          </button>
        </div>

        <p className="text-sm text-muted">
          Read locally runs deterministic OCR + VP curve sampling in your browser with no API quota.
          Attach the optional .txt log to verify player names, corporations, milestones, and greenery
          counts.
        </p>

        {/* Optional Heroku /the-end URL Import */}
        <div className="rounded border border-line bg-oxide p-4 space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor="heroku-import-input" className="text-sm font-semibold text-ink">
              Or import from Heroku end-game URL (optional)
            </label>
            <span className="text-xs text-muted">
              Works while the game is still in terraforming-mars.herokuapp.com memory
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              id="heroku-import-input"
              type="text"
              value={herokuInput}
              onChange={(e) => setHerokuInput(e.target.value)}
              placeholder="https://terraforming-mars.herokuapp.com/the-end?id=p969c38eb669b"
              className="field-input flex-1 min-w-[240px] text-sm"
            />
            <button
              type="button"
              disabled={!herokuInput.trim() || busy}
              onClick={handleHerokuImport}
              className="inline-flex min-h-[44px] cursor-pointer items-center rounded border border-line bg-panel px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              {extractMode === "heroku" ? "Importing..." : "Import from Heroku"}
            </button>
          </div>
          {herokuWarnings.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-5 text-xs text-ink-soft">
              {herokuWarnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Step 2: Review & Edit Extracted Data */}
      {extracted && (
        <section className="rounded bg-panel p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-3">
              <h2 className="num m-0 text-[32px] leading-none text-ink">2. Review and confirm</h2>
              {methodBadge && <span className="text-sm text-muted">{methodBadge}</span>}
            </div>
            <button
              type="button"
              onClick={addEmptyPlayer}
              className="inline-flex min-h-[44px] cursor-pointer items-center rounded border border-line bg-oxide px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Add player row
            </button>
          </div>

          {liveWarnings.length > 0 && (
            <div role="alert" className="rounded border border-vp-milestones bg-oxide p-4 text-sm text-ink">
              <p className="font-semibold" style={{ color: "var(--vp-milestones)" }}>
                Double-check these numbers:
              </p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-ink-soft">
                {liveWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="winner-input" className="mb-1 block text-sm text-ink-soft">
                Winner
              </label>
              <input
                id="winner-input"
                type="text"
                value={extracted.winner}
                onChange={(e) => setExtracted({ ...extracted, winner: e.target.value })}
                className="field-input"
              />
            </div>
            <div>
              <label htmlFor="gens-input" className="mb-1 block text-sm text-ink-soft">
                Generations
              </label>
              <input
                id="gens-input"
                type="number"
                min={1}
                value={extracted.generations}
                onChange={(e) =>
                  setExtracted({ ...extracted, generations: Number(e.target.value) || 1 })
                }
                className="field-input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="played-at" className="mb-1 block text-sm text-ink-soft">
                Date and time played
              </label>
              <input
                id="played-at"
                type="datetime-local"
                value={playedAt}
                onChange={(e) => setPlayedAt(e.target.value)}
                className="field-input tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-line bg-oxide px-4 py-3 text-sm">
            <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2.5 text-ink">
              <input
                type="checkbox"
                checked={Boolean(extracted.has_penalty_column)}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setExtracted({
                    ...extracted,
                    has_penalty_column: checked,
                    players: extracted.players.map((p) =>
                      checked ? p : { ...p, escape_penalty: 0, time_seconds: null }
                    ),
                  });
                }}
                className="h-4 w-4 accent-accent"
              />
              <span className="font-semibold">Game had Escape Velocity (Penalty column)</span>
            </label>
            <span className="text-muted">
              {extracted.has_penalty_column
                ? "Penalty and time taken will be recorded in metrics."
                : "No Penalty column — time taken is ignored in metrics for this game."}
            </span>
          </div>

          <div
            className="table-wrapper border border-line"
            tabIndex={0}
            role="region"
            aria-label="Editable standings"
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Corporation</th>
                  <th>TR</th>
                  <th>M</th>
                  <th>A</th>
                  <th>Green</th>
                  <th>City</th>
                  <th>Cards</th>
                  {extracted.has_penalty_column && <th>Pen</th>}
                  <th>Total</th>
                  <th>M€</th>
                  <th>Actions</th>
                  <th aria-label="Remove row" />
                </tr>
              </thead>
              <tbody>
                {extracted.players.map((p, idx) => {
                  const sum = computeComponentSum(p);
                  const mismatch = sum !== p.total;
                  const numericCols = extracted.has_penalty_column
                    ? ([
                        "tr",
                        "milestones",
                        "awards",
                        "greenery",
                        "city",
                        "cards",
                        "escape_penalty",
                        "total",
                      ] as const)
                    : ([
                        "tr",
                        "milestones",
                        "awards",
                        "greenery",
                        "city",
                        "cards",
                        "total",
                      ] as const);
                  return (
                    <tr key={idx}>
                      <td>
                        <input
                          aria-label={`Player ${idx + 1} name`}
                          type="text"
                          value={p.name}
                          onChange={(e) => updatePlayer(idx, { name: e.target.value })}
                          className="w-28 rounded border border-line bg-oxide px-2 py-1.5 text-sm text-ink"
                        />
                      </td>
                      <td>
                        <input
                          aria-label={`Player ${idx + 1} corporation`}
                          type="text"
                          value={p.corporation}
                          onChange={(e) => updatePlayer(idx, { corporation: e.target.value })}
                          className="w-36 rounded border border-line bg-oxide px-2 py-1.5 text-sm text-ink"
                        />
                      </td>
                      {numericCols.map((field) => (
                        <td key={field}>
                          <input
                            aria-label={`${p.name} ${field}`}
                            type="number"
                            value={p[field]}
                            onChange={(e) =>
                              updatePlayer(idx, { [field]: Number(e.target.value) || 0 })
                            }
                            className={`w-16 rounded border px-2 py-1.5 text-sm tabular-nums text-ink ${
                              field === "total" && mismatch
                                ? "border-vp-milestones bg-oxide"
                                : "border-line bg-oxide"
                            }`}
                          />
                        </td>
                      ))}
                      <td>
                        <input
                          aria-label={`${p.name} megacredits`}
                          type="number"
                          value={p.megacredits ?? ""}
                          onChange={(e) =>
                            updatePlayer(idx, {
                              megacredits: e.target.value === "" ? null : Number(e.target.value),
                            })
                          }
                          className="w-16 rounded border border-line bg-oxide px-2 py-1.5 text-sm tabular-nums text-ink"
                        />
                      </td>
                      <td>
                        <input
                          aria-label={`${p.name} actions`}
                          type="number"
                          value={p.actions ?? ""}
                          onChange={(e) =>
                            updatePlayer(idx, {
                              actions: e.target.value === "" ? null : Number(e.target.value),
                            })
                          }
                          className="w-16 rounded border border-line bg-oxide px-2 py-1.5 text-sm tabular-nums text-ink"
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => removePlayer(idx)}
                          aria-label={`Remove ${p.name}`}
                          className="inline-flex min-h-[44px] cursor-pointer items-center px-2 text-sm text-muted hover:text-accent"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {logSummary && (
            <div className="rounded border border-vp-cards bg-oxide p-4 text-sm text-ink-soft">
              <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-ink">
                <span>Game log parsed successfully</span>
                {logSummary.herokuGameId && (
                  <span className="text-muted">Game ID {logSummary.herokuGameId}</span>
                )}
              </div>
              <p className="mt-1">
                Detected {logSummary.generations} generations, {logSummary.cardPlays.length}{" "}
                project cards played, {logSummary.milestones.length} milestones,{" "}
                {logSummary.awards.length} awards, and {logSummary.attacks.length} take-that
                attacks.
              </p>
            </div>
          )}

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">Map:</span>
              {TM_MAPS.map((m) => {
                const active = mapName === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMapName(active ? "" : m)}
                    className={`min-h-[34px] cursor-pointer rounded border px-3 text-xs font-semibold transition-colors ${
                      active
                        ? "border-accent bg-accent text-oxide"
                        : "border-line bg-oxide text-ink-soft hover:border-accent hover:text-ink"
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                Expansions:
              </span>
              {TM_EXPANSIONS.map((exp) => {
                const active = expansions.includes(exp);
                return (
                  <button
                    key={exp}
                    type="button"
                    onClick={() => toggleExpansion(exp)}
                    className={`min-h-[34px] cursor-pointer rounded border px-3 text-xs font-semibold transition-colors ${
                      active
                        ? "border-accent bg-accent text-oxide"
                        : "border-line bg-oxide text-ink-soft hover:border-accent hover:text-ink"
                    }`}
                  >
                    {exp}
                  </button>
                );
              })}
            </div>

            <div>
              <label htmlFor="moment-input" className="mb-1 block text-sm text-ink-soft">
                Moment of the game (optional highlight)
              </label>
              <input
                id="moment-input"
                type="text"
                maxLength={400}
                value={momentOfGame}
                onChange={(e) => setMomentOfGame(e.target.value)}
                placeholder="e.g., Rishi dropped 3 Jovians on Gen 11 for +24 VP"
                className="field-input"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="notes-input" className="mb-1 block text-sm text-ink-soft">
                  Game notes (optional)
                </label>
                <input
                  id="notes-input"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="House rules, draft notes, [League: Spring 2026]"
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="league-tag-input" className="mb-1 block text-sm text-ink-soft">
                  League tag (optional)
                </label>
                <input
                  id="league-tag-input"
                  type="text"
                  value={leagueTag}
                  onChange={(e) => applyLeagueTag(e.target.value)}
                  placeholder="Spring 2026"
                  className="field-input"
                />
              </div>
            </div>
          </div>

          {!screenshotFile && !importedHerokuId && (
            <p className="text-sm text-muted">
              Attach a standings screenshot or import a Heroku /the-end link in Step 1 before publishing.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-4 pt-2">
            <button
              type="button"
              onClick={() => {
                setExtracted(null);
                setLogSummary(null);
                setMethodBadge(null);
                setMapName("");
                setExpansions([]);
                setMomentOfGame("");
              }}
              className="inline-flex min-h-[44px] cursor-pointer items-center rounded border border-line bg-oxide px-4 py-2 text-sm font-semibold text-ink-soft hover:text-ink"
            >
              Reset
            </button>
            <HexButton
              disabled={publishing || (!screenshotFile && !importedHerokuId)}
              onClick={handlePublish}
            >
              {publishing ? "Publishing..." : "Publish game"}
            </HexButton>
          </div>
        </section>
      )}
    </div>
  );
}
