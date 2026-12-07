"use client";

import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Edit3,
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useState } from "react";
import { computeComponentSum, validateExtractedGame } from "@/lib/extractor";
import { buildManualTemplate, extractGameLocallyInBrowser } from "@/lib/local-ocr";
import { parseGameLog } from "@/lib/log-parser";
import type { ExtractedGame, ExtractedPlayer, ParsedGameLog } from "@/lib/types";

interface UploadWizardProps {
  demoMode: boolean;
}

export function UploadWizard({ demoMode }: UploadWizardProps) {
  const router = useRouter();
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [logFile, setLogFile] = useState<File | null>(null);

  const [extractMode, setExtractMode] = useState<"local" | "gemini" | null>(null);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [methodBadge, setMethodBadge] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [extracted, setExtracted] = useState<ExtractedGame | null>(null);
  const [logSummary, setLogSummary] = useState<ParsedGameLog | null>(null);
  const [notes, setNotes] = useState("");
  const [playedAt, setPlayedAt] = useState(() => new Date().toISOString().slice(0, 16));

  function handleScreenshotChange(file: File | null) {
    setError(null);
    setScreenshotFile(file);
    if (file) {
      const url = URL.createObjectURL(file);
      setScreenshotPreview(url);
    } else {
      setScreenshotPreview(null);
    }
  }

  async function parseOptionalLogClientSide(): Promise<ParsedGameLog | null> {
    if (!logFile) return null;
    const text = await logFile.text();
    return parseGameLog(text);
  }

  async function handleLocalOcr() {
    if (!screenshotFile) {
      setError("Please select a standings/VP chart screenshot first.");
      return;
    }
    setError(null);
    setExtractMode("local");
    setProgressText("Starting deterministic local OCR...");
    try {
      const parsedLog = await parseOptionalLogClientSide();
      const result = await extractGameLocallyInBrowser(screenshotFile, parsedLog, setProgressText);
      setExtracted(result);
      setLogSummary(parsedLog);
      setMethodBadge("Local Browser OCR (Zero AI)");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Local OCR could not parse this screenshot. Try Gemini Vision or Manual Entry."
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
      const fd = new FormData();
      fd.append("screenshot", screenshotFile);
      if (logFile) fd.append("log", logFile);

      const res = await fetch("/api/extract", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gemini Vision failed. Try Read Locally (Zero AI) or Enter Manually.");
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

  async function handleManualEntry() {
    if (!screenshotFile) {
      setError("Please select a standings/VP chart screenshot first (it is archived with the game).");
      return;
    }
    setError(null);
    const parsedLog = await parseOptionalLogClientSide();
    setExtracted(buildManualTemplate(parsedLog));
    setLogSummary(parsedLog);
    setMethodBadge(
      parsedLog ? "Manual Entry (Pre-filled from .txt Log)" : "Manual Entry (Zero AI)"
    );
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
    if (!screenshotFile || !extracted) return;
    if (demoMode) {
      setError(
        "Demo Preview Mode: Extraction worked! Connect your free Supabase project in .env.local or Vercel to save games permanently."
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
      fd.append("screenshot", screenshotFile);
      if (logFile) fd.append("log", logFile);
      fd.append("game", JSON.stringify(payloadToSave));
      fd.append("notes", notes);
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
    <div className="space-y-6">
      {/* Step 1: File Upload */}
      <section className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-orange-600 text-xs font-bold text-white">
            1
          </span>
          <h2 className="text-lg font-semibold text-white">Select Game Files</h2>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {/* Mandatory Screenshot */}
          <div>
            <label
              htmlFor="screenshot-input"
              className="mb-2 block text-sm font-medium text-slate-200"
            >
              Standings &amp; VP Chart Screenshot <span className="text-orange-400">*</span>
            </label>
            <label
              htmlFor="screenshot-input"
              className={`flex min-h-[160px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                screenshotFile
                  ? "border-emerald-500/50 bg-emerald-500/5"
                  : "border-slate-700 bg-[#0c1220] hover:border-orange-500/60"
              }`}
            >
              <ImagePlus className="mb-2 h-7 w-7 text-orange-400" aria-hidden="true" />
              <span className="text-sm font-medium text-slate-200">
                {screenshotFile ? screenshotFile.name : "Click to upload PNG, JPG, or WEBP"}
              </span>
              <span className="mt-1 text-xs text-slate-400">
                Required · End-game breakdown screen from terraforming-mars.herokuapp.com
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

          {/* Optional Game Log */}
          <div>
            <label htmlFor="log-input" className="mb-2 block text-sm font-medium text-slate-200">
              Full Game Log (.txt) <span className="text-xs font-normal text-slate-400">(Optional)</span>
            </label>
            <label
              htmlFor="log-input"
              className={`flex min-h-[160px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                logFile
                  ? "border-blue-500/50 bg-blue-500/5"
                  : "border-slate-700 bg-[#0c1220] hover:border-blue-500/60"
              }`}
            >
              <FileText className="mb-2 h-7 w-7 text-blue-400" aria-hidden="true" />
              <span className="text-sm font-medium text-slate-200">
                {logFile ? logFile.name : "Click to attach game log .txt file"}
              </span>
              <span className="mt-1 text-xs text-slate-400">
                100% deterministic parser · Auto-fills player names, corps, cards, milestones &amp; attacks
              </span>
              <input
                id="log-input"
                type="file"
                accept=".txt,text/plain"
                className="sr-only"
                onChange={(e) => setLogFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
        </div>

        {screenshotPreview && (
          <div className="mt-5 overflow-hidden rounded-xl border border-slate-800 bg-black/40 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={screenshotPreview}
              alt="Uploaded Terraforming Mars standings preview"
              className="mx-auto max-h-72 rounded-lg object-contain"
            />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-500/10 p-3.5 text-sm text-red-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!screenshotFile || busy}
            onClick={handleLocalOcr}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {extractMode === "local" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Cpu className="h-4 w-4" aria-hidden="true" />
            )}
            {extractMode === "local" ? progressText || "Running local OCR..." : "Read Locally (Zero AI)"}
          </button>

          <button
            type="button"
            disabled={!screenshotFile || busy}
            onClick={handleGeminiExtract}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {extractMode === "gemini" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4 text-amber-400" aria-hidden="true" />
            )}
            {extractMode === "gemini" ? "Calling Gemini..." : "Use Gemini Vision (Reads VP Curve)"}
          </button>

          <button
            type="button"
            disabled={!screenshotFile || busy}
            onClick={handleManualEntry}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            Enter Manually
          </button>
        </div>

        <p className="mt-2.5 text-xs text-slate-400">
          <strong>Read Locally</strong> runs deterministic OCR right in your browser (no API quota or 503 errors). Attach the optional{" "}
          <code className="text-slate-300">.txt</code> log to auto-verify player names &amp; corporations.
        </p>
      </section>

      {/* Step 2: Review & Edit Extracted Data */}
      {extracted && (
        <section className="rounded-2xl border border-slate-800 bg-[#111827] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                2
              </span>
              <h2 className="text-lg font-semibold text-white">Review &amp; Confirm</h2>
              {methodBadge && (
                <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-xs text-slate-300">
                  {methodBadge}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={addEmptyPlayer}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add player row
            </button>
          </div>

          {liveWarnings.length > 0 && (
            <div
              role="alert"
              className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200"
            >
              <p className="font-semibold flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                Double-check these numbers:
              </p>
              <ul className="mt-1.5 list-disc pl-5 space-y-0.5 text-xs">
                {liveWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="winner-input" className="mb-1 block text-xs font-medium text-slate-300">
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
              <label htmlFor="gens-input" className="mb-1 block text-xs font-medium text-slate-300">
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
              <label htmlFor="played-at" className="mb-1 block text-xs font-medium text-slate-300">
                Date &amp; Time Played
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

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0c1220] px-4 py-3 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-slate-200">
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
                className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-orange-500"
              />
              <span className="font-medium">Game had Escape Velocity (Penalty column)</span>
            </label>
            <span className="text-slate-400">
              {extracted.has_penalty_column
                ? "Penalty & time taken will be recorded in metrics."
                : "No Penalty column — time taken is ignored in metrics for this game."}
            </span>
          </div>

          <div className="table-wrapper" tabIndex={0} role="region" aria-label="Editable standings">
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
                          className="w-28 rounded border border-slate-700 bg-[#0a101d] px-2 py-1 text-xs text-white"
                        />
                      </td>
                      <td>
                        <input
                          aria-label={`Player ${idx + 1} corporation`}
                          type="text"
                          value={p.corporation}
                          onChange={(e) => updatePlayer(idx, { corporation: e.target.value })}
                          className="w-32 rounded border border-slate-700 bg-[#0a101d] px-2 py-1 text-xs text-white"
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
                            className={`w-14 rounded border px-1.5 py-1 text-xs tabular-nums text-white ${
                              field === "total" && mismatch
                                ? "border-amber-500 bg-amber-950/40"
                                : "border-slate-700 bg-[#0a101d]"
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
                          className="w-14 rounded border border-slate-700 bg-[#0a101d] px-1.5 py-1 text-xs tabular-nums text-white"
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
                          className="w-16 rounded border border-slate-700 bg-[#0a101d] px-1.5 py-1 text-xs tabular-nums text-white"
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => removePlayer(idx)}
                          aria-label={`Remove ${p.name}`}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-red-500/15 hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {logSummary && (
            <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-4 text-sm text-blue-100">
              <div className="flex items-center gap-2 font-semibold text-blue-200">
                <CheckCircle2 className="h-4 w-4 text-blue-400" />
                Game Log Parsed Successfully
                {logSummary.herokuGameId && (
                  <span className="ml-auto rounded bg-blue-950/80 px-2 py-0.5 font-mono text-xs text-blue-300">
                    ID: {logSummary.herokuGameId}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-blue-200/80">
                Detected {logSummary.generations} generations · {logSummary.cardPlays.length} project
                cards played · {logSummary.milestones.length} milestones · {logSummary.awards.length}{" "}
                awards · {logSummary.attacks.length} take-that attacks.
              </p>
            </div>
          )}

          <div>
            <label htmlFor="notes-input" className="mb-1 block text-xs font-medium text-slate-300">
              Game Notes (optional)
            </label>
            <input
              id="notes-input"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Hellas map, Prelude + Colonies + Venus, WGT on"
              className="field-input"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setExtracted(null);
                setLogSummary(null);
                setMethodBadge(null);
              }}
              className="min-h-[44px] cursor-pointer rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Reset
            </button>
            <button
              type="button"
              disabled={publishing}
              onClick={handlePublish}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
            >
              {publishing ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <UploadCloud className="h-4 w-4" aria-hidden="true" />
              )}
              {publishing ? "Publishing..." : "Publish to Mars Ledger"}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
