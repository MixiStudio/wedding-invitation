-- Event-scoped admin access for the wedding invitation dashboard.
create table if not exists public.event_admins (
  event_id uuid not null references public.wedding_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
alter table public.event_admins enable row level security;
revoke all on public.event_admins from anon, public;
grant select on public.event_admins to authenticated;
drop policy if exists event_admins_read_own on public.event_admins;
create policy event_admins_read_own on public.event_admins for select to authenticated
using (user_id = (select auth.uid()));
drop policy if exists wedding_events_admin_read on public.wedding_events;
create policy wedding_events_admin_read on public.wedding_events for select to authenticated
using (exists (select 1 from public.event_admins ea where ea.event_id = wedding_events.id and ea.user_id = (select auth.uid())));
drop policy if exists anon_read_rsvps on public.rsvps;
create policy anon_read_rsvps on public.rsvps for select to anon using (true);
drop policy if exists rsvps_admin_read on public.rsvps;
create policy rsvps_admin_read on public.rsvps for select to authenticated
using (exists (select 1 from public.event_admins ea where ea.event_id = rsvps.event_id and ea.user_id = (select auth.uid())));
drop policy if exists rsvps_admin_update on public.rsvps;
create policy rsvps_admin_update on public.rsvps for update to authenticated
using (exists (select 1 from public.event_admins ea where ea.event_id = rsvps.event_id and ea.user_id = (select auth.uid())))
with check (exists (select 1 from public.event_admins ea where ea.event_id = rsvps.event_id and ea.user_id = (select auth.uid())));
drop policy if exists rsvps_admin_delete on public.rsvps;
create policy rsvps_admin_delete on public.rsvps for delete to authenticated
using (exists (select 1 from public.event_admins ea where ea.event_id = rsvps.event_id and ea.user_id = (select auth.uid())));
drop policy if exists guests_admin_select on public.guests;
create policy guests_admin_select on public.guests for select to authenticated
using (exists (select 1 from public.event_admins ea where ea.event_id = guests.event_id and ea.user_id = (select auth.uid())));
drop policy if exists guests_admin_insert on public.guests;
create policy guests_admin_insert on public.guests for insert to authenticated
with check (exists (select 1 from public.event_admins ea where ea.event_id = guests.event_id and ea.user_id = (select auth.uid())));
drop policy if exists guests_admin_update on public.guests;
create policy guests_admin_update on public.guests for update to authenticated
using (exists (select 1 from public.event_admins ea where ea.event_id = guests.event_id and ea.user_id = (select auth.uid())))
with check (exists (select 1 from public.event_admins ea where ea.event_id = guests.event_id and ea.user_id = (select auth.uid())));
drop policy if exists guests_admin_delete on public.guests;
create policy guests_admin_delete on public.guests for delete to authenticated
using (exists (select 1 from public.event_admins ea where ea.event_id = guests.event_id and ea.user_id = (select auth.uid())));
grant select, insert, update, delete on public.guests to authenticated;
grant select, update, delete on public.rsvps to authenticated;
