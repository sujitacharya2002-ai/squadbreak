-- ============================================================================
-- SquadBreak — Supabase PostgreSQL Schema & Row Level Security (Free Plan)
-- Execute this script once in: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Single Player Profiles (1 row per authenticated user)
-- Stores progression summary columns for SQL queries plus full state snapshots
-- for Single Player progression, Career Profile, and user preferences.
create table if not exists public.single_player_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  manager_name text not null default 'Manager',
  level integer not null default 1 check (level >= 1),
  xp integer not null default 0 check (xp >= 0),
  career_rank text not null default 'Rookie',
  selected_avatar_id text not null default 'av-rookie',
  selected_title text not null default 'Rookie Manager',
  unlocked_power_cards text[] not null default '{}',
  equipped_power_cards text[] not null default '{}',
  state_json jsonb not null default '{}'::jsonb,
  career_json jsonb not null default '{}'::jsonb,
  settings_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Player Collection Cards (normalized inventory + duplicate counts per user)
create table if not exists public.player_collection_cards (
  user_id uuid not null references auth.users (id) on delete cascade,
  card_key text not null,
  player_name text not null,
  club text not null default '',
  league text not null default '',
  position text not null default '',
  tier text not null default 'COMMON',
  points integer not null default 0,
  copy_count integer not null default 1 check (copy_count >= 1),
  source text not null default 'MATCH_WIN',
  special_edition_category text,
  edition_label text,
  first_acquired_at timestamptz not null default now(),
  last_acquired_at timestamptz not null default now(),
  primary key (user_id, card_key)
);

create index if not exists idx_player_collection_user_league
  on public.player_collection_cards (user_id, league);

-- 3. Match Results History (Single Player & Career match log)
create table if not exists public.match_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  match_id text not null,
  league text not null,
  mode_id text not null,
  formation_code text not null,
  final_score integer not null default 0,
  xp_earned integer not null default 0,
  won boolean not null default false,
  legal_squad boolean not null default false,
  played_at timestamptz not null default now(),
  unique (user_id, match_id)
);

create index if not exists idx_match_results_user_played_at
  on public.match_results (user_id, played_at desc);

-- Automatic updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_single_player_profiles_updated_at on public.single_player_profiles;
create trigger trg_single_player_profiles_updated_at
  before update on public.single_player_profiles
  for each row
  execute function public.set_updated_at();

-- ============================================================================
-- Row Level Security (RLS) — Strict Per-User Isolation
-- ============================================================================

alter table public.single_player_profiles enable row level security;
alter table public.player_collection_cards enable row level security;
alter table public.match_results enable row level security;

-- Policies: single_player_profiles
drop policy if exists "Users can view own profile" on public.single_player_profiles;
create policy "Users can view own profile"
  on public.single_player_profiles
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own profile" on public.single_player_profiles;
create policy "Users can insert own profile"
  on public.single_player_profiles
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own profile" on public.single_player_profiles;
create policy "Users can update own profile"
  on public.single_player_profiles
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own profile" on public.single_player_profiles;
create policy "Users can delete own profile"
  on public.single_player_profiles
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Policies: player_collection_cards
drop policy if exists "Users can view own collection" on public.player_collection_cards;
create policy "Users can view own collection"
  on public.player_collection_cards
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own collection" on public.player_collection_cards;
create policy "Users can insert own collection"
  on public.player_collection_cards
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own collection" on public.player_collection_cards;
create policy "Users can update own collection"
  on public.player_collection_cards
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own collection" on public.player_collection_cards;
create policy "Users can delete own collection"
  on public.player_collection_cards
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Policies: match_results
drop policy if exists "Users can view own matches" on public.match_results;
create policy "Users can view own matches"
  on public.match_results
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own matches" on public.match_results;
create policy "Users can insert own matches"
  on public.match_results
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own matches" on public.match_results;
create policy "Users can delete own matches"
  on public.match_results
  for delete
  to authenticated
  using (auth.uid() = user_id);
