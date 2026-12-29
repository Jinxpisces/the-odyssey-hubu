-- The Odyssey Hub: what the Nexus link and the tournament form need. Run once in Supabase > SQL Editor.
-- Only adds: new columns on profiles, one new table, and row rules. Nothing existing is removed or changed.

-- Game ID and the Nexus link on each profile. nexus_id / nexus_name are a copy for showing; Nexus keeps the real link.
alter table public.profiles add column if not exists game_uid text check (game_uid ~ '^[0-9]{4,12}$');
alter table public.profiles add column if not exists game_zid text check (game_zid ~ '^[0-9]{1,6}$');
alter table public.profiles add column if not exists nexus_id bigint;
alter table public.profiles add column if not exists nexus_name text;

-- A player may change their own profile (game ID, Nexus link). Skipped if such a rule exists already.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and cmd in ('UPDATE','ALL')) then
    create policy "profiles: update own" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
  end if;
end $$;

-- Tournament registrations (the form on tournaments.html now saves here).
create table if not exists public.tournament_entries (
  id bigint generated always as identity primary key,
  tournament text not null,
  captain_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  squad_tag text not null check (char_length(squad_tag) between 1 and 8),
  squad_name text not null check (char_length(squad_name) between 1 and 60),
  captain_ign text not null check (char_length(captain_ign) between 1 and 40),
  players text check (char_length(players) <= 400),
  created_at timestamptz not null default now(),
  unique (tournament, squad_tag)
);
alter table public.tournament_entries enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename='tournament_entries' and policyname='entries: anyone can see') then
    create policy "entries: anyone can see" on public.tournament_entries for select using (true);
  end if;
  if not exists (select 1 from pg_policies where tablename='tournament_entries' and policyname='entries: captains add their own') then
    create policy "entries: captains add their own" on public.tournament_entries for insert to authenticated with check (auth.uid() = captain_id);
  end if;
  if not exists (select 1 from pg_policies where tablename='tournament_entries' and policyname='entries: captains remove their own') then
    create policy "entries: captains remove their own" on public.tournament_entries for delete to authenticated using (auth.uid() = captain_id);
  end if;
end $$;
