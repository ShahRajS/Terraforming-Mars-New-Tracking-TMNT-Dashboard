import { ImageResponse } from "next/og";
import { fetchGameById } from "@/lib/data";

export const alt = "Mars Ledger — Terraforming Mars Game Result";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

const COLORS = {
  bg: "#1B100E",
  panel: "#2A1814",
  line: "#4A2C24",
  ink: "#F1E2CF",
  inkSoft: "#D9C3AD",
  muted: "#B79C86",
  accent: "#E0693A",
  tr: "#E0693A",
  milestones: "#E8A03A",
  awards: "#F0D060",
  greenery: "#5DB97E",
  city: "#8C97A8",
  cards: "#4A86E8",
};

const VP_LEGEND = [
  { key: "tr", label: "TR", color: COLORS.tr },
  { key: "milestones", label: "Milestones", color: COLORS.milestones },
  { key: "awards", label: "Awards", color: COLORS.awards },
  { key: "greenery", label: "Greenery", color: COLORS.greenery },
  { key: "city", label: "City", color: COLORS.city },
  { key: "cards", label: "Cards", color: COLORS.cards },
] as const;

export default async function GameOpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { game } = await fetchGameById(id);

  if (!game) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: COLORS.bg,
            color: COLORS.ink,
            fontFamily: "sans-serif",
            padding: 64,
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: 4,
              color: COLORS.accent,
              textTransform: "uppercase",
            }}
          >
            MARS LEDGER
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 16,
              fontSize: 56,
              fontWeight: 800,
              color: COLORS.ink,
            }}
          >
            Terraforming Mars Game Archive
          </div>
        </div>
      ),
      { ...size }
    );
  }

  const players = [...game.players]
    .sort((a, b) => a.placement - b.placement)
    .slice(0, 5);
  const maxTotal = Math.max(...players.map((p) => p.total), 1);
  const genLabel = game.generations === 1 ? "generation" : "generations";
  const dateLabel = game.played_at.slice(0, 10);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: COLORS.bg,
          color: COLORS.ink,
          fontFamily: "sans-serif",
          padding: "44px 56px",
          borderTop: `10px solid ${COLORS.accent}`,
        }}
      >
        {/* Top Meta Bar */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 18,
                height: 18,
                backgroundColor: COLORS.accent,
                borderRadius: 3,
                display: "flex",
              }}
            />
            <div
              style={{
                display: "flex",
                fontSize: 20,
                fontWeight: 700,
                letterSpacing: 3,
                color: COLORS.accent,
              }}
            >
              MARS LEDGER
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 20,
              fontSize: 18,
              color: COLORS.muted,
            }}
          >
            <div style={{ display: "flex" }}>{dateLabel}</div>
            <div
              style={{
                display: "flex",
                padding: "6px 14px",
                borderRadius: 4,
                backgroundColor: COLORS.panel,
                border: `1px solid ${COLORS.line}`,
                color: COLORS.ink,
                fontWeight: 700,
              }}
            >
              GEN {game.generations}
            </div>
          </div>
        </div>

        {/* Hero Headline */}
        <div style={{ display: "flex", flexDirection: "column", marginTop: 10 }}>
          <div
            style={{
              display: "flex",
              fontSize: 54,
              fontWeight: 800,
              lineHeight: 1.05,
              color: COLORS.ink,
            }}
          >
            {game.winner_name} won in {game.generations} {genLabel}
          </div>
          {game.heroku_game_id && (
            <div
              style={{
                display: "flex",
                marginTop: 6,
                fontSize: 17,
                color: COLORS.muted,
              }}
            >
              Game ID {game.heroku_game_id}
            </div>
          )}
        </div>

        {/* Standings + Stacked VP Bars */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            marginTop: 18,
            padding: "20px 24px",
            backgroundColor: COLORS.panel,
            border: `1px solid ${COLORS.line}`,
            borderRadius: 8,
          }}
        >
          {players.map((p) => {
            const rankBg =
              p.placement === 1
                ? COLORS.milestones
                : p.placement === 2
                  ? COLORS.city
                  : "#E8D5BC";

            const segments = [
              { val: p.tr, color: COLORS.tr },
              { val: p.milestones, color: COLORS.milestones },
              { val: p.awards, color: COLORS.awards },
              { val: p.greenery, color: COLORS.greenery },
              { val: p.city, color: COLORS.city },
              { val: p.cards, color: COLORS.cards },
            ].filter((s) => s.val > 0);

            const barWidthPct = Math.max(8, Math.round((p.total / maxTotal) * 100));

            return (
              <div
                key={p.player_name}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                }}
              >
                {/* Rank Badge */}
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 6,
                    backgroundColor: rankBg,
                    color: COLORS.bg,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 20,
                    fontWeight: 800,
                    flexShrink: 0,
                  }}
                >
                  {p.placement}
                </div>

                {/* Name + Corp */}
                <div
                  style={{
                    width: 240,
                    display: "flex",
                    flexDirection: "column",
                    flexShrink: 0,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      fontSize: 22,
                      fontWeight: 700,
                      color: COLORS.ink,
                    }}
                  >
                    {p.player_name}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      fontSize: 15,
                      color: COLORS.muted,
                    }}
                  >
                    {p.corporation || "Unknown"}
                  </div>
                </div>

                {/* Stacked VP Bar */}
                <div
                  style={{
                    flex: 1,
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <div
                    style={{
                      width: `${barWidthPct}%`,
                      height: 24,
                      display: "flex",
                      borderRadius: 4,
                      overflow: "hidden",
                      backgroundColor: COLORS.bg,
                    }}
                  >
                    {segments.map((seg, idx) => (
                      <div
                        key={idx}
                        style={{
                          flexGrow: seg.val,
                          height: "100%",
                          backgroundColor: seg.color,
                          display: "flex",
                        }}
                      />
                    ))}
                  </div>
                </div>

                {/* Total VP */}
                <div
                  style={{
                    width: 84,
                    display: "flex",
                    justifyContent: "flex-end",
                    alignItems: "baseline",
                    gap: 4,
                    flexShrink: 0,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      fontSize: 30,
                      fontWeight: 800,
                      color: COLORS.ink,
                    }}
                  >
                    {p.total}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      fontSize: 14,
                      color: COLORS.muted,
                    }}
                  >
                    VP
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom VP Legend */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: 14,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            {VP_LEGEND.map((item) => (
              <div
                key={item.key}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 16,
                  color: COLORS.inkSoft,
                }}
              >
                <div
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 3,
                    backgroundColor: item.color,
                    display: "flex",
                  }}
                />
                <div style={{ display: "flex" }}>{item.label}</div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", fontSize: 15, color: COLORS.muted }}>
            {players.length} players
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
