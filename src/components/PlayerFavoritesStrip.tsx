import { Building2, Layers } from "lucide-react";

export interface PlayerFavoritesStripProps {
  favoriteColor?: string | null;
  favoriteCard?: string | null;
  favoriteCorporation?: string | null;
  className?: string;
}

interface ColorSwatchSpec {
  fill: string;
  border: string;
}

const TM_COLOR_SWATCHES: Record<string, ColorSwatchSpec> = {
  red: { fill: "#D94B3D", border: "#F07B6F" },
  blue: { fill: "#4A86E8", border: "#7FA9F0" },
  green: { fill: "#5DB97E", border: "#8CD3A5" },
  yellow: { fill: "#F0D060", border: "#F7E294" },
  black: { fill: "#231E1D", border: "#7A675D" },
  purple: { fill: "#9B6BE8", border: "#BE9AF2" },
  orange: { fill: "#E0693A", border: "#EE9470" },
  pink: { fill: "#E87AA4", border: "#F3A6C3" },
  bronze: { fill: "#B87A4B", border: "#D5A179" },
};

const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function resolveColorSwatch(color: string): ColorSwatchSpec {
  const key = color.trim().toLowerCase();
  if (TM_COLOR_SWATCHES[key]) {
    return TM_COLOR_SWATCHES[key];
  }
  if (HEX_COLOR_RE.test(key)) {
    return { fill: key, border: "#F1E2CF" };
  }
  return { fill: "#E0693A", border: "#F1E2CF" };
}

export function PlayerFavoritesStrip({
  favoriteColor,
  favoriteCard,
  favoriteCorporation,
  className,
}: PlayerFavoritesStripProps) {
  const color = favoriteColor?.trim() || null;
  const card = favoriteCard?.trim() || null;
  const corporation = favoriteCorporation?.trim() || null;

  if (!color && !card && !corporation) {
    return null;
  }

  const swatch = color ? resolveColorSwatch(color) : null;

  return (
    <section
      aria-label="Player favorites"
      className={`flex flex-wrap items-center gap-3 ${className ?? ""}`}
    >
      {color && swatch && (
        <div className="inline-flex items-center gap-2.5 rounded border border-line bg-panel px-3.5 py-2">
          <span
            aria-hidden="true"
            className="inline-block h-4 w-3.5 shrink-0"
            style={{
              backgroundColor: swatch.fill,
              boxShadow: `inset 0 0 0 1px ${swatch.border}`,
              clipPath:
                "polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)",
            }}
          />
          <div className="flex items-baseline gap-2">
            <span className="text-xs font-semibold tracking-wide text-muted uppercase">
              Favorite Color
            </span>
            <span className="text-sm font-semibold text-ink">{color}</span>
          </div>
        </div>
      )}

      {card && (
        <div className="inline-flex items-center gap-2.5 rounded border border-line bg-panel px-3.5 py-2">
          <Layers className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <div className="flex items-baseline gap-2">
            <span className="text-xs font-semibold tracking-wide text-muted uppercase">
              Favorite Card
            </span>
            <span className="text-sm font-semibold text-ink">{card}</span>
          </div>
        </div>
      )}

      {corporation && (
        <div className="inline-flex items-center gap-2.5 rounded border border-line bg-panel px-3.5 py-2">
          <Building2
            className="h-4 w-4 shrink-0 text-accent"
            aria-hidden="true"
          />
          <div className="flex items-baseline gap-2">
            <span className="text-xs font-semibold tracking-wide text-muted uppercase">
              Favorite Corp
            </span>
            <span className="text-sm font-semibold text-ink">
              {corporation}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
