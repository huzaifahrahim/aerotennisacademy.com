-- Aero Tennis Academy database
-- Run this once in Supabase: SQL Editor > New query > paste > Run.

create extension if not exists pgcrypto;

-- Customer profile, one per login
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- Coaches and their private rates (RM per 1-hour session)
create table if not exists public.coaches (
  id text primary key,
  name text not null,
  title text not null,
  price_personal numeric not null,
  price_pairing numeric not null,
  price_group_pp numeric not null,
  sort int not null default 0,
  active boolean not null default true
);

-- Group classes (coach assigned by Aero)
create table if not exists public.group_classes (
  id text primary key,
  name text not null,
  description text not null,
  price numeric not null,          -- RM per person per session
  duration_min int not null,
  audience text,                   -- 'adult', 'kids' or null (no level step)
  limited boolean not null default false,
  sort int not null default 0,
  active boolean not null default true
);

-- Bookable time slots. Private slots belong to a coach; group slots to a class.
create table if not exists public.slots (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('private','group')),
  coach_id text references public.coaches(id),
  class_id text references public.group_classes(id),
  starts_at timestamptz not null,
  duration_min int not null default 60,
  location text not null,
  capacity int not null default 1,
  taken int not null default 0,
  created_at timestamptz not null default now(),
  check ((kind = 'private' and coach_id is not null) or (kind = 'group' and class_id is not null))
);
create index if not exists slots_starts_idx on public.slots(starts_at);

-- A purchase: 1 session or a 12-session package
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('private','group')),
  session_type text,               -- personal | pairing | gp (private only)
  pax int not null default 1,
  coach_id text references public.coaches(id),
  class_id text references public.group_classes(id),
  level text,
  location text,
  sessions int not null,
  price_per_session numeric not null,
  rackets int not null default 0,
  promo_code text,
  subtotal numeric not null,
  discount numeric not null default 0,
  total numeric not null,
  instalments int not null default 1 check (instalments in (1,2)),
  status text not null default 'pending' check (status in ('pending','partly_paid','paid','cancelled')),
  created_at timestamptz not null default now()
);

-- One row per ToyyibPay bill
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  instalment_no int not null default 1,
  amount numeric not null,
  bill_code text,
  status text not null default 'pending' check (status in ('pending','paid','failed')),
  refno text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (order_id, instalment_no)
);

-- One row per session a customer has booked into a slot
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  slot_id uuid not null references public.slots(id) on delete restrict,
  status text not null default 'held' check (status in ('held','booked','attended','cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists bookings_order_idx on public.bookings(order_id);

-- Create a profile automatically when someone signs up
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, new.raw_user_meta_data->>'full_name')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Reserve a seat in a slot atomically. Returns the booking id, or null if the slot is full.
create or replace function public.reserve_slot(p_order uuid, p_user uuid, p_slot uuid, p_status text)
returns uuid language plpgsql security definer set search_path = public as $$
declare b uuid;
begin
  update public.slots set taken = taken + 1
   where id = p_slot and taken < capacity and starts_at > now();
  if not found then return null; end if;
  insert into public.bookings(order_id, user_id, slot_id, status)
  values (p_order, p_user, p_slot, p_status) returning id into b;
  return b;
end $$;

-- Release a seat (cancelled or unpaid booking)
create or replace function public.release_booking(p_booking uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s uuid;
begin
  update public.bookings set status = 'cancelled'
   where id = p_booking and status <> 'cancelled' returning slot_id into s;
  if s is not null then update public.slots set taken = greatest(taken - 1, 0) where id = s; end if;
end $$;
revoke execute on function public.reserve_slot(uuid,uuid,uuid,text) from public, anon, authenticated;
revoke execute on function public.release_booking(uuid) from public, anon, authenticated;

-- Gives the website access to the tables (needed on newer Supabase projects)
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
grant select on public.coaches, public.group_classes, public.slots to anon, authenticated;
grant select on public.profiles, public.orders, public.payments, public.bookings to authenticated;

-- Row level security: customers read their own rows; the website server writes with the secret key
alter table public.profiles enable row level security;
alter table public.coaches enable row level security;
alter table public.group_classes enable row level security;
alter table public.slots enable row level security;
alter table public.orders enable row level security;
alter table public.payments enable row level security;
alter table public.bookings enable row level security;

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select using (auth.uid() = id);
drop policy if exists "public coaches" on public.coaches;
create policy "public coaches" on public.coaches for select using (true);
drop policy if exists "public classes" on public.group_classes;
create policy "public classes" on public.group_classes for select using (true);
drop policy if exists "public slots" on public.slots;
create policy "public slots" on public.slots for select using (true);
drop policy if exists "own orders" on public.orders;
create policy "own orders" on public.orders for select using (auth.uid() = user_id);
drop policy if exists "own payments" on public.payments;
create policy "own payments" on public.payments for select using (auth.uid() = user_id);
drop policy if exists "own bookings" on public.bookings;
create policy "own bookings" on public.bookings for select using (auth.uid() = user_id);

-- Starting data: coaches and classes (edit prices here or in the Table Editor)
insert into public.coaches (id, name, title, price_personal, price_pairing, price_group_pp, sort) values
  ('zai', 'Coach Zai', 'Head coach', 155, 205, 70, 1),
  ('nabil', 'Coach Nabil', 'Senior coach', 140, 190, 65, 2),
  ('azizul', 'Coach Azizul', 'Coach', 135, 185, 60, 3)
on conflict (id) do nothing;

insert into public.group_classes (id, name, description, price, duration_min, audience, limited, sort) values
  ('out', 'Open group, outdoor', '2 hours, per person', 80, 120, 'adult', false, 1),
  ('in', 'Open group, indoor', '2 hours, per person', 100, 120, 'adult', false, 2),
  ('kids', 'Kids group', '1 hour, up to 6 kids', 50, 60, 'kids', false, 3),
  ('trial', 'Trial session', '1 hour, max 4 players, per person', 55, 60, null, true, 4)
on conflict (id) do nothing;

-- After you sign up on the website with your own email, make yourself admin:
-- update public.profiles set is_admin = true where id = (select id from auth.users where email = 'YOUR_EMAIL');
