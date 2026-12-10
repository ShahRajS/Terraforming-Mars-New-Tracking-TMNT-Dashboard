"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";

export interface ShareGamePlayerSummary {
  player_name: string;
  corporation: string;
  total: number;
  placement: number;
}

export interface ShareGameButtonProps {
  gameId: string;
  winnerName: string;
  generations: number;
  players?: ShareGamePlayerSummary[];
  className?: string;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ShareGameButton({
  gameId,
  winnerName,
  generations,
  players,
  className = "",
}: ShareGameButtonProps) {
  const [copiedMode, setCopiedMode] = useState<"url" | "summary" | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const flashCopied = useCallback((mode: "url" | "summary") => {
    setCopiedMode(mode);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopiedMode(null), 2200);
  }, []);

  const getGameUrl = useCallback(() => {
    if (typeof window !== "undefined") {
      return `${window.location.origin}/games/${encodeURIComponent(gameId)}`;
    }
    return `/games/${encodeURIComponent(gameId)}`;
  }, [gameId]);

  const handleCopyLink = useCallback(async () => {
    const ok = await copyTextToClipboard(getGameUrl());
    if (ok) flashCopied("url");
  }, [flashCopied, getGameUrl]);

  const handleCopySummary = useCallback(async () => {
    const genLabel = generations === 1 ? "generation" : "generations";
    const lines: string[] = [
      `Mars Ledger — ${winnerName} won in ${generations} ${genLabel}`,
    ];
    if (players && players.length > 0) {
      const sorted = [...players].sort((a, b) => a.placement - b.placement);
      for (const p of sorted) {
        const corp = p.corporation ? ` (${p.corporation})` : "";
        lines.push(`${p.placement}. ${p.player_name}${corp}: ${p.total} VP`);
      }
    }
    lines.push(getGameUrl());

    const ok = await copyTextToClipboard(lines.join("\n"));
    if (ok) flashCopied("summary");
  }, [flashCopied, generations, getGameUrl, players, winnerName]);

  return (
    <div className={`inline-flex flex-wrap items-center gap-2 ${className}`}>
      <button
        type="button"
        onClick={handleCopyLink}
        className="inline-flex min-h-[44px] items-center gap-2 rounded border border-line bg-panel px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
        aria-live="polite"
      >
        {copiedMode === "url" ? (
          <>
            <Check className="h-4 w-4 text-vp-greenery" aria-hidden="true" />
            <span>Link copied</span>
          </>
        ) : (
          <>
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>Share game</span>
          </>
        )}
      </button>

      <button
        type="button"
        onClick={handleCopySummary}
        className="inline-flex min-h-[44px] items-center gap-2 rounded border border-line bg-oxide px-3.5 py-2 text-sm font-semibold text-ink-soft transition-colors hover:border-accent hover:text-ink"
        title="Copy standings text summary and link"
        aria-live="polite"
      >
        {copiedMode === "summary" ? (
          <>
            <Check className="h-4 w-4 text-vp-greenery" aria-hidden="true" />
            <span>Summary copied</span>
          </>
        ) : (
          <>
            <Copy className="h-4 w-4" aria-hidden="true" />
            <span>Copy summary</span>
          </>
        )}
      </button>
    </div>
  );
}
