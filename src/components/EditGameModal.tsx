"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent } from "react";
import { HexButton } from "@/components/HexButton";
import { TM_EXPANSIONS, TM_MAPS } from "@/lib/game-metadata";
import type { GamePlayerRow, GameRecord } from "@/lib/types";

export interface EditGameModalProps {
  game: GameRecord;
  onSaved?: () => void;
}

interface EditablePlayer {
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
  vp_by_generation: number[];
}

function toEditablePlayers(rows: GamePlayerRow[]): EditablePlayer[] {
  return rows.map((p) => ({
    player_name: p.player_name,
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
    vp_by_generation: p.vp_by_generation ?? [],
  }));
}

function computeRowTotal(p: EditablePlayer): number {
  return p.tr + p.milestones + p.awards + p.greenery + p.city + p.cards + p.escape_penalty;
}

export function EditGameModal({ game, onSaved }: EditGameModalProps) {
  const router = useRouter();
  const titleId = useId();

  const [open, setOpen] = useState(false);
  const [winnerName, setWinnerName] = useState(game.winner_name);
  const [generations, setGenerations] = useState(game.generations);
  const [notes, setNotes] = useState(game.notes ?? "");
  const [momentOfGame, setMomentOfGame] = useState(game.moment_of_game ?? "");
  const [mapName, setMapName] = useState(game.map_name ?? "");
  const [expansions, setExpansions] = useState<string[]>(game.expansions ?? []);
  const [players, setPlayers] = useState<EditablePlayer[]>(() =>
    toEditablePlayers(game.players)
  );
  const [logFile, setLogFile] = useState<File | null>(null);
  const [logText, setLogText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasPenalty = players.some((p) => p.escape_penalty !== 0);

  function resetFromGame() {
    setWinnerName(game.winner_name);
    setGenerations(game.generations);
    setNotes(game.notes ?? "");
    setMomentOfGame(game.moment_of_game ?? "");
    setMapName(game.map_name ?? "");
    setExpansions(game.expansions ?? []);
    setPlayers(toEditablePlayers(game.players));
    setLogFile(null);
    setLogText("");
    setError(null);
  }

  function handleOpen() {
    resetFromGame();
    setOpen(true);
  }

  function handleClose() {
    if (saving) return;
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, saving]);

  function updatePlayerField<K extends keyof EditablePlayer>(
    index: number,
    field: K,
    value: EditablePlayer[K]
  ) {
    setPlayers((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const next = { ...row, [field]: value };
        if (
          field === "tr" ||
          field === "milestones" ||
          field === "awards" ||
          field === "greenery" ||
          field === "city" ||
          field === "cards" ||
          field === "escape_penalty"
        ) {
          next.total = computeRowTotal(next);
        }
        return next;
      })
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const formData = new FormData();
      formData.set("winner_name", winnerName.trim());
      formData.set("generations", String(generations));
      formData.set("notes", notes.trim());
      formData.set("moment_of_game", momentOfGame.trim());
      formData.set("map_name", mapName);
      formData.set("expansions", JSON.stringify(expansions));
      formData.set("players", JSON.stringify(players));

      if (logFile) {
        formData.set("log", logFile);
      } else if (logText.trim().length > 0) {
        formData.set("logText", logText.trim());
      }

      const res = await fetch(`/api/games/${game.id}`, {
        method: "PATCH",
        body: formData,
      });

      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(payload.error ?? `Failed to save changes (HTTP ${res.status}).`);
        return;
      }

      setOpen(false);
      onSaved?.();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error while saving changes.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="inline-flex min-h-[44px] cursor-pointer items-center rounded border border-line bg-panel px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
      >
        Edit game
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded border border-line bg-panel p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
              <div>
                <h2 id={titleId} className="num m-0 text-[34px] leading-none text-ink">
                  Edit game record
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Update standings, generation count, notes, or attach a security-scanned .txt log.
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                disabled={saving}
                aria-label="Close edit modal"
                className="inline-flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded border border-line bg-oxide text-sm font-semibold text-muted transition-colors hover:border-accent hover:text-ink disabled:opacity-50"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-6">
              {error && (
                <div
                  role="alert"
                  className="rounded border border-accent bg-oxide px-4 py-3 text-sm text-[#F0A080]"
                >
                  {error}
                </div>
              )}

              {/* Metadata row */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-winner"
                    className="mb-1.5 block text-xs font-semibold tracking-wider text-muted uppercase"
                  >
                    Winner
                  </label>
                  <select
                    id="edit-winner"
                    value={winnerName}
                    onChange={(e) => setWinnerName(e.target.value)}
                    className="field-input"
                  >
                    {players.map((p) => (
                      <option key={p.player_name} value={p.player_name}>
                        {p.player_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-generations"
                    className="mb-1.5 block text-xs font-semibold tracking-wider text-muted uppercase"
                  >
                    Generations
                  </label>
                  <input
                    id="edit-generations"
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={generations}
                    onChange={(e) => setGenerations(Number.parseInt(e.target.value, 10) || 1)}
                    className="field-input tabular-nums"
                  />
                </div>
              </div>

              {/* Map, Expansions & Moment of the Game */}
              <div className="space-y-3 rounded border border-line bg-oxide p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-muted">Map:</span>
                  {TM_MAPS.map((m) => {
                    const active = mapName === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMapName(active ? "" : m)}
                        className={`min-h-[30px] cursor-pointer rounded border px-2.5 text-xs font-semibold transition-colors ${
                          active
                            ? "border-accent bg-accent text-oxide"
                            : "border-line bg-panel text-ink-soft hover:border-accent hover:text-ink"
                        }`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-muted">Expansions:</span>
                  {TM_EXPANSIONS.map((exp) => {
                    const active = expansions.includes(exp);
                    return (
                      <button
                        key={exp}
                        type="button"
                        onClick={() =>
                          setExpansions((prev) =>
                            prev.includes(exp) ? prev.filter((x) => x !== exp) : [...prev, exp]
                          )
                        }
                        className={`min-h-[30px] cursor-pointer rounded border px-2.5 text-xs font-semibold transition-colors ${
                          active
                            ? "border-accent bg-accent text-oxide"
                            : "border-line bg-panel text-ink-soft hover:border-accent hover:text-ink"
                        }`}
                      >
                        {exp}
                      </button>
                    );
                  })}
                </div>
                <div>
                  <label
                    htmlFor="edit-moment"
                    className="mb-1 block text-xs font-semibold text-muted"
                  >
                    Moment of the game
                  </label>
                  <input
                    id="edit-moment"
                    type="text"
                    maxLength={400}
                    value={momentOfGame}
                    onChange={(e) => setMomentOfGame(e.target.value)}
                    placeholder="Highlight play or turning point..."
                    className="field-input"
                  />
                </div>
              </div>

              {/* Player scores table */}
              <div className="space-y-2">
                <h3 className="num m-0 text-[24px] leading-none text-ink">Player scores</h3>
                <div className="overflow-x-auto rounded border border-line bg-oxide">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-xs text-muted">
                        <th className="px-3 py-2.5 font-semibold">Player</th>
                        <th className="px-2 py-2.5 font-semibold">Corp</th>
                        <th className="px-2 py-2.5 font-semibold" style={{ color: "var(--vp-tr)" }}>
                          TR
                        </th>
                        <th
                          className="px-2 py-2.5 font-semibold"
                          style={{ color: "var(--vp-milestones)" }}
                        >
                          M
                        </th>
                        <th
                          className="px-2 py-2.5 font-semibold"
                          style={{ color: "var(--vp-awards)" }}
                        >
                          A
                        </th>
                        <th
                          className="px-2 py-2.5 font-semibold"
                          style={{ color: "var(--vp-greenery)" }}
                        >
                          Grn
                        </th>
                        <th
                          className="px-2 py-2.5 font-semibold"
                          style={{ color: "var(--vp-city)" }}
                        >
                          City
                        </th>
                        <th
                          className="px-2 py-2.5 font-semibold"
                          style={{ color: "var(--vp-cards)" }}
                        >
                          Cards
                        </th>
                        {hasPenalty && <th className="px-2 py-2.5 font-semibold">Pen</th>}
                        <th className="px-3 py-2.5 font-semibold text-ink">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {players.map((p, idx) => (
                        <tr key={p.player_name} className="border-t border-line/70">
                          <td className="px-3 py-2 font-semibold text-ink whitespace-nowrap">
                            {p.player_name}
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="text"
                              aria-label={`${p.player_name} corporation`}
                              value={p.corporation}
                              onChange={(e) =>
                                updatePlayerField(idx, "corporation", e.target.value)
                              }
                              className="w-32 rounded border border-line bg-panel px-2 py-1.5 text-sm text-ink"
                            />
                          </td>
                          {(
                            [
                              ["tr", "TR"],
                              ["milestones", "Milestones"],
                              ["awards", "Awards"],
                              ["greenery", "Greenery"],
                              ["city", "City"],
                              ["cards", "Cards"],
                            ] as const
                          ).map(([field, label]) => (
                            <td key={field} className="px-1.5 py-2">
                              <input
                                type="number"
                                aria-label={`${p.player_name} ${label}`}
                                value={p[field]}
                                onChange={(e) =>
                                  updatePlayerField(
                                    idx,
                                    field,
                                    Number.parseInt(e.target.value, 10) || 0
                                  )
                                }
                                className="w-16 rounded border border-line bg-panel px-2 py-1.5 text-right tabular-nums text-ink"
                              />
                            </td>
                          ))}
                          {hasPenalty && (
                            <td className="px-1.5 py-2">
                              <input
                                type="number"
                                aria-label={`${p.player_name} escape penalty`}
                                value={p.escape_penalty}
                                onChange={(e) =>
                                  updatePlayerField(
                                    idx,
                                    "escape_penalty",
                                    Number.parseInt(e.target.value, 10) || 0
                                  )
                                }
                                className="w-16 rounded border border-line bg-panel px-2 py-1.5 text-right tabular-nums text-ink"
                              />
                            </td>
                          )}
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              aria-label={`${p.player_name} total VP`}
                              value={p.total}
                              onChange={(e) =>
                                updatePlayerField(
                                  idx,
                                  "total",
                                  Number.parseInt(e.target.value, 10) || 0
                                )
                              }
                              className="num w-20 rounded border border-line bg-panel px-2 py-1.5 text-right text-lg text-ink"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label
                  htmlFor="edit-notes"
                  className="mb-1.5 block text-xs font-semibold tracking-wider text-muted uppercase"
                >
                  Notes
                </label>
                <textarea
                  id="edit-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional match notes, expansions, or memorable plays..."
                  className="field-input resize-y"
                />
              </div>

              {/* Retroactive .txt game log upload */}
              <div className="space-y-3 rounded border border-line bg-oxide p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="num m-0 text-[22px] leading-none text-ink">
                      {game.log_url ? "Replace .txt game log" : "Attach .txt game log"}
                    </h3>
                    <p className="mt-1 text-xs text-muted">
                      Every uploaded or pasted log is security-scanned before parsing and storage.
                    </p>
                  </div>
                  {game.log_url && (
                    <span className="rounded border border-line bg-panel px-2.5 py-1 text-xs font-semibold text-muted">
                      Log currently attached
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <input
                    id="edit-log-file"
                    type="file"
                    accept=".txt,text/plain"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      setLogFile(file);
                      if (file) setLogText("");
                    }}
                    className="text-sm text-ink-soft file:mr-3 file:cursor-pointer file:rounded file:border file:border-line file:bg-panel file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink hover:file:border-accent"
                  />
                  {logFile && (
                    <button
                      type="button"
                      onClick={() => setLogFile(null)}
                      className="cursor-pointer text-xs font-semibold text-accent hover:underline"
                    >
                      Clear file
                    </button>
                  )}
                </div>

                {!logFile && (
                  <div>
                    <label
                      htmlFor="edit-log-text"
                      className="mb-1 block text-xs font-semibold text-muted"
                    >
                      Or paste raw .txt log text
                    </label>
                    <textarea
                      id="edit-log-text"
                      rows={3}
                      value={logText}
                      onChange={(e) => setLogText(e.target.value)}
                      placeholder="Generation 1&#10;First player this generation is..."
                      className="field-input font-mono text-xs"
                    />
                  </div>
                )}
              </div>

              {/* Footer actions */}
              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={saving}
                  className="inline-flex min-h-[44px] cursor-pointer items-center rounded border border-line bg-oxide px-4 py-2 text-sm font-semibold text-ink-soft transition-colors hover:border-accent hover:text-ink disabled:opacity-50"
                >
                  Cancel
                </button>
                <HexButton type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save changes"}
                </HexButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
