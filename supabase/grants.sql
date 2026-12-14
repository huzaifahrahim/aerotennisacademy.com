-- Gives the website access to the tables (needed on newer Supabase projects)
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
grant select on public.coaches, public.group_classes, public.slots to anon, authenticated;
grant select on public.profiles, public.orders, public.payments, public.bookings to authenticated;
