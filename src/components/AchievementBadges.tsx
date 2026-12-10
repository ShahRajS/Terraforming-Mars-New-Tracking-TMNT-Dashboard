import Link from "next/link";
import {
  Award,
  Building2,
  Flame,
  Globe,
  Layers,
  Sparkles,
  Trees,
  Trophy,
  Zap,
} from "lucide-react";
import type { AchievementId, PlayerAchievement } from "@/lib/achievements";

export interface AchievementBadgesProps {
  achievements: PlayerAchievement[];
  playerName?: string;
  compact?: boolean;
  className?: string;
}

const ACHIEVEMENT_ICONS: Record<AchievementId, typeof Trophy> = {
  "forestry-baron": Trees,
  "card-shark": Layers,
  "photo-finish": Zap,
  "asteroid-menace": Flame,
  "milestone-sweeper": Trophy,
  "century-club": Sparkles,
  "metropolis-architect": Building2,
  "terraform-titan": Globe,
  "award-mogul": Award,
};

export function AchievementBadges({
  achievements,
  playerName,
  compact = false,
  className = "",
}: AchievementBadgesProps) {
  if (achievements.length === 0) {
    return (
      <div
        className={`rounded border border-line bg-panel px-5 py-6 text-sm text-muted ${className}`}
      >
        {playerName
          ? `${playerName} has not unlocked any hexagonal achievements yet.`
          : "No hexagonal achievements unlocked yet."}
      </div>
    );
  }

  return (
    <div
      className={`grid gap-3 ${
        compact
          ? "grid-cols-1 sm:grid-cols-2"
          : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
      } ${className}`}
      role="list"
      aria-label={
        playerName
          ? `${playerName} Terraforming Mars achievements`
          : "Terraforming Mars achievements"
      }
    >
      {achievements.map((achievement) => {
        const Icon = ACHIEVEMENT_ICONS[achievement.id] ?? Trophy;
        const dateLabel = achievement.playedAt ? achievement.playedAt.slice(0, 10) : "";
        const tooltip = `${achievement.description}${
          achievement.corporation ? ` • ${achievement.corporation}` : ""
        }${dateLabel ? ` (${dateLabel})` : ""}`;

        return (
          <Link
            key={achievement.id}
            href={`/games/${achievement.gameId}`}
            role="listitem"
            title={tooltip}
            aria-label={`${achievement.title}: ${achievement.subtitle}. View game from ${dateLabel}.`}
            className="group relative flex min-h-[76px] items-center gap-4 rounded border border-line bg-panel p-4 transition-colors hover:border-accent hover:bg-[#341E19]"
          >
            {/* Hexagonal Medallion */}
            <div className="relative flex-none">
              <div
                className="flex h-[58px] w-[52px] flex-col items-center justify-center text-oxide transition-transform duration-150 group-hover:scale-105"
                style={{
                  backgroundColor: achievement.accentColor,
                  clipPath:
                    "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)",
                }}
                aria-hidden="true"
              >
                <Icon className="h-4 w-4 stroke-[2.4]" />
                <span className="num mt-0.5 text-[15px] leading-none">
                  {achievement.id === "photo-finish" && achievement.value === 0
                    ? "M€"
                    : achievement.value}
                </span>
              </div>
              {achievement.count > 1 && (
                <span
                  className="num absolute -top-1.5 -right-2 rounded bg-oxide px-1.5 py-0.5 text-[12px] leading-none text-ink ring-1 ring-line"
                  title={`Earned ${achievement.count} times`}
                >
                  ×{achievement.count}
                </span>
              )}
            </div>

            {/* Badge Details */}
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="num m-0 truncate text-[22px] leading-tight text-ink transition-colors group-hover:text-accent">
                  {achievement.title}
                </h3>
                {!compact && dateLabel && (
                  <span className="tabular-nums flex-none text-xs text-muted">
                    {dateLabel}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-sm text-ink-soft">
                {achievement.subtitle}
              </p>
              {!compact && (
                <p className="mt-1 truncate text-xs text-muted">
                  {achievement.description}
                </p>
              )}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
