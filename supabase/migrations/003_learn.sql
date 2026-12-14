-- Aero Tennis: Learn (lessons and downloads). Run once in Supabase SQL Editor. Safe to run again.
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'Technique',   -- Technique, Strategy, Fitness, Mindset, Rules
  level text,                                      -- e.g. Beginner, or null for everyone
  summary text,
  body text,
  video_url text,                                  -- YouTube / Instagram / Drive link
  file_path text,                                  -- file in Storage bucket "learn"
  file_name text,
  members_only boolean not null default true,     -- true: only logged-in students can open/download
  published boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
grant all on public.lessons to service_role;
alter table public.lessons enable row level security;

-- Private storage for lesson files (PDF, images, video). The website gives logged-in students a temporary download link.
insert into storage.buckets (id, name, public, file_size_limit)
values ('learn', 'learn', false, 52428800)
on conflict (id) do nothing;
