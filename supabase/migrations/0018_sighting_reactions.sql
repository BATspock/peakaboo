-- Emoji reactions on sightings. One reaction per person per sighting;
-- picking a new one replaces the old (upsert on the primary key).

create table if not exists public.sighting_reactions (
  sighting_id uuid not null references public.sightings(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  reaction    text not null check (reaction in
    ('love','happy','sad','okay','mountain','skyline','sun','rain','snow')),
  created_at  timestamptz not null default now(),
  primary key (sighting_id, user_id)
);

alter table public.sighting_reactions enable row level security;

drop policy if exists "sighting_reactions: public read" on public.sighting_reactions;
create policy "sighting_reactions: public read"
  on public.sighting_reactions for select using (true);

drop policy if exists "sighting_reactions: insert own" on public.sighting_reactions;
create policy "sighting_reactions: insert own"
  on public.sighting_reactions for insert
  with check (auth.uid() = user_id);

drop policy if exists "sighting_reactions: update own" on public.sighting_reactions;
create policy "sighting_reactions: update own"
  on public.sighting_reactions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "sighting_reactions: delete own" on public.sighting_reactions;
create policy "sighting_reactions: delete own"
  on public.sighting_reactions for delete
  using (auth.uid() = user_id);

notify pgrst, 'reload schema';
