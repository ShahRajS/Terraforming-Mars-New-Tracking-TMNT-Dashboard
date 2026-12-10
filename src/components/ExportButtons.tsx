"use client";

import { Check, Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { LeaderboardEntry } from "@/lib/analytics";
import {
  downloadBlob,
  gamesToCsv,
  gamesToJson,
  leaderboardToCsv,
  leaderboardToJson,
} from "@/lib/export-utils";
import type { GameRecord } from "@/lib/types";

export type ExportButtonsProps =
  | {
      kind: "games";
      games: GameRecord[];
      filenamePrefix?: string;
      className?: string;
    }
  | {
      kind: "leaderboard";
      entries: LeaderboardEntry[];
      filenamePrefix?: string;
      className?: string;
    };

function todayStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ExportButtons(props: ExportButtonsProps) {
  const [recentFormat, setRecentFormat] = useState<"csv" | "json" | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const isEmpty =
    props.kind === "games"
      ? props.games.length === 0
      : props.entries.length === 0;

  const prefix =
    props.filenamePrefix ??
    (props.kind === "games"
      ? "mars-ledger-games"
      : "mars-ledger-leaderboard");

  const datasetLabel = props.kind === "games" ? "games" : "leaderboard";

  function flashExported(format: "csv" | "json") {
    setRecentFormat(format);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setRecentFormat(null);
    }, 1800);
  }

  function handleExportCsv() {
    if (isEmpty) return;
    const csv =
      props.kind === "games"
        ? gamesToCsv(props.games)
        : leaderboardToCsv(props.entries);
    downloadBlob(
      `${prefix}-${todayStamp()}.csv`,
      csv,
      "text/csv;charset=utf-8;"
    );
    flashExported("csv");
  }

  function handleExportJson() {
    if (isEmpty) return;
    const json =
      props.kind === "games"
        ? gamesToJson(props.games)
        : leaderboardToJson(props.entries);
    downloadBlob(
      `${prefix}-${todayStamp()}.json`,
      json,
      "application/json;charset=utf-8;"
    );
    flashExported("json");
  }

  const buttonClass =
    "inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded border border-line bg-panel px-3.5 py-2 text-sm font-semibold text-ink-soft transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-line disabled:hover:text-ink-soft";

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-2 ${props.className ?? ""}`}
      role="group"
      aria-label={`Export ${datasetLabel}`}
    >
      <button
        type="button"
        onClick={handleExportCsv}
        disabled={isEmpty}
        aria-label={`Export ${datasetLabel} as CSV`}
        className={buttonClass}
      >
        {recentFormat === "csv" ? (
          <Check className="h-4 w-4 text-accent" aria-hidden="true" />
        ) : (
          <Download className="h-4 w-4" aria-hidden="true" />
        )}
        <span>{recentFormat === "csv" ? "CSV exported" : "Export CSV"}</span>
      </button>

      <button
        type="button"
        onClick={handleExportJson}
        disabled={isEmpty}
        aria-label={`Export ${datasetLabel} as JSON`}
        className={buttonClass}
      >
        {recentFormat === "json" ? (
          <Check className="h-4 w-4 text-accent" aria-hidden="true" />
        ) : (
          <Download className="h-4 w-4" aria-hidden="true" />
        )}
        <span>{recentFormat === "json" ? "JSON exported" : "Export JSON"}</span>
      </button>
    </div>
  );
}
