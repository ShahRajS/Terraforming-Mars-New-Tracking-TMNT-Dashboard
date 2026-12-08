-- Run this in Supabase SQL Editor to add Account Dashboard profile preferences
alter table public.profiles
  add column if not exists linked_player_name text,
  add column if not exists favorite_color text,
  add column if not exists favorite_card text,
  add column if not exists favorite_corporation text;

drop policy if exists "Own profile insert" on public.profiles;
create policy "Own profile insert" on public.profiles
  for insert with check (auth.uid() = id);
