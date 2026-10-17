-- Deploy only after the section-scoped class UI is live. Legacy campus classes
-- remain visible; instructors create future classes in course_calendar_events.
drop policy if exists "Users can insert institutional events" on public.institutional_events;
drop policy if exists "Users can update own institutional events" on public.institutional_events;
drop policy if exists "Users and admins can delete institutional events" on public.institutional_events;

create policy "Admins can insert institutional events"
  on public.institutional_events for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

create policy "Admins can update institutional events"
  on public.institutional_events for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

create policy "Admins can delete institutional events"
  on public.institutional_events for delete to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );
