-- Aero Tennis: coach portal + roles. Run once in Supabase: SQL Editor > New query > paste > Run.

-- Link a login to a coach (gives that person the Coach portal)
alter table public.profiles add column if not exists coach_id text references public.coaches(id);

-- Group slots can also have a coach assigned (private slots already do)
-- (no change needed: slots.coach_id already exists)

