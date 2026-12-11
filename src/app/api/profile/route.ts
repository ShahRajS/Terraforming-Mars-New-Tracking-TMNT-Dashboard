import { NextResponse } from "next/server";
import { validateDiscordWebhookUrl } from "@/lib/discord-webhook";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Connect Supabase to save account profile changes." },
      { status: 503 }
    );
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "Unavailable" }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  const body = (await request.json()) as {
    display_name?: string;
    linked_player_name?: string | null;
    favorite_color?: string | null;
    favorite_card?: string | null;
    favorite_corporation?: string | null;
    discord_webhook_url?: string | null;
  };

  const displayName = (body.display_name ?? "").trim();
  if (displayName.length < 2) {
    return NextResponse.json(
      { error: "Display name must be at least 2 characters." },
      { status: 400 }
    );
  }

  const webhookCheck = validateDiscordWebhookUrl(body.discord_webhook_url);
  if (!webhookCheck.valid) {
    return NextResponse.json({ error: webhookCheck.error }, { status: 400 });
  }

  const basePayload = {
    id: user.id,
    display_name: displayName,
    linked_player_name: (body.linked_player_name ?? "").trim() || displayName,
    favorite_color: (body.favorite_color ?? "").trim() || null,
    favorite_card: (body.favorite_card ?? "").trim() || null,
    favorite_corporation: (body.favorite_corporation ?? "").trim() || null,
  };

  const fullPayload = {
    ...basePayload,
    discord_webhook_url: webhookCheck.normalized,
  };

  let { error: upsertErr } = await supabase.from("profiles").upsert(fullPayload, {
    onConflict: "id",
  });

  if (
    upsertErr &&
    (upsertErr.code === "42703" || /discord_webhook_url/i.test(upsertErr.message))
  ) {
    const retry = await supabase.from("profiles").upsert(basePayload, {
      onConflict: "id",
    });
    upsertErr = retry.error;
  }

  if (upsertErr) {
    return NextResponse.json(
      {
        error: upsertErr.message.includes("column")
          ? "Run supabase/migration_v2_features.sql in your Supabase SQL Editor to enable Discord webhook fields."
          : upsertErr.message,
      },
      { status: 500 }
    );
  }

  // Keep auth user metadata display_name in sync for Navbar
  await supabase.auth.updateUser({
    data: { display_name: displayName },
  });

  return NextResponse.json({ ok: true, profile: fullPayload });
}
