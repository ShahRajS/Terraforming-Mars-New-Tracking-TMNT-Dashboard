import { VP_SOURCES } from "@/lib/hex-utils";

export function VPLegend({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex flex-wrap items-center gap-x-7 gap-y-3 text-ink-soft ${className}`}
      aria-label="Victory point source legend"
    >
      {VP_SOURCES.map((src) => (
        <span key={src.key} className="inline-flex items-center gap-2 text-sm sm:text-base">
          <span
            className="hex-sm"
            style={{ backgroundColor: src.color }}
            aria-hidden="true"
          />
          <span>{src.label}</span>
        </span>
      ))}
    </div>
  );
}
