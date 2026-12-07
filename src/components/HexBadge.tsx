export function HexBadge({ rank }: { rank: number }) {
  const bg =
    rank === 1
      ? "var(--vp-milestones)"
      : rank === 2
      ? "var(--vp-city)"
      : "var(--vp-neutral)";

  return (
    <span
      className="hex-sm num text-[18px] leading-none text-oxide"
      style={{ backgroundColor: bg }}
      aria-label={`Rank ${rank}`}
    >
      {rank}
    </span>
  );
}
