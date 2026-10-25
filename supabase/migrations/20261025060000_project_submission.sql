-- Project submission is separate from task-derived progress and deadline health.
alter table public.projects
  add column submission_state text not null default 'in_progress' check(submission_state in ('in_progress','submitted')),
  add column submission_revision bigint not null default 0 check(submission_revision >= 0),
  add column submitted_by uuid references public.profiles(id) on delete set null,
  add column submitted_at timestamptz;

alter table public.project_activity drop constraint if exists project_activity_action_check;
alter table public.project_activity add constraint project_activity_action_check
  check(action in ('created_project','added_task','updated_task','moved_task','commented','added_member','updated_project','changed_leader','posted_announcement','submitted','unsubmitted'));
create policy submission_activity_server_only on public.project_activity as restrictive
  for insert to authenticated with check(action not in ('submitted','unsubmitted'));

create table public.project_submission_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  operation_id uuid not null,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check(action in ('submit','unsubmit')),
  expected_revision bigint not null,
  submission_revision bigint not null,
  completed_tasks bigint not null,
  cancelled_tasks bigint not null,
  created_at timestamptz not null default now(),
  unique(project_id,operation_id),
  unique(project_id,submission_revision)
);
alter table public.project_submission_events enable row level security;
revoke all on public.project_submission_events from public,anon,authenticated;
grant select on public.project_submission_events to authenticated;

