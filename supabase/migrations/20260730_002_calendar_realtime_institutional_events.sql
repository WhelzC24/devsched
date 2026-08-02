-- Publish institutional_events so the Academic Calendar refreshes live
-- when admins/instructors add, edit, or remove events.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'institutional_events'
  ) then
    alter publication supabase_realtime add table public.institutional_events;
  end if;
end $$;
