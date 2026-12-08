import Link from "next/link";
import { useId, type CSSProperties } from "react";
import {
  buildClusterAriaLabel,
  computeVpHexCounts,
  layoutHexCluster,
  type VpBreakdown,
} from "@/lib/hex-utils";
import { VPLegend } from "./VPLegend";

export interface HexClusterPlayer {
  name: string;
  corporation?: string;
  totalVp: number;
  vp: VpBreakdown;
  href?: string;
}

function SingleHexCluster({
  player,
  decorative = false,
}: {
  player: HexClusterPlayer;
  decorative?: boolean;
}) {
  const polyId = useId();
  const counts = computeVpHexCounts(player.vp);
  const layout = layoutHexCluster(counts);
  const displayVp = Number.isInteger(player.totalVp)
    ? String(player.totalVp)
    : player.totalVp.toFixed(1);
  const ariaLabel = buildClusterAriaLabel(player.name, displayVp, counts);
  const profileHref = player.href ?? `/players/${encodeURIComponent(player.name)}`;

  return (
    <figure className="m-0 w-[220px] shrink-0">
      <svg
        viewBox={`0 0 ${layout.viewBoxWidth} ${layout.viewBoxHeight}`}
        width={220}
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : ariaLabel}
        aria-hidden={decorative ? true : undefined}
        className="block h-auto w-[220px]"
      >
        <defs>
          <polygon
            id={polyId}
            points="0,-20.5 17.75,-10.25 17.75,10.25 0,20.5 -17.75,10.25 -17.75,-10.25"
          />
        </defs>
        {layout.hexes.map((hex, idx) => (
          <use key={idx} href={`#${polyId}`} x={hex.x} y={hex.y} fill={hex.color} />
        ))}
      </svg>
      <figcaption className="mt-3">
        <div className="flex items-baseline gap-2">
          <span className="num text-[40px] leading-none text-ink">{displayVp}</span>
          <Link
            href={profileHref}
            tabIndex={decorative ? -1 : undefined}
            className="font-semibold text-ink transition-colors hover:text-accent"
          >
            {player.name}
          </Link>
        </div>
        {player.corporation && (
          <div className="mt-0.5 text-sm text-muted">{player.corporation}</div>
        )}
      </figcaption>
    </figure>
  );
}

export function HexClusterChart({
  players,
  showLegend = false,
  marquee = false,
  className = "",
}: {
  players: HexClusterPlayer[];
  showLegend?: boolean;
  marquee?: boolean;
  className?: string;
}) {
  if (players.length === 0) return null;

  const useMarquee = marquee && players.length > 1;
  const scrollable = !useMarquee && players.length > 3;
  const marqueeStyle = {
    "--marquee-duration": `${Math.max(18, players.length * 7)}s`,
  } as CSSProperties;

  return (
    <div className={className}>
      {useMarquee ? (
        <div
          className="hex-marquee-viewport pb-2"
          role="region"
          aria-label="Player victory point hex clusters"
        >
          <div className="hex-marquee-track" style={marqueeStyle}>
            <div className="flex shrink-0 items-end gap-8 pr-8">
              {players.map((player) => (
                <SingleHexCluster key={`a-${player.name}`} player={player} />
              ))}
            </div>
            <div
              className="hex-marquee-duplicate flex shrink-0 items-end gap-8 pr-8"
              aria-hidden="true"
            >
              {players.map((player) => (
                <SingleHexCluster key={`b-${player.name}`} player={player} decorative />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div
          className={
            scrollable
              ? "flex items-end gap-8 overflow-x-auto pb-2"
              : "flex flex-wrap items-end justify-center gap-8"
          }
          tabIndex={scrollable ? 0 : undefined}
          role={scrollable ? "region" : undefined}
          aria-label={scrollable ? "Player victory point hex clusters" : undefined}
        >
          {players.map((player) => (
            <SingleHexCluster key={player.name} player={player} />
          ))}
        </div>
      )}
      {showLegend && <VPLegend className="mt-8" />}
    </div>
  );
}
