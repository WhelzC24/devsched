-- Ensure hosted projects publish notification inserts and updates even when
-- the original notification migration was skipped or partially applied.
do $$
begin
  if to_regclass('public.notifications') is null then
    raise exception 'public.notifications must exist before enabling realtime';
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    execute 'alter publication supabase_realtime add table public.notifications';
  end if;
end
$$;
