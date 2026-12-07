import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Connect Supabase to save custom player aliases." },
      { status: 503 }
    );
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) return NextResponse.json({ error: "Unavailable" }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email_confirmed_at) {
    return NextResponse.json({ error: "Verified account required." }, { status: 401 });
  }

  const body = (await request.json()) as { alias?: string; canonicalName?: string };
  const alias = (body.alias ?? "").trim();
  const canonicalName = (body.canonicalName ?? "").trim();

  if (!alias || !canonicalName || alias.toLowerCase() === canonicalName.toLowerCase()) {
    return NextResponse.json(
      { error: "Provide two distinct names: an alias and a canonical player name." },
      { status: 400 }
    );
  }

  // Upsert canonical player
  const { data: existingPlayer } = await supabase
    .from("players")
    .select("id")
    .ilike("display_name", canonicalName)
    .limit(1)
    .maybeSingle();

  let playerId = existingPlayer?.id;
  if (!playerId) {
    const { data: created, error: createErr } = await supabase
      .from("players")
      .insert({ display_name: canonicalName })
      .select("id")
      .single();
    if (createErr || !created) {
      return NextResponse.json(
        { error: createErr?.message ?? "Failed to create player." },
        { status: 500 }
      );
    }
    playerId = created.id;
  }

  const { error: aliasErr } = await supabase.from("player_aliases").upsert({
    alias,
    player_id: playerId,
    created_by: user.id,
  });

  if (aliasErr) {
    return NextResponse.json({ error: aliasErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, alias, canonicalName });
}
