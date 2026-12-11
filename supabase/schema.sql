-- Mars Ledger: Supabase Postgres Schema + RLS + Storage
-- Paste this into the Supabase SQL Editor and click "Run".

create extension if not exists "pgcrypto";

-- 1. User Profiles (synced with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  linked_player_name text,
  favorite_color text,
  favorite_card text,
  favorite_corporation text,
  discord_webhook_url text,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Canonical Players & Aliases (e.g. "yb" -> "Yeongbok")
create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  display_name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.player_aliases (
  alias text primary key,
  player_id uuid not null references public.players(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 3. Games
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  played_at timestamptz not null default now(),
  generations integer not null check (generations > 0),
  winner_name text not null,
  heroku_game_id text unique,
  image_hash text unique,
  fingerprint text unique,
  screenshot_url text not null,
  log_url text,
  log_summary jsonb,
  notes text,
  map_name text,
  expansions text[] not null default '{}',
  moment_of_game text,
  uploader_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists idx_games_played_at on public.games (played_at desc);
create index if not exists idx_games_uploader on public.games (uploader_id);

-- 4. Per-Player Standings & VP Breakdown
create table if not exists public.game_players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  player_name text not null,
  corporation text not null default '',
  tr integer not null default 0,
  milestones integer not null default 0,
  awards integer not null default 0,
  greenery integer not null default 0,
  city integer not null default 0,
  cards integer not null default 0,
  escape_penalty integer not null default 0,
  total integer not null default 0,
  megacredits integer,
  time_seconds integer,
  actions integer,
  placement integer not null,
  vp_by_generation integer[] not null default '{}',
  unique (game_id, player_name)
);

create index if not exists idx_game_players_game on public.game_players (game_id);
create index if not exists idx_game_players_name on public.game_players (lower(player_name));

-- 5. Helper: Check that caller is authenticated AND email-verified
create or replace function public.is_verified_user()
returns boolean
language sql
stable
security definer set search_path = auth, public
as $$
  select auth.role() = 'authenticated'
    and exists (
      select 1 from auth.users
      where id = auth.uid()
        and email_confirmed_at is not null
    );
$$;

-- 6. Row Level Security (Public read-only dashboards; verified users can upload/manage own games)
alter table public.profiles enable row level security;
alter table public.players enable row level security;
alter table public.player_aliases enable row level security;
alter table public.games enable row level security;
alter table public.game_players enable row level security;

-- Public SELECT policies
drop policy if exists "Public profiles read" on public.profiles;
create policy "Public profiles read" on public.profiles for select using (true);

drop policy if exists "Public players read" on public.players;
create policy "Public players read" on public.players for select using (true);

drop policy if exists "Public aliases read" on public.player_aliases;
create policy "Public aliases read" on public.player_aliases for select using (true);

drop policy if exists "Public games read" on public.games;
create policy "Public games read" on public.games for select using (true);

drop policy if exists "Public game_players read" on public.game_players;
create policy "Public game_players read" on public.game_players for select using (true);

-- Verified user INSERT / UPDATE / DELETE policies
drop policy if exists "Own profile insert" on public.profiles;
create policy "Own profile insert" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "Own profile update" on public.profiles;
create policy "Own profile update" on public.profiles
  for update using (auth.uid() = id);

drop policy if exists "Verified users insert players" on public.players;
create policy "Verified users insert players" on public.players
  for insert with check (public.is_verified_user());

drop policy if exists "Verified users manage aliases" on public.player_aliases;
create policy "Verified users manage aliases" on public.player_aliases
  for all using (public.is_verified_user()) with check (public.is_verified_user());

drop policy if exists "Verified users insert games" on public.games;
create policy "Verified users insert games" on public.games
  for insert with check (public.is_verified_user() and auth.uid() = uploader_id);

drop policy if exists "Owners update games" on public.games;
create policy "Owners update games" on public.games
  for update using (public.is_verified_user() and auth.uid() = uploader_id);

drop policy if exists "Owners delete games" on public.games;
create policy "Owners delete games" on public.games
  for delete using (public.is_verified_user() and auth.uid() = uploader_id);

drop policy if exists "Verified users insert game_players" on public.game_players;
create policy "Verified users insert game_players" on public.game_players
  for insert with check (
    public.is_verified_user()
    and exists (
      select 1 from public.games g
      where g.id = game_id and g.uploader_id = auth.uid()
    )
  );

drop policy if exists "Owners delete game_players" on public.game_players;
create policy "Owners delete game_players" on public.game_players
  for delete using (
    public.is_verified_user()
    and exists (
      select 1 from public.games g
      where g.id = game_id and g.uploader_id = auth.uid()
    )
  );

-- 7. Storage bucket for screenshots & optional .txt game logs
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'game-uploads',
  'game-uploads',
  true,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp', 'text/plain']
)
on conflict (id) do nothing;

drop policy if exists "Public read game-uploads" on storage.objects;
create policy "Public read game-uploads" on storage.objects
  for select using (bucket_id = 'game-uploads');

drop policy if exists "Verified users upload game-uploads" on storage.objects;
create policy "Verified users upload game-uploads" on storage.objects
  for insert with check (
    bucket_id = 'game-uploads'
    and public.is_verified_user()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Owners delete game-uploads" on storage.objects;
create policy "Owners delete game-uploads" on storage.objects
  for delete using (
    bucket_id = 'game-uploads'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
