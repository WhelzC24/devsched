drop policy if exists "Anon can read institutional events" on public.institutional_events;
drop policy if exists "Anyone can read institutional events" on public.institutional_events;
drop policy if exists "Anyone can view institutional events" on public.institutional_events;
drop policy if exists "Admins can insert institutional events" on public.institutional_events;
drop policy if exists "Users can create institutional events" on public.institutional_events;
drop policy if exists "Users can insert institutional events" on public.institutional_events;
drop policy if exists "Admins can update institutional events" on public.institutional_events;
drop policy if exists "Users can update own events" on public.institutional_events;
drop policy if exists "Users can update own institutional events" on public.institutional_events;
drop policy if exists "Admins can delete institutional events" on public.institutional_events;
drop policy if exists "Users can delete own events" on public.institutional_events;
drop policy if exists "Users can delete own institutional events" on public.institutional_events;
drop policy if exists "Users and admins can delete institutional events" on public.institutional_events;

create policy "Anon can read institutional events"
  on public.institutional_events
  for select
  to anon
  using (true);

create policy "Anyone can read institutional events"
  on public.institutional_events
  for select
  to authenticated
  using (true);

create policy "Users can insert institutional events"
  on public.institutional_events
  for insert
  to authenticated
  with check (created_by = (select auth.uid()));

create policy "Users can update own institutional events"
  on public.institutional_events
  for update
  to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));

create policy "Users and admins can delete institutional events"
  on public.institutional_events
  for delete
  to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1
      from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.role = 'admin'
    )
  );