create function private.can_view_project_submission(project_uuid uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select private.is_active_account(auth.uid()) and private.can_view_project(project_uuid)
    and exists(select 1 from public.projects p where p.id=project_uuid and (
      p.section_id is null
      or exists(select 1 from public.enrollments e where e.section_id=p.section_id and e.student_id=auth.uid())
      or exists(select 1 from public.course_sections c where c.id=p.section_id and c.instructor_id=auth.uid())
      or exists(select 1 from public.profiles a where a.id=auth.uid() and a.role='admin')));
$$;
revoke all on function private.can_view_project_submission(uuid) from public,anon;
grant execute on function private.can_view_project_submission(uuid) to authenticated;
create policy submission_history_read on public.project_submission_events for select to authenticated
  using(private.can_view_project_submission(project_id));

-- Invoker security distinguishes direct client writes from trusted server RPCs.
-- No caller-settable configuration flag can bypass this guard.
create function private.guard_project_submission_columns() returns trigger
language plpgsql set search_path='' as $$
begin
  if current_user in ('authenticated','anon') then
    if tg_op='INSERT' then
      if new.submission_state<>'in_progress' or new.submission_revision<>0 or new.submitted_by is not null or new.submitted_at is not null then
        raise exception 'Project submission must use the authorized transition.' using errcode='42501';
      end if;
    elsif row(new.submission_state,new.submission_revision,new.submitted_by,new.submitted_at)
      is distinct from row(old.submission_state,old.submission_revision,old.submitted_by,old.submitted_at) then
      raise exception 'Project submission must use the authorized transition.' using errcode='42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger a_project_submission_columns before insert or update on public.projects
  for each row execute function private.guard_project_submission_columns();
revoke all on function private.guard_project_submission_columns() from public,anon,authenticated;

-- Every task or roster mutation takes the same parent lock as submission. Parent
-- cascade deletion sees no parent row and remains permitted by existing RLS.
create function private.is_task_assignee_cleanup(old_task public.tasks,new_task public.tasks)
returns boolean language sql security definer set search_path='' as $$
  select pg_trigger_depth()>1 and old_task.assigned_to is not null and new_task.assigned_to is null
    and not exists(select 1 from public.profiles where id=old_task.assigned_to)
    and (to_jsonb(old_task)-array['assigned_to','updated_at'])=(to_jsonb(new_task)-array['assigned_to','updated_at']);
$$;
revoke all on function private.is_task_assignee_cleanup(public.tasks,public.tasks) from public,anon;
grant execute on function private.is_task_assignee_cleanup(public.tasks,public.tasks) to authenticated;

create function private.lock_project_submission_work() returns trigger
language plpgsql security definer set search_path='' as $$
declare old_project uuid; new_project uuid; target uuid; state text;
begin
  if tg_op<>'INSERT' then old_project:=old.project_id; end if;
  if tg_op<>'DELETE' then new_project:=new.project_id; end if;
  for target in select distinct value from unnest(array[old_project,new_project]) value where value is not null order by value loop
    select p.submission_state into state from public.projects p where p.id=target for update;
    if found and tg_table_name='tasks' and state='submitted' then
      if tg_op='UPDATE' and private.is_task_assignee_cleanup(old::public.tasks,new::public.tasks) then return new; end if;
      -- Auth account deletion cascades authored tasks while the course project
      -- survives. A direct DELETE has depth1 and an existing Auth parent.
      if tg_op='DELETE' and pg_trigger_depth()>1 and old.created_by is not null
        and not exists(select 1 from auth.users where id=old.created_by) then
        return old;
      end if;
      raise exception 'Project is submitted. Unsubmit it before changing tasks.' using errcode='42501';
    end if;
  end loop;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function private.lock_project_submission_work() from public,anon,authenticated;
create trigger a_project_submission_task_guard before insert or update or delete on public.tasks
  for each row execute function private.lock_project_submission_work();
create trigger a_project_submission_roster_lock before insert or update or delete on public.project_members
  for each row execute function private.lock_project_submission_work();

-- Preserve existing update authority, with the same narrow FK-cleanup exception.
create or replace function public.enforce_task_update_authority()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.id is distinct from old.id
     or new.created_at is distinct from old.created_at
     or new.created_by is distinct from old.created_by
     or new.project_id is distinct from old.project_id
     or new.section_id is distinct from old.section_id then
    raise exception 'Task ownership and scope cannot be changed';
  end if;

  if private.is_task_assignee_cleanup(old::public.tasks,new::public.tasks) then return new; end if;

  if old.project_id is null and old.section_id is null and new.assigned_to is not null then
    raise exception 'Personal tasks cannot be assigned';
  end if;

  if old.section_id is not null and new.assigned_to is not null then
    raise exception 'Course assignments cannot use project assignees';
  end if;

  if old.project_id is not null then
    if current_setting('devsched.course_roster_update', true) = 'on'
       and private.can_administer_course_project(old.project_id)
       and new.assigned_to is null
       and row(new.title, new.description, new.status, new.priority, new.due_date,
               new.course)
           is not distinct from
           row(old.title, old.description, old.status, old.priority, old.due_date,
               old.course) then
      return new;
    end if;

    if exists (
      select 1 from public.profiles as actor
      where actor.id = (select auth.uid()) and actor.role = 'admin'
    ) then
      return new;
    end if;

    if old.created_by = (select auth.uid())
       and private.can_manage_project_work(old.project_id) then
      return new;
    end if;

    if old.assigned_to = (select auth.uid())
       and private.is_active_student_project_member(old.project_id) then
      if row(new.title, new.description, new.priority, new.due_date,
             new.assigned_to, new.course)
         is distinct from
         row(old.title, old.description, old.priority, old.due_date,
             old.assigned_to, old.course) then
        raise exception 'Assigned students may update project task status only';
      end if;
      return new;
    end if;

    raise exception 'Only the student task creator or assignee can update a project task';
  end if;

  return new;
end
$$;

create function public.set_project_submission(p_project_id uuid,p_action text,p_expected_revision bigint,p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  project public.projects%rowtype;
  event public.project_submission_events%rowtype;
  leader_ids uuid[];
  completed bigint; cancelled bigint; open_tasks bigint;
  replayed boolean := false;
begin
  if actor is null or not private.is_active_account(actor) then
    raise exception 'An active account is required.' using errcode='42501';
  end if;
  select * into project from public.projects where id=p_project_id for update;
  if not found then raise exception 'Project access is unavailable.' using errcode='42501'; end if;
  perform 1 from public.profiles where id=actor and role='student' for share;
  if not found then
    raise exception 'Only the current student leader or individual owner may submit or unsubmit.' using errcode='42501';
  end if;
  -- All legacy owner/manager candidates count; ambiguous leadership fails closed.
  select array_agg(m.user_id order by m.user_id) into leader_ids from public.project_members m
    join public.profiles a on a.id=m.user_id and a.role='student'
    where m.project_id=p_project_id and m.role in ('owner','manager');
  if coalesce(cardinality(leader_ids),0)<>1 or leader_ids[1]<>actor then
    raise exception 'Only one current student leader or individual owner may submit; ambiguous leadership must be repaired.' using errcode='42501';
  end if;
  if project.section_id is not null then
    perform 1 from public.enrollments where section_id=project.section_id and student_id=actor for share;
    if not found then raise exception 'Current course enrollment is required for project access.' using errcode='42501'; end if;
  end if;
  if project.archived_at is not null or project.status='inactive' then
    raise exception 'Archived or inactive projects cannot change submission state.' using errcode='42501';
  end if;
  if p_operation_id is null or p_action is null or p_action not in ('submit','unsubmit') or p_expected_revision is null or p_expected_revision<0 then
    raise exception 'Invalid submission transition request.' using errcode='22023';
  end if;
  select * into event from public.project_submission_events where project_id=p_project_id and operation_id=p_operation_id;
  if found then
    if event.actor_id is distinct from actor or event.action<>p_action or event.expected_revision<>p_expected_revision then
      raise exception 'Submission operation was already used for a different request.' using errcode='22023';
    end if;
    replayed:=true;
  else
    if project.submission_revision<>p_expected_revision then
      raise exception 'Project submission revision changed. Refresh before trying again.' using errcode='PT409';
    end if;
    if (p_action='submit' and project.submission_state<>'in_progress') or (p_action='unsubmit' and project.submission_state<>'submitted') then
      raise exception 'Project submission state changed. Refresh before trying again.' using errcode='PT409';
    end if;
  end if;
  select count(*) filter(where status='completed'),count(*) filter(where status='cancelled'),
    count(*) filter(where coalesce(status,'todo') not in ('completed','cancelled'))
    into completed,cancelled,open_tasks from public.tasks where project_id=p_project_id;
  if not replayed then
    if p_action='submit' then
      if open_tasks>0 then raise exception 'Finish all open tasks before submitting.' using errcode='22023'; end if;
      if completed=0 then raise exception 'At least one completed task is required before submitting.' using errcode='22023'; end if;
    end if;
    update public.projects set submission_state=case when p_action='submit' then 'submitted' else 'in_progress' end,
      submission_revision=submission_revision+1,
      submitted_by=case when p_action='submit' then actor else null end,
      submitted_at=case when p_action='submit' then now() else null end
      where id=p_project_id returning * into project;
    insert into public.project_submission_events(project_id,operation_id,actor_id,action,expected_revision,submission_revision,completed_tasks,cancelled_tasks)
      values(p_project_id,p_operation_id,actor,p_action,p_expected_revision,project.submission_revision,completed,cancelled) returning * into event;
    insert into public.project_activity(project_id,actor_id,action,summary,metadata)
      values(p_project_id,actor,case when p_action='submit' then 'submitted' else 'unsubmitted' end,
        case when p_action='submit' then 'submitted the project' else 'unsubmitted the project and reopened task editing' end,
        jsonb_build_object('operation_id',p_operation_id,'submission_revision',project.submission_revision,'completed_tasks',completed,'cancelled_tasks',cancelled));
  end if;
  return jsonb_build_object('project_id',p_project_id,'submission_state',project.submission_state,
    'submission_revision',project.submission_revision,'submitted_by',project.submitted_by,'submitted_at',project.submitted_at,
    'completed_tasks',completed,'cancelled_tasks',cancelled,'open_tasks',open_tasks,'replayed',replayed,'outcome',to_jsonb(event));
end;
$$;
revoke all on function public.set_project_submission(uuid,text,bigint,uuid) from public,anon;
grant execute on function public.set_project_submission(uuid,text,bigint,uuid) to authenticated;

do $$ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime' and not puballtables)
    and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='project_submission_events') then
    alter publication supabase_realtime add table public.project_submission_events;
  end if;
end $$;
