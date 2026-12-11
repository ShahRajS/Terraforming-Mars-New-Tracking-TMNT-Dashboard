"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { HexButton } from "@/components/HexButton";
import {
  DEFAULT_ACCENT,
  resolveAccentTheme,
  TM_ACCENT_COLORS,
} from "@/lib/accent-colors";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { UserProfile } from "@/lib/types";

interface AccountDashboardClientProps {
  profile: UserProfile;
  email: string;
  demoMode: boolean;
  knownPlayers: string[];
  knownCorps: string[];
}

export function AccountDashboardClient({
  profile,
  email,
  demoMode,
  knownPlayers,
  knownCorps,
}: AccountDashboardClientProps) {
  const router = useRouter();

  const [displayName, setDisplayName] = useState(profile.display_name);
  const [linkedPlayerName, setLinkedPlayerName] = useState(
    profile.linked_player_name ?? profile.display_name
  );
  const [favoriteColor, setFavoriteColor] = useState(profile.favorite_color ?? "");
  const [favoriteCard, setFavoriteCard] = useState(profile.favorite_card ?? "");
  const [favoriteCorp, setFavoriteCorp] = useState(profile.favorite_corporation ?? "");
  const [discordWebhookUrl, setDiscordWebhookUrl] = useState(profile.discord_webhook_url ?? "");
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [webhookStatus, setWebhookStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordErr, setPasswordErr] = useState<string | null>(null);

  const [showAiComingSoon, setShowAiComingSoon] = useState(false);

  function applyLiveAccentPreview(colorValue: string) {
    setFavoriteColor(colorValue);
    const theme = resolveAccentTheme(colorValue || null);
    const root = document.documentElement.style;
    root.setProperty("--accent-dust", theme.accent);
    root.setProperty("--color-accent", theme.accent);
    root.setProperty("--accent-hover", theme.hover);
    root.setProperty("--border-line", theme.line);
    root.setProperty("--color-line", theme.line);
    root.setProperty("--accent-glow-soft", theme.glowSoft);
    root.setProperty("--accent-glow-strong", theme.glowStrong);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileErr(null);
    setProfileMsg(null);

    if (demoMode) {
      setProfileErr("Demo mode: connect Supabase to persist account preferences.");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName,
          linked_player_name: linkedPlayerName,
          favorite_color: favoriteColor,
          favorite_card: favoriteCard,
          favorite_corporation: favoriteCorp,
          discord_webhook_url: discordWebhookUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileErr(data.error || "Could not update profile.");
        return;
      }
      setProfileMsg("Profile saved. Your favorite corporation is now your default on the dashboard.");
      router.refresh();
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleTestWebhook() {
    setWebhookStatus(null);
    if (!discordWebhookUrl.trim()) {
      setWebhookStatus({ ok: false, text: "Paste a Discord webhook URL first." });
      return;
    }
    setTestingWebhook(true);
    try {
      const res = await fetch("/api/discord-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ webhookUrl: discordWebhookUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWebhookStatus({ ok: false, text: data.error || "Could not send test embed." });
      } else {
        setWebhookStatus({ ok: true, text: "Test embed sent to your Discord channel!" });
      }
    } catch (err) {
      setWebhookStatus({
        ok: false,
        text: err instanceof Error ? err.message : "Failed to reach Discord.",
      });
    } finally {
      setTestingWebhook(false);
    }
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordErr(null);
    setPasswordMsg(null);

    if (demoMode) {
      setPasswordErr("Demo mode: connect Supabase to change account passwords.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordErr("New password must be at least 8 characters.");
      return;
    }

    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setPasswordErr("Supabase client is unavailable.");
      return;
    }

    setSavingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setPasswordErr(error.message);
        return;
      }
      setNewPassword("");
      setPasswordMsg("Password updated.");
    } catch (err) {
      setPasswordErr(err instanceof Error ? err.message : "Failed to update password.");
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* AI Playstyle Breakdown Placeholder */}
      <section className="rounded bg-panel p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="num m-0 text-[34px] leading-none text-ink">AI playstyle breakdown</h2>
            <p className="mt-1.5 max-w-xl text-sm text-ink-soft">
              Generate a personalized analysis of your Terraforming Mars tendencies from your
              recorded games, VP clusters, and full .txt logs.
            </p>
          </div>
          <HexButton onClick={() => setShowAiComingSoon(true)}>
            Ask AI for playstyle breakdown
          </HexButton>
        </div>

        {showAiComingSoon && (
          <div
            role="status"
            className="mt-5 rounded border border-accent bg-oxide p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="num text-[26px] leading-none text-accent">[Coming Soon]</span>
              <button
                type="button"
                onClick={() => setShowAiComingSoon(false)}
                className="cursor-pointer text-xs font-semibold text-muted hover:text-ink"
              >
                Dismiss
              </button>
            </div>
            <p className="mt-2 text-sm text-ink-soft">
              AI playstyle breakdowns are coming soon. Once enabled, this will analyze your TR vs.
              card-engine balance, milestone and award timing, corporation win-rate fit, and
              take-that tendencies across all uploaded games.
            </p>
          </div>
        )}
      </section>

      {/* Profile & Favorites Form + Security / Password Form */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded bg-panel p-6 lg:col-span-7">
          <h2 className="num m-0 mb-5 text-[34px] leading-none text-ink">
            Profile and Terraforming Mars favorites
          </h2>

          {profileErr && (
            <div role="alert" className="mb-4 rounded border border-accent bg-oxide p-3.5 text-sm text-ink">
              {profileErr}
            </div>
          )}
          {profileMsg && (
            <div
              role="status"
              className="mb-4 rounded border border-vp-greenery bg-oxide p-3.5 text-sm text-ink"
            >
              {profileMsg}
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="acc-name" className="mb-1 block text-sm font-semibold text-ink">
                  Display name
                </label>
                <input
                  id="acc-name"
                  type="text"
                  required
                  minLength={2}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="field-input"
                />
              </div>
              <div>
                <label
                  htmlFor="acc-player-name"
                  className="mb-1 block text-sm font-semibold text-ink"
                >
                  In-game player name
                </label>
                <input
                  id="acc-player-name"
                  type="text"
                  list="known-players-list"
                  value={linkedPlayerName}
                  onChange={(e) => setLinkedPlayerName(e.target.value)}
                  placeholder="Matches your name on screenshots"
                  className="field-input"
                />
                <datalist id="known-players-list">
                  {knownPlayers.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">
                  Favorite color (sets site accent)
                </span>
                <span className="text-xs text-muted">
                  Active: {resolveAccentTheme(favoriteColor || null).label}
                </span>
              </div>
              <div
                role="radiogroup"
                aria-label="Favorite color and website accent"
                className="flex flex-wrap items-center gap-2 rounded border border-line bg-oxide p-3"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={!favoriteColor}
                  title={DEFAULT_ACCENT.label}
                  onClick={() => applyLiveAccentPreview("")}
                  className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors ${
                    !favoriteColor
                      ? "bg-panel text-ink ring-2 ring-accent"
                      : "text-muted hover:bg-panel hover:text-ink"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-5 w-5 rounded-[5px]"
                    style={{ backgroundColor: DEFAULT_ACCENT.swatch }}
                  />
                  <span>Default</span>
                </button>

                {TM_ACCENT_COLORS.map((c) => {
                  const selected =
                    favoriteColor.trim().toLowerCase() === c.id.toLowerCase();
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={c.label}
                      title={c.label}
                      onClick={() => applyLiveAccentPreview(c.id)}
                      className={`inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                        selected
                          ? "bg-[#524642] ring-2 ring-ink"
                          : "hover:bg-panel"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="h-7 w-7 rounded-[6px]"
                        style={{ backgroundColor: c.swatch }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="acc-card" className="mb-1 block text-sm font-semibold text-ink">
                  Favorite card
                </label>
                <input
                  id="acc-card"
                  type="text"
                  value={favoriteCard}
                  onChange={(e) => setFavoriteCard(e.target.value)}
                  placeholder="Earth Catapult"
                  className="field-input"
                />
              </div>

              <div>
                <label htmlFor="acc-corp" className="mb-1 block text-sm font-semibold text-ink">
                  Favorite corporation
                </label>
                <input
                  id="acc-corp"
                  type="text"
                  list="known-corps-list"
                  value={favoriteCorp}
                  onChange={(e) => setFavoriteCorp(e.target.value)}
                  placeholder="Polaris"
                  className="field-input"
                />
                <datalist id="known-corps-list">
                  {knownCorps.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
            </div>

            <p className="text-xs text-muted">
              Your favorite corporation appears under your name in the dashboard average VP hex
              breakdown.
            </p>

            <div className="space-y-2 border-t border-line pt-4">
              <label htmlFor="acc-discord" className="block text-sm font-semibold text-ink">
                Discord webhook URL (optional auto-post)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  id="acc-discord"
                  type="url"
                  value={discordWebhookUrl}
                  onChange={(e) => setDiscordWebhookUrl(e.target.value)}
                  placeholder="https://discord.com/api/webhooks/..."
                  className="field-input flex-1 min-w-[220px]"
                />
                <button
                  type="button"
                  onClick={handleTestWebhook}
                  disabled={testingWebhook || !discordWebhookUrl.trim()}
                  className="inline-flex min-h-[44px] cursor-pointer items-center rounded border border-line bg-oxide px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
                >
                  {testingWebhook ? "Sending..." : "Test webhook"}
                </button>
              </div>
              <p className="text-xs text-muted">
                When you publish a game, Mars Ledger automatically posts a match card (winner, VP
                standings, Elo deltas, and broken Hall of Records) to this Discord channel.
              </p>
              {webhookStatus && (
                <p
                  role="status"
                  className={`text-xs font-semibold ${
                    webhookStatus.ok ? "text-vp-greenery" : "text-[#F4B4A8]"
                  }`}
                >
                  {webhookStatus.text}
                </p>
              )}
            </div>

            <div className="pt-2">
              <HexButton type="submit" disabled={savingProfile}>
                {savingProfile ? "Saving..." : "Save profile"}
              </HexButton>
            </div>
          </form>
        </section>

        <section className="rounded bg-panel p-6 lg:col-span-5 space-y-5">
          <div>
            <h2 className="num m-0 text-[34px] leading-none text-ink">Account security</h2>
            <p className="mt-1.5 text-sm text-muted">Signed in as {email || "Demo account"}</p>
          </div>

          {passwordErr && (
            <div role="alert" className="rounded border border-accent bg-oxide p-3.5 text-sm text-ink">
              {passwordErr}
            </div>
          )}
          {passwordMsg && (
            <div
              role="status"
              className="rounded border border-vp-greenery bg-oxide p-3.5 text-sm text-ink"
            >
              {passwordMsg}
            </div>
          )}

          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="acc-new-pw" className="text-sm font-semibold text-ink">
                  New password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="cursor-pointer text-xs font-semibold text-muted hover:text-accent"
                >
                  {showPassword ? "Hide password" : "Show password"}
                </button>
              </div>
              <span id="acc-pw-hint" className="mb-1.5 block text-xs text-muted">
                At least 8 characters.
              </span>
              <input
                id="acc-new-pw"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                required
                aria-describedby="acc-pw-hint"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="field-input"
              />
            </div>

            <HexButton type="submit" disabled={savingPassword}>
              {savingPassword ? "Updating..." : "Update password"}
            </HexButton>
          </form>

          {linkedPlayerName && (
            <div className="border-t border-line pt-4 text-sm">
              <Link
                href={`/players/${encodeURIComponent(linkedPlayerName)}`}
                className="font-semibold text-accent transition-colors hover:text-ink"
              >
                View full public player page for {linkedPlayerName}
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
