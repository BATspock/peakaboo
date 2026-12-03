# PeakAboo

Spot Mt Rainier, Mt Adams, and other landmarks. Log whether you can see the peak today, the conditions, a visibility rating (0–10), and photos. iOS, Android, and Web from one codebase.

## Stack

- **Expo SDK 56** + React Native + React Native Web (TypeScript)
- **react-native-maps** on iOS / Android, **@vis.gl/react-google-maps** on Web — wrapped behind a single `<MapView>` component (`src/components/MapView.tsx` + `MapView.web.tsx`)
- **expo-location**, **expo-image-picker**
- **Supabase** (Postgres + auth + storage) — to be wired in next

## Run it locally

Prerequisites: Node 20+, the Expo Go app on your phone (for device preview), and a Google Maps API key (already provisioned, see `.env.example`).

```sh
npm install
cp .env.example .env   # then paste your keys into .env
npm run web            # web preview
npm run ios            # iOS simulator (Mac)
npm run android        # Android emulator
npm run start          # device via Expo Go (QR code)
```

## Configuring secrets

`.env` is gitignored. Required keys:

```
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=AIza...
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

`app.config.ts` reads `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` and injects it into the native iOS/Android map config at build time. The same variable is read by the web bundle for `@vis.gl/react-google-maps`.

### Restricting the Google Maps key for production

For dev the key has no application restrictions. Before shipping:

- Android: Application restriction → Android apps → bundle `com.batspock.peakaboo` + your release SHA-1
- iOS: Application restriction → iOS apps → bundle `com.batspock.peakaboo`
- Web: Application restriction → HTTP referrers → your deployed origin

Or use three separate keys, one per platform, and set them in `.env` accordingly.

## Sighting reactions (migration 0018)

Each sighting has a heart button. Tap it to react ❤️; tap again to clear. Long-press (mobile) or hover (web) to pick another reaction. One reaction per person per sighting; a new pick replaces the old one. Signed-out users see the counts but cannot react.

Run this in the Supabase SQL editor **before** deploying the app code. The feed query embeds `sighting_reactions`, so the feed fails to load until the table exists. The same SQL is in `supabase/migrations/0018_sighting_reactions.sql`.

```sql
create table if not exists public.sighting_reactions (
  sighting_id uuid not null references public.sightings(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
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
```

`user_id` references `auth.users`, not `profiles`, on purpose (migration 0019). A `profiles` reference gives PostgREST two `sightings` → `profiles` paths, and every `profiles(...)` embed on sightings fails with `PGRST201`.

To add an emoji later: add its key to the `check` list (new migration) and to `REACTIONS` in `src/sightings/SightingReactions.tsx`.

Undo: `drop table public.sighting_reactions;` (deletes all reactions).

## Project layout

```
App.tsx                       # search bar + subject pills + map
app.config.ts                 # Expo config (reads .env, injects Maps key)
src/
  components/MapView.tsx      # native map
  components/MapView.web.tsx  # web map (auto-resolved by Metro for web)
  data/subjects.ts            # seeded subjects (Mt Rainier, Mt Adams) + viewpoints
```

## Roadmap

- [x] Map with seeded subjects + viewpoints (Rainier, Adams)
- [ ] Supabase schema: `subjects`, `viewpoints`, `sightings`, `viewpoint_ratings`
- [ ] Google Sign-In via Supabase OIDC
- [ ] Viewpoint detail screen — sighting feed, "is it visible today?" pill
- [ ] Add sighting flow — yes/no, conditions, 0–10 rating, multi-image upload
- [ ] Add viewpoint flow — current location / map pin / coordinates
- [ ] Offline queue + sync
- [ ] Vercel deploy for web + EAS for mobile
```
