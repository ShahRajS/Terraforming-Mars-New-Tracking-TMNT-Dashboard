import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mars Ledger — Terraforming Mars Stats",
    short_name: "Mars Ledger",
    description:
      "Track Terraforming Mars games, Elo ratings, hexagonal VP breakdowns, corporation synergy, and match logs.",
    start_url: "/",
    display: "standalone",
    background_color: "#1B100E",
    theme_color: "#1B100E",
    orientation: "portrait-primary",
    categories: ["games", "entertainment", "utilities"],
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
