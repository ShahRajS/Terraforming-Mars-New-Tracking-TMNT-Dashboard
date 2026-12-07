import { describe, expect, it } from "vitest";
import {
  buildClusterAriaLabel,
  computeVpHexCounts,
  layoutHexCluster,
} from "@/lib/hex-utils";

describe("HexClusterChart hex-count and layout logic", () => {
  it("converts 104 VP (TR 55, M 15, A 5, Green 5, City 5, Cards 19) to 11, 3, 1, 1, 1, 4 (21 hexes)", () => {
    const counts = computeVpHexCounts({
      tr: 55,
      milestones: 15,
      awards: 5,
      greenery: 5,
      city: 5,
      cards: 19,
    });

    expect(counts.totalVp).toBe(104);
    expect(counts.totalHexes).toBe(21);
    expect(counts.tr).toBe(11);
    expect(counts.milestones).toBe(3);
    expect(counts.awards).toBe(1);
    expect(counts.greenery).toBe(1);
    expect(counts.city).toBe(1);
    expect(counts.cards).toBe(4);

    const layout = layoutHexCluster(counts);
    expect(layout.hexes).toHaveLength(21);
    expect(layout.rows).toBe(5);
    expect(layout.viewBoxHeight).toBe(190);
    // Bottom row has 5 hexes (all TR), second row has 4 hexes offset by half a step (19.05)
    expect(layout.hexes[0]).toMatchObject({ x: 24, y: 160, source: "tr" });
    expect(layout.hexes[5]).toMatchObject({ x: 43.05, y: 127, source: "tr" });
    // Top hexes are cards
    expect(layout.hexes[20].source).toBe("cards");

    const label = buildClusterAriaLabel("Yeongbok", 104, counts);
    expect(label).toBe(
      "Yeongbok: 104 VP. 11 TR, 3 milestones, 1 award, 1 greenery, 1 city, 4 cards"
    );
  });

  it("handles missing or zero VP sources gracefully", () => {
    const counts = computeVpHexCounts({ tr: 40, awards: 5, greenery: 7, city: 11, cards: 24 });
    expect(counts.totalVp).toBe(87);
    expect(counts.totalHexes).toBe(17);
    expect(counts.milestones).toBe(0);
    expect(
      counts.tr + counts.milestones + counts.awards + counts.greenery + counts.city + counts.cards
    ).toBe(17);

    const empty = computeVpHexCounts({});
    expect(empty.totalHexes).toBe(0);
    expect(layoutHexCluster(empty).hexes).toHaveLength(0);
  });
});
