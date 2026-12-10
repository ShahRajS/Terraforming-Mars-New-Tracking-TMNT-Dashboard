import { useId } from "react";

export function HexMesh() {
  const patternId = useId();
  return (
    <svg
      aria-hidden="true"
      width="100%"
      height="100%"
      className="pointer-events-none absolute inset-0 opacity-[0.13]"
    >
      <defs>
        <pattern
          id={patternId}
          width="60"
          height="104"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M30 0 60 17 60 52 30 69 0 52 0 17Z M0 69 0 104 M60 69 60 104 M30 69 30 86 0 104 M30 86 60 104"
            fill="none"
            stroke="var(--accent-dust)"
            strokeWidth="1.5"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}
