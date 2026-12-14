-- Aero Tennis: owner, coach portal, promos, levels, manual payments.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.

-- Roles: owner sees everything; admin runs slots/follow-ups; coach_id links a login to a coach
alter table public.profiles add column if not exists coach_id text references public.coaches(id);
alter table public.profiles add column if not exists is_owner boolean not null default false;

-- Optional level on a group slot (e.g. Beginner only)
alter table public.slots add column if not exists level text;

-- How a payment was made: toyyibpay, cash or transfer
alter table public.payments add column if not exists method text not null default 'toyyibpay';

-- Promo codes managed in Admin > Promos
create table if not exists public.promos (
  code text primary key,
  percent numeric not null check (percent > 0 and percent <= 100),
  active boolean not null default true,
  note text,
  expires_on date,
  created_at timestamptz not null default now()
);
grant all on public.promos to service_role;
alter table public.promos enable row level security;
insert into public.promos (code, percent, note) values ('AERO', 10, 'First promo') on conflict (code) do nothing;

-- Make the owner account (Coach Zai) owner + admin + coach
update public.profiles set is_owner = true, is_admin = true, coach_id = 'zai'
 where id = (select id from auth.users where email = 'aerotenniss@gmail.com');
