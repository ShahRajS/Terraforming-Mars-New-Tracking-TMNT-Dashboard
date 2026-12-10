export interface AccentColorOption {
  id: string;
  label: string;
  /** Exact swatch fill matching the terraforming-mars.herokuapp.com color picker */
  swatch: string;
  /** Accessible accent color on dark oxide (#1B100E) with #1B100E text contrast */
  accent: string;
  hover: string;
  /** Tinted border & divider color harmonized with the dark oxide/panel surfaces */
  line: string;
  glowSoft: string;
  glowStrong: string;
}

export const DEFAULT_ACCENT: AccentColorOption = {
  id: "default",
  label: "Default (Rusty Orange)",
  swatch: "#E0693A",
  accent: "#E0693A",
  hover: "#EA7A4E",
  line: "#4A2C24",
  glowSoft: "rgba(224, 105, 58, 0.35)",
  glowStrong: "rgba(224, 105, 58, 0.85)",
};

/**
 * The 10 official terraforming-mars.herokuapp.com player colors, in picker order.
 */
export const TM_ACCENT_COLORS: readonly AccentColorOption[] = [
  {
    id: "Red",
    label: "Red",
    swatch: "#9E1404",
    accent: "#E04838",
    hover: "#EA5D4E",
    line: "#542420",
    glowSoft: "rgba(224, 72, 56, 0.35)",
    glowStrong: "rgba(224, 72, 56, 0.85)",
  },
  {
    id: "Green",
    label: "Green",
    swatch: "#089B08",
    accent: "#38C252",
    hover: "#4FD067",
    line: "#1F4A2B",
    glowSoft: "rgba(56, 194, 82, 0.35)",
    glowStrong: "rgba(56, 194, 82, 0.85)",
  },
  {
    id: "Yellow",
    label: "Yellow",
    swatch: "#AAAA04",
    accent: "#D4CA28",
    hover: "#E0D742",
    line: "#4E481A",
    glowSoft: "rgba(212, 202, 40, 0.35)",
    glowStrong: "rgba(212, 202, 40, 0.85)",
  },
  {
    id: "Blue",
    label: "Blue",
    swatch: "#0066FF",
    accent: "#4A90FF",
    hover: "#66A3FF",
    line: "#223D68",
    glowSoft: "rgba(74, 144, 255, 0.35)",
    glowStrong: "rgba(74, 144, 255, 0.85)",
  },
  {
    id: "Black",
    label: "Gray / Black",
    swatch: "#AEAEAE",
    accent: "#BDBDBD",
    hover: "#CFCFCF",
    line: "#4A4746",
    glowSoft: "rgba(189, 189, 189, 0.32)",
    glowStrong: "rgba(189, 189, 189, 0.8)",
  },
  {
    id: "Purple",
    label: "Purple",
    swatch: "#8E04FF",
    accent: "#B066FF",
    hover: "#C082FF",
    line: "#422663",
    glowSoft: "rgba(176, 102, 255, 0.35)",
    glowStrong: "rgba(176, 102, 255, 0.85)",
  },
  {
    id: "Orange",
    label: "Orange",
    swatch: "#E86E04",
    accent: "#F28024",
    hover: "#F69342",
    line: "#543218",
    glowSoft: "rgba(242, 128, 36, 0.35)",
    glowStrong: "rgba(242, 128, 36, 0.85)",
  },
  {
    id: "Pink",
    label: "Pink",
    swatch: "#F574B8",
    accent: "#F67EC0",
    hover: "#F896CC",
    line: "#592642",
    glowSoft: "rgba(246, 126, 192, 0.35)",
    glowStrong: "rgba(246, 126, 192, 0.85)",
  },
  {
    id: "Teal",
    label: "Teal",
    swatch: "#16C6B4",
    accent: "#28D4C2",
    hover: "#44DFCF",
    line: "#1B4D48",
    glowSoft: "rgba(40, 212, 194, 0.35)",
    glowStrong: "rgba(40, 212, 194, 0.85)",
  },
  {
    id: "Ice",
    label: "Ice",
    swatch: "#D0E5F8",
    accent: "#D2E6F9",
    hover: "#E2F0FC",
    line: "#334A5E",
    glowSoft: "rgba(210, 230, 249, 0.35)",
    glowStrong: "rgba(210, 230, 249, 0.85)",
  },
] as const;

export function resolveAccentTheme(favoriteColor?: string | null): AccentColorOption {
  if (!favoriteColor) return DEFAULT_ACCENT;
  const key = favoriteColor.trim().toLowerCase();
  if (!key || key === "default") return DEFAULT_ACCENT;
  if (key === "gray" || key === "grey" || key === "silver") {
    return TM_ACCENT_COLORS.find((c) => c.id === "Black") ?? DEFAULT_ACCENT;
  }
  if (key === "bronze" || key === "turquoise" || key === "cyan") {
    return TM_ACCENT_COLORS.find((c) => c.id === "Teal") ?? DEFAULT_ACCENT;
  }
  if (key === "white" || key === "light blue") {
    return TM_ACCENT_COLORS.find((c) => c.id === "Ice") ?? DEFAULT_ACCENT;
  }
  return (
    TM_ACCENT_COLORS.find(
      (c) => c.id.toLowerCase() === key || c.label.toLowerCase() === key
    ) ?? DEFAULT_ACCENT
  );
}
