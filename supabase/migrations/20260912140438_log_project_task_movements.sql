-- The task UPDATE is still authorized by its existing RLS policy. This trigger
-- only inserts immutable transition evidence after that update succeeds.
-- A creator/assignee may no longer be a project member, so activity INSERT RLS
-- cannot be used as an additional task-update permission check.
create or replace function private.log_project_task_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  -- Unauthenticated maintenance writes have no human actor; do not invent one.
  if actor is null then return new; end if;
  insert into public.project_activity (project_id, actor_id, action, summary, metadata)
  values (
    new.project_id, actor, 'moved_task',
    pg_catalog.format('moved task "%s" from %s to %s', new.title, old.status, new.status),
    pg_catalog.jsonb_build_object('task_id', new.id, 'old_status', old.status, 'new_status', new.status)
  );
  return new;
end;
$$;

-- Trigger-only function in the non-exposed schema, not a callable client RPC.
revoke all on function private.log_project_task_movement() from public, anon, authenticated;

drop trigger if exists log_project_task_movement on public.tasks;
create trigger log_project_task_movement
after update of status on public.tasks
for each row
when (
  new.project_id is not null
  and new.project_id is not distinct from old.project_id
  and new.status is distinct from old.status
)
execute function private.log_project_task_movement();
