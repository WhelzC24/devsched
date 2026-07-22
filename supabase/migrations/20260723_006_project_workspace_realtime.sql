do $$
declare
  realtime_table text;
begin
  foreach realtime_table in array array[
    'projects',
    'project_members',
    'tasks',
    'project_comments',
    'project_activity',
    'project_leader_transfer_requests'
  ]
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = realtime_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', realtime_table);
    end if;
  end loop;
end $$;
