import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as herokuImportPost } from "@/app/api/heroku-import/route";
import { extractVpCurveFromCanvas, mapPixelsToVpValues } from "@/lib/vp-curve-ocr";

describe("mapPixelsToVpValues", () => {
  it("maps Y pixel coordinates linearly from yBottom (minVp) to yTop (maxVp)", () => {
    const result = mapPixelsToVpValues([200, 175, 150, 125, 100], {
      yTop: 100,
      yBottom: 200,
      minVp: 0,
      maxVp: 100,
    });
    expect(result).toEqual([0, 25, 50, 75, 100]);
  });

  it("linearly interpolates interior null gaps and carries leading/trailing nulls", () => {
    const result = mapPixelsToVpValues([null, 180, null, 140, 100, null], {
      yTop: 100,
      yBottom: 200,
      minVp: 0,
      maxVp: 100,
    });
    expect(result).toEqual([20, 20, 40, 60, 100, 100]);
  });

  it("clamps out-of-bounds pixels and anchors final generation to finalTotal", () => {
    const result = mapPixelsToVpValues([230, 150, 80], {
      yTop: 100,
      yBottom: 200,
      minVp: 0,
      maxVp: 80,
      finalTotal: 84,
    });
    expect(result).toEqual([0, 40, 84]);
  });

  it("returns empty array for empty, all-null, or invalid plot bounds", () => {
    expect(
      mapPixelsToVpValues([], { yTop: 10, yBottom: 100, maxVp: 100 })
    ).toEqual([]);
    expect(
      mapPixelsToVpValues([null, null, null], { yTop: 10, yBottom: 100, maxVp: 100 })
    ).toEqual([]);
    expect(
      mapPixelsToVpValues([50, 40], { yTop: 100, yBottom: 100, maxVp: 100 })
    ).toEqual([]);
    expect(
      mapPixelsToVpValues([50, 40], { yTop: 120, yBottom: 100, maxVp: 100 })
    ).toEqual([]);
  });
});

describe("extractVpCurveFromCanvas", () => {
  it("extracts monotonic per-generation VP curves from a synthetic chart canvas", () => {
    const width = 400;
    const height = 400;
    const rgba = new Uint8ClampedArray(width * height * 4);

    // Fill dark chart background
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = 28;
      rgba[i + 1] = 28;
      rgba[i + 2] = 28;
      rgba[i + 3] = 255;
    }

    const drawPixel = (x: number, y: number, r: number, g: number, b: number) => {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const px = x + dx;
          const py = y + dy;
          if (px < 0 || px >= width || py < 0 || py >= height) continue;
          const idx = (py * width + px) * 4;
          rgba[idx] = r;
          rgba[idx + 1] = g;
          rgba[idx + 2] = b;
          rgba[idx + 3] = 255;
        }
      }
    };

    // Plot area inside bottom half (y: 230..350, x: 60..340) across 5 generations
    const generations = 5;
    const redYs = [330, 310, 290, 260, 230];
    const blueYs = [350, 335, 320, 305, 290];

    for (let g = 0; g < generations; g++) {
      const x = Math.round(60 + (g / (generations - 1)) * (340 - 60));
      drawPixel(x, redYs[g], 220, 50, 45);
      drawPixel(x, blueYs[g], 50, 120, 230);
    }

    const mockCtx = {
      getImageData: (sx: number, sy: number, sw: number, sh: number) => {
        const out = new Uint8ClampedArray(sw * sh * 4);
        for (let y = 0; y < sh; y++) {
          for (let x = 0; x < sw; x++) {
            const srcIdx = ((sy + y) * width + (sx + x)) * 4;
            const dstIdx = (y * sw + x) * 4;
            out[dstIdx] = rgba[srcIdx];
            out[dstIdx + 1] = rgba[srcIdx + 1];
            out[dstIdx + 2] = rgba[srcIdx + 2];
            out[dstIdx + 3] = rgba[srcIdx + 3];
          }
        }
        return { data: out, width: sw, height: sh };
      },
    } as unknown as CanvasRenderingContext2D;

    const curves = extractVpCurveFromCanvas(
      mockCtx,
      width,
      height,
      generations,
      [
        { r: 220, g: 50, b: 45 },
        { r: 50, g: 120, b: 230 },
      ],
      [90, 50]
    );

    expect(curves).toHaveLength(2);
    expect(curves[0]).toHaveLength(generations);
    expect(curves[1]).toHaveLength(generations);
    // Final generation anchored to finalTotals
    expect(curves[0][generations - 1]).toBe(90);
    expect(curves[1][generations - 1]).toBe(50);
    // Red curve strictly increasing across generations
    for (let i = 1; i < generations; i++) {
      expect(curves[0][i]).toBeGreaterThanOrEqual(curves[0][i - 1]);
      expect(curves[1][i]).toBeGreaterThanOrEqual(curves[1][i - 1]);
    }
  });
});

