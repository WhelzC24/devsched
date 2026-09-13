-- Run using scripts/test-project-movements.mjs against its disposable fixture.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
update public.tasks set status = 'in_progress' where id = '20000000-0000-0000-0000-000000000001';
do $$ begin
  assert (select count(*) from public.project_activity) = 1, 'movement must be recorded';
  assert (select actor_id = auth.uid() and action = 'moved_task'
    and metadata->>'old_status' = 'todo' and metadata->>'new_status' = 'in_progress'
    and metadata->>'task_id' = '20000000-0000-0000-0000-000000000001'
    from public.project_activity), 'actor and transition metadata';
end $$;
update public.tasks set status = 'in_progress' where id = '20000000-0000-0000-0000-000000000001';
do $$ begin assert (select count(*) from public.project_activity) = 1, 'same status must not duplicate'; end $$;
savepoint before_completion;
update public.tasks set status = 'completed' where id = '20000000-0000-0000-0000-000000000001';
do $$ begin
  assert (select count(*) from public.project_activity) = 2, 'second transition';
  assert (select count(*) from public.notifications) = 1, 'completion notification only once';
end $$;
rollback to before_completion;
do $$ begin
  assert (select count(*) from public.project_activity) = 1, 'activity rolls back';
  assert (select count(*) from public.notifications) = 0, 'notification rolls back';
  assert (select status from public.tasks where id = '20000000-0000-0000-0000-000000000001') = 'in_progress', 'task rolls back';
end $$;
-- An unrelated viewer can see the fixture but cannot update the task.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
update public.tasks set status = 'completed' where id = '20000000-0000-0000-0000-000000000001';
do $$ begin assert (select count(*) from public.project_activity) = 1, 'denied update must not log'; end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
update public.tasks set status = 'completed' where id = '20000000-0000-0000-0000-000000000002';
do $$ begin assert (select count(*) from public.project_activity) = 1, 'personal task must not log'; end $$;
update public.tasks set status = 'completed' where id = '20000000-0000-0000-0000-000000000001';
update public.tasks set status = 'completed' where id = '20000000-0000-0000-0000-000000000001';
do $$ begin
  assert (select count(*) from public.project_activity) = 2, 'creator transition and retry';
  assert (select count(*) from public.notifications) = 1, 'retry must not duplicate notification';
  assert not has_function_privilege('authenticated', 'private.log_project_task_movement()', 'execute'), 'trigger function must not be callable by clients';
end $$;
-- A rejected activity insert must reject its task update as well.
reset role;
alter table public.project_activity add constraint reject_review_for_test
  check (metadata->>'new_status' <> 'under_review');
set local role authenticated;
do $$ begin
  begin
    update public.tasks set status = 'under_review' where id = '20000000-0000-0000-0000-000000000001';
    raise exception 'expected the activity constraint to reject this update';
  exception when check_violation then null;
  end;
  assert (select status from public.tasks where id = '20000000-0000-0000-0000-000000000001') = 'completed', 'failed activity insert must roll back task';
  assert (select count(*) from public.project_activity) = 2, 'failed insert must leave no movement';
end $$;
rollback;
