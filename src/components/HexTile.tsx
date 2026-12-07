import type { ReactNode } from "react";

export type HexTone = "mars" | "ocean" | "greenery" | "city" | "gold";

const TONE_STYLES: Record<
  HexTone,
  { rim: string; bg: string; valueText: string; iconText: string }
> = {
  mars: {
    rim: "bg-gradient-to-b from-orange-400/80 via-orange-600/60 to-red-900/70",
    bg: "bg-gradient-to-b from-[#1e1514] via-[#15131c] to-[#0f1320]",
    valueText: "text-orange-300",
    iconText: "text-orange-400",
  },
  ocean: {
    rim: "bg-gradient-to-b from-sky-400/80 via-blue-600/60 to-indigo-900/70",
    bg: "bg-gradient-to-b from-[#101c2d] via-[#111827] to-[#0c1322]",
    valueText: "text-sky-300",
    iconText: "text-sky-400",
  },
  greenery: {
    rim: "bg-gradient-to-b from-emerald-400/80 via-emerald-600/60 to-teal-950/70",
    bg: "bg-gradient-to-b from-[#10231e] via-[#111b22] to-[#0c141d]",
    valueText: "text-emerald-300",
    iconText: "text-emerald-400",
  },
  city: {
    rim: "bg-gradient-to-b from-slate-300/75 via-slate-500/55 to-slate-800/80",
    bg: "bg-gradient-to-b from-[#1a2232] via-[#131a29] to-[#0d1220]",
    valueText: "text-slate-100",
    iconText: "text-slate-300",
  },
  gold: {
    rim: "bg-gradient-to-b from-amber-300/85 via-amber-500/65 to-orange-900/75",
    bg: "bg-gradient-to-b from-[#231b11] via-[#17161e] to-[#0f131f]",
    valueText: "text-amber-300",
    iconText: "text-amber-400",
  },
};

interface HexStatTileProps {
  tone: HexTone;
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: ReactNode;
  size?: "md" | "sm";
}

export function HexStatTile({
  tone,
  label,
  value,
  sublabel,
  icon,
  size = "md",
}: HexStatTileProps) {
  const s = TONE_STYLES[tone];
  const dims =
    size === "sm"
      ? "h-[168px] w-[156px]"
      : "h-[196px] w-[184px] sm:h-[208px] sm:w-[194px]";

  return (
    <div
      className={`hex-frame ${s.rim} ${dims} mx-auto drop-shadow-[0_10px_22px_rgba(0,0,0,0.45)]`}
    >
      <div
        className={`hex-inner ${s.bg} flex flex-col items-center justify-center px-5 py-6 text-center`}
      >
        {icon && <div className={`mb-1.5 ${s.iconText}`}>{icon}</div>}
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300/90 leading-tight">
          {label}
        </span>
        <span
          className={`mt-1 font-mono ${
            size === "sm" ? "text-2xl" : "text-3xl"
          } font-bold tabular-nums leading-none ${s.valueText}`}
        >
          {value}
        </span>
        {sublabel && (
          <span className="mt-1.5 max-w-[130px] truncate text-[11px] text-slate-400">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}

export function HexToken({
  tone,
  value,
  unit,
}: {
  tone: HexTone;
  value: string | number;
  unit?: string;
}) {
  const s = TONE_STYLES[tone];
  return (
    <div className={`hex-frame ${s.rim} h-16 w-14 shrink-0`}>
      <div className={`hex-inner ${s.bg} flex flex-col items-center justify-center text-center`}>
        <span className={`font-mono text-base font-bold leading-none tabular-nums ${s.valueText}`}>
          {value}
        </span>
        {unit && (
          <span className="mt-0.5 text-[9px] font-medium uppercase tracking-wider text-slate-400">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}