describe("Heroku game import validation & mapping", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function callImport(body: unknown) {
    const req = new Request("http://localhost/api/heroku-import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return herokuImportPost(req);
  }

  it("rejects SSRF domains, path traversal, and malformed game IDs", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const badInputs = [
      "",
      "short",
      "a".repeat(25),
      "../../etc/passwd",
      "g12345678&admin=true",
      "https://evil.example/api/game?id=g1234567890ab",
      "http://127.0.0.1:8080/api/game?id=g1234567890ab",
      "https://terraforming-mars.herokuapp.com/game?id=g1234567890ab",
      "https://terraforming-mars.herokuapp.com/the-end",
      "https://terraforming-mars.herokuapp.com/the-end?id=bad!id",
    ];

    for (const input of badInputs) {
      const res = await callImport({ input });
      expect(res.status).toBe(400);
    }

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("accepts a valid /the-end?id=p... Heroku URL, fetches /api/player, and maps ExtractedGame + VP curve", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          game: {
            id: "g4f8a1c92b0e1",
            phase: "end",
            generation: 11,
          },
          players: [
            {
              name: "Alice",
              corporation: "Ecoline",
              victoryPointsBreakdown: {
                terraformRating: 45,
                milestones: 5,
                awards: 5,
                greenery: 12,
                city: 8,
                victoryPoints: 15,
                escapeVelocity: 0,
                total: 90,
              },
              victoryPointsByGeneration: [20, 24, 29, 36, 44, 52, 60, 68, 76, 84, 90],
              megaCredits: 34,
              actionsTakenThisGame: 68,
            },
            {
              name: "Bob",
              corporation: "CrediCor",
              victoryPointsBreakdown: {
                terraformRating: 38,
                milestones: 0,
                awards: 2,
                greenery: 5,
                city: 6,
                victoryPoints: 20,
                escapeVelocity: 0,
                total: 71,
              },
              victoryPointsByGeneration: [20, 22, 26, 30, 35, 41, 47, 53, 59, 65, 71],
              megaCredits: 19,
              actionsTakenThisGame: 62,
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await callImport({
      input: "https://terraforming-mars.herokuapp.com/the-end?id=p969c38eb669b",
    });

    expect(res.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://terraforming-mars.herokuapp.com/api/player?id=p969c38eb669b",
      expect.objectContaining({ method: "GET", redirect: "error" })
    );

    const data = (await res.json()) as {
      herokuGameId: string;
      partial: boolean;
      game: {
        winner: string;
        generations: number;
        players: Array<{ name: string; total: number; vp_by_generation: number[] }>;
      };
    };
    expect(data.herokuGameId).toBe("g4f8a1c92b0e1");
    expect(data.partial).toBe(false);
    expect(data.game.winner).toBe("Alice");
    expect(data.game.generations).toBe(11);
    expect(data.game.players).toHaveLength(2);
    expect(data.game.players[0].total).toBe(90);
    expect(data.game.players[0].vp_by_generation).toHaveLength(11);
  });

  it("returns a clear 404/410 error when the game is purged from Heroku memory", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("Not found", { status: 404 }));

    const res = await callImport({ input: "g4f8a1c92b0e1" });
    expect(res.status).toBe(404);

    const data = (await res.json()) as { error: string };
    expect(data.error).toMatch(/memory|expired|screenshot/i);
  });
});
