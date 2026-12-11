-- Mars Ledger: Migration v2 (Maps, Expansions, Moment of the Game, Discord Webhook)
-- Run this in the Supabase SQL Editor if you already created the base schema.

alter table public.games
  add column if not exists map_name text,
  add column if not exists expansions text[] not null default '{}',
  add column if not exists moment_of_game text;

alter table public.profiles
  add column if not exists discord_webhook_url text;
