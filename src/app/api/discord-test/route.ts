import { NextResponse } from "next/server";
import {
  postDiscordWebhook,
  validateDiscordWebhookUrl,
} from "@/lib/discord-webhook";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Demo mode: connect Supabase to test Discord webhooks." },
      { status: 400 }
    );
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  let body: { webhookUrl?: string };
  try {
    body = (await request.json()) as { webhookUrl?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const checked = validateDiscordWebhookUrl(body.webhookUrl);
  if (!checked.valid || !checked.normalized) {
    return NextResponse.json(
      { error: checked.error ?? "Provide a valid Discord webhook URL first." },
      { status: 400 }
    );
  }

  const origin = new URL(request.url).origin;
  const result = await postDiscordWebhook(checked.normalized, {
    username: "Mars Ledger",
    embeds: [
      {
        title: "🚀 Mars Ledger webhook connected!",
        url: origin,
        description:
          "Future Terraforming Mars matches you publish will automatically post winner standings, Elo deltas, and broken Hall of Records here.",
        color: 0xe0693a,
        fields: [
          {
            name: "Status",
            value: "Verified and ready for your next game.",
            inline: false,
          },
        ],
        footer: { text: "Mars Ledger · Test Notification" },
        timestamp: new Date().toISOString(),
      },
    ],
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error ?? "Discord rejected the test webhook." },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true });
}
