-- 0018 pointed sighting_reactions.user_id at profiles, which gave PostgREST a
-- second sightings→profiles path (many-to-many via reactions) and broke every
-- `profiles(...)` embed on sightings (PGRST201). auth.users is not exposed, so
-- referencing it removes the ambiguity.

alter table public.sighting_reactions
  drop constraint if exists sighting_reactions_user_id_fkey,
  add constraint sighting_reactions_user_id_fkey
    foreign key (user_id) references auth.users(id) on delete cascade;

notify pgrst, 'reload schema';
