-- Separate instructor oversight from student project work.

-- Student membership in a course project must come from that course section's
-- enrollment. Non-student rows are handled by the cleanup below.
do $$
declare
  invalid_member record;
begin
  select project.id as project_id, project.name, member.user_id
  into invalid_member
  from public.projects as project
  join public.project_members as member on member.project_id = project.id
  join public.profiles as profile on profile.id = member.user_id
  where project.section_id is not null
    and profile.role = 'student'
    and not exists (
      select 1
      from public.enrollments as enrollment
      where enrollment.section_id = project.section_id
        and enrollment.student_id = member.user_id
    )
  limit 1;

  if found then
    raise exception 'Course project "%" (%) includes student % who is not enrolled in its section; repair it before applying this migration',
      invalid_member.name, invalid_member.project_id, invalid_member.user_id;
  end if;
end
$$;

-- Removing legacy instructor memberships is safe only after every group has
-- exactly one student leader. Repair ambiguous rows before rerunning.
do $$
declare
  invalid_project record;
begin
  select
    project.id,
    project.name,
    count(member.user_id) filter (
      where profile.role = 'student'
        and coalesce(member.role, 'member') in ('owner', 'manager')
    ) as leader_count
  into invalid_project
  from public.projects as project
  left join public.project_members as member on member.project_id = project.id
  left join public.profiles as profile on profile.id = member.user_id
  where project.project_type = 'group'
  group by project.id, project.name
  having count(member.user_id) filter (
    where profile.role = 'student'
      and coalesce(member.role, 'member') in ('owner', 'manager')
  ) <> 1
  limit 1;

  if found then
    raise exception 'Group project "%" (%) has % student leaders; repair it before applying this migration',
      invalid_project.name, invalid_project.id, invalid_project.leader_count;
  end if;
end
$$;

-- Remove only the verified legacy demo task requested by the product owner.
delete from public.tasks as task
using public.projects as project, public.profiles as creator
where task.id = '269a8116-415c-4615-95b1-b59e0193d860'::uuid
  and task.title = 'Review final documentation'
  and task.project_id = project.id
  and project.id = '1fe5b45e-cc0a-44e9-860a-f008ca210724'::uuid
  and creator.id = task.created_by
  and creator.role = 'instructor';

-- Instructors observe projects through their course/creator relationship. They
-- are not project workers or leaders.
delete from public.project_members as member
using public.profiles as profile
where profile.id = member.user_id
  and profile.role <> 'student';

update public.tasks as task
set assigned_to = null
where task.project_id is not null
  and task.assigned_to is not null
  and not exists (
    select 1
    from public.project_members as member
    join public.profiles as profile on profile.id = member.user_id
    where member.project_id = task.project_id
      and member.user_id = task.assigned_to
      and profile.role = 'student'
  );

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.tasks'::regclass
      and conname = 'tasks_one_scope'
  ) then
    alter table public.tasks
      add constraint tasks_one_scope
      check (not (project_id is not null and section_id is not null));
  end if;
end
$$;

create or replace function public.ensure_student_project_member()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.profiles
    where id = new.user_id and role = 'student'
  ) then
    raise exception 'Project members and leaders must be students';
  end if;
  return new;
end
$$;

drop trigger if exists ensure_student_project_member on public.project_members;
create trigger ensure_student_project_member
before insert or update of user_id, role on public.project_members
for each row execute function public.ensure_student_project_member();

revoke all on function public.ensure_student_project_member() from public, anon, authenticated;

create or replace function private.add_project_owner_membership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.created_by is not null and exists (
    select 1 from public.profiles
    where id = new.created_by and role = 'student'
  ) then
    insert into public.project_members(project_id, user_id, role)
    values (new.id, new.created_by, 'owner')
    on conflict (project_id, user_id) do nothing;
  end if;
  return new;
end
$$;

revoke all on function private.add_project_owner_membership() from public, anon, authenticated;

drop trigger if exists add_project_owner_membership_trigger on public.projects;
create trigger add_project_owner_membership_trigger
after insert on public.projects
for each row execute function private.add_project_owner_membership();

create or replace function private.can_view_project(project_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.projects as project
    where project.id = project_uuid
      and (
        (project.created_by = (select auth.uid()) and project.section_id is null)
        or exists (
          select 1 from public.project_members as member
          where member.project_id = project.id
            and member.user_id = (select auth.uid())
        )
        or exists (
          select 1 from public.course_sections as section
          where section.id = project.section_id
            and section.instructor_id = (select auth.uid())
        )
        or exists (
          select 1 from public.profiles as actor
          where actor.id = (select auth.uid()) and actor.role = 'admin'
        )
      )
  )
$$;

create or replace function private.can_manage_project_work(project_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.project_members as member
    join public.profiles as actor on actor.id = member.user_id
    join public.projects as project on project.id = member.project_id
    where member.project_id = project_uuid
      and member.user_id = (select auth.uid())
      and actor.role = 'student'
      and coalesce(member.role, 'member') in ('owner', 'manager')
      and project.archived_at is null
      and coalesce(project.status, 'active') <> 'inactive'
  )
$$;

create or replace function private.is_active_student_project_member(project_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.project_members as member
    join public.profiles as actor on actor.id = member.user_id
    join public.projects as project on project.id = member.project_id
    where member.project_id = project_uuid
      and member.user_id = (select auth.uid())
      and actor.role = 'student'
      and project.archived_at is null
      and coalesce(project.status, 'active') <> 'inactive'
  )
$$;

create or replace function private.can_administer_course_project(project_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles as actor
    where actor.id = (select auth.uid()) and actor.role = 'admin'
  )
  or exists (
    select 1
    from public.projects as project
    join public.course_sections as section on section.id = project.section_id
    where project.id = project_uuid
      and section.instructor_id = (select auth.uid())
  )
$$;

create or replace function private.can_announce_project(project_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles as actor
    where actor.id = (select auth.uid()) and actor.role = 'admin'
  )
  or exists (
    select 1
    from public.projects as project
    join public.course_sections as section on section.id = project.section_id
    where project.id = project_uuid
      and section.instructor_id = (select auth.uid())
  )
  or exists (
    select 1
    from public.projects as project
    join public.profiles as creator on creator.id = project.created_by
    where project.id = project_uuid
      and project.created_by = (select auth.uid())
      and project.section_id is null
      and creator.role = 'instructor'
  )
$$;

create or replace function private.can_manage_project_membership(project_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.projects as project
    where project.id = project_uuid
      and project.section_id is null
      and (
        private.can_manage_project_work(project_uuid)
        or exists (
          select 1 from public.profiles as actor
          where actor.id = (select auth.uid()) and actor.role = 'admin'
        )
      )
  )
$$;

-- Compatibility for existing policies that use the former broad helper.
create or replace function private.can_manage_project(project_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select private.can_manage_project_work(project_uuid)
    or private.can_administer_course_project(project_uuid)
    or private.can_announce_project(project_uuid)
$$;

revoke all on function private.can_view_project(uuid) from public, anon;
revoke all on function private.can_manage_project_work(uuid) from public, anon;
revoke all on function private.is_active_student_project_member(uuid) from public, anon;
revoke all on function private.can_administer_course_project(uuid) from public, anon;
revoke all on function private.can_announce_project(uuid) from public, anon;
revoke all on function private.can_manage_project_membership(uuid) from public, anon;
revoke all on function private.can_manage_project(uuid) from public, anon;
grant execute on function private.can_view_project(uuid) to authenticated;
grant execute on function private.can_manage_project_work(uuid) to authenticated;
grant execute on function private.is_active_student_project_member(uuid) to authenticated;
grant execute on function private.can_administer_course_project(uuid) to authenticated;
grant execute on function private.can_announce_project(uuid) to authenticated;
grant execute on function private.can_manage_project_membership(uuid) to authenticated;
grant execute on function private.can_manage_project(uuid) to authenticated;

drop policy if exists "Users can view own projects" on public.projects;
create policy "Users can view own projects"
on public.projects for select to authenticated
using (private.can_view_project(id));

drop policy if exists "Users can create course-scoped projects" on public.projects;
create policy "Users can create course-scoped projects"
on public.projects for insert to authenticated
with check (
  created_by = (select auth.uid())
  and (
    exists (
      select 1 from public.profiles as actor
      where actor.id = (select auth.uid())
        and actor.role = 'admin'
    )
    or (
      section_id is null
      and exists (
        select 1 from public.profiles as actor
        where actor.id = (select auth.uid())
          and actor.role = 'student'
      )
    )
    or (
      section_id is not null
      and exists (
        select 1 from public.course_sections as section
        join public.profiles as actor on actor.id = (select auth.uid())
        where section.id = projects.section_id
          and section.instructor_id = (select auth.uid())
          and actor.role = 'instructor'
      )
    )
  )
);

drop policy if exists "Users can update own projects" on public.projects;
create policy "Users can update own projects"
on public.projects for update to authenticated
using (
  private.can_administer_course_project(id)
  or (
    section_id is null
    and created_by = (select auth.uid())
    and exists (
      select 1 from public.profiles as actor
      where actor.id = (select auth.uid()) and actor.role = 'student'
    )
  )
)
with check (
  private.can_administer_course_project(id)
  or (
    section_id is null
    and created_by = (select auth.uid())
    and exists (
      select 1 from public.profiles as actor
      where actor.id = (select auth.uid()) and actor.role = 'student'
    )
  )
);

drop policy if exists "Creators and admins can delete projects" on public.projects;
create policy "Creators and admins can delete projects"
on public.projects for delete to authenticated
using (
  private.can_administer_course_project(id)
  or (
    section_id is null
    and created_by = (select auth.uid())
    and exists (
      select 1 from public.profiles as actor
      where actor.id = (select auth.uid()) and actor.role = 'student'
    )
  )
);

drop policy if exists "Project members can view team roster" on public.project_members;
create policy "Project members can view team roster"
on public.project_members for select to authenticated
using (private.can_view_project(project_id));

drop policy if exists "Project managers can add members" on public.project_members;
create policy "Project managers can add members"
on public.project_members for insert to authenticated
with check (private.can_manage_project_membership(project_id));

drop policy if exists "Project managers can remove members" on public.project_members;
create policy "Project managers can remove members"
on public.project_members for delete to authenticated
using (private.can_manage_project_membership(project_id));

drop policy if exists "Instructors and admins can update member roles" on public.project_members;
drop policy if exists "Project managers can update member roles" on public.project_members;
create policy "Member roles change through validated operations"
on public.project_members for update to authenticated
using (false)
with check (false);

create or replace function public.ensure_project_task_student_assignee()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.project_id is not null and new.assigned_to is not null and not exists (
    select 1
    from public.project_members as member
    join public.profiles as profile on profile.id = member.user_id
    join public.projects as project on project.id = member.project_id
    where member.project_id = new.project_id
      and member.user_id = new.assigned_to
      and profile.role = 'student'
      and (
        project.project_type = 'group'
        or coalesce(member.role, 'member') in ('owner', 'manager')
      )
  ) then
    raise exception 'Project tasks can only be assigned to eligible student project members';
  end if;
  return new;
end
$$;

drop trigger if exists ensure_project_task_student_assignee on public.tasks;
create trigger ensure_project_task_student_assignee
before insert or update of project_id, assigned_to on public.tasks
for each row execute function public.ensure_project_task_student_assignee();

revoke all on function public.ensure_project_task_student_assignee() from public, anon, authenticated;

drop policy if exists "Users can view own tasks" on public.tasks;
create policy "Users can view own tasks"
on public.tasks for select to authenticated
using (
  (project_id is null and section_id is null and created_by = (select auth.uid()))
  or (project_id is not null and private.can_view_project(project_id))
  or (
    project_id is null and section_id is not null
    and (
      exists (
        select 1 from public.enrollments as enrollment
        where enrollment.section_id = tasks.section_id
          and enrollment.student_id = (select auth.uid())
      )
      or exists (
        select 1 from public.course_sections as section
        where section.id = tasks.section_id
          and section.instructor_id = (select auth.uid())
      )
      or exists (
        select 1 from public.profiles as actor
        where actor.id = (select auth.uid()) and actor.role = 'admin'
      )
    )
  )
);

drop policy if exists "Users can create tasks" on public.tasks;
create policy "Users can create tasks"
on public.tasks for insert to authenticated
with check (
  created_by = (select auth.uid())
  and (
    (project_id is null and section_id is null and assigned_to is null)
    or (
      project_id is null and section_id is not null and assigned_to is null
      and (
        exists (
          select 1 from public.course_sections as section
          where section.id = tasks.section_id
            and section.instructor_id = (select auth.uid())
        )
        or exists (
          select 1 from public.profiles as actor
          where actor.id = (select auth.uid()) and actor.role = 'admin'
        )
      )
    )
    or (
      project_id is not null and section_id is null
      and (
        private.can_manage_project_work(project_id)
        or exists (
          select 1 from public.profiles as actor
          where actor.id = (select auth.uid()) and actor.role = 'admin'
        )
      )
    )
  )
);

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

drop trigger if exists enforce_task_update_authority on public.tasks;
create trigger enforce_task_update_authority
before update on public.tasks
for each row execute function public.enforce_task_update_authority();

revoke all on function public.enforce_task_update_authority() from public, anon, authenticated;

drop policy if exists "Users can update own tasks" on public.tasks;
create policy "Users can update own tasks"
on public.tasks for update to authenticated
using (
  (project_id is null and section_id is null and created_by = (select auth.uid()))
  or (
    project_id is null and section_id is not null
    and (
      exists (
        select 1 from public.course_sections as section
        where section.id = tasks.section_id
          and section.instructor_id = (select auth.uid())
      )
      or exists (
        select 1 from public.profiles as actor
        where actor.id = (select auth.uid()) and actor.role = 'admin'
      )
    )
  )
  or (
    project_id is not null
    and (
      (created_by = (select auth.uid()) and private.can_manage_project_work(project_id))
      or (
        assigned_to = (select auth.uid())
        and private.is_active_student_project_member(project_id)
      )
      or exists (
        select 1 from public.profiles as actor
        where actor.id = (select auth.uid()) and actor.role = 'admin'
      )
    )
  )
)
with check (
  (project_id is null and section_id is null and created_by = (select auth.uid()))
  or (
    project_id is null and section_id is not null
    and (
      exists (
        select 1 from public.course_sections as section
        where section.id = tasks.section_id
          and section.instructor_id = (select auth.uid())
      )
      or exists (
        select 1 from public.profiles as actor
        where actor.id = (select auth.uid()) and actor.role = 'admin'
      )
    )
  )
  or (
    project_id is not null
    and (
      (created_by = (select auth.uid()) and private.can_manage_project_work(project_id))
      or (
        assigned_to = (select auth.uid())
        and private.is_active_student_project_member(project_id)
      )
      or exists (
        select 1 from public.profiles as actor
        where actor.id = (select auth.uid()) and actor.role = 'admin'
      )
    )
  )
);

drop policy if exists "Users can delete own tasks" on public.tasks;
create policy "Users can delete own tasks"
on public.tasks for delete to authenticated
using (
  (project_id is null and section_id is null and created_by = (select auth.uid()))
  or (
    project_id is null and section_id is not null
    and (
      exists (
        select 1 from public.course_sections as section
        where section.id = tasks.section_id
          and section.instructor_id = (select auth.uid())
      )
      or exists (
        select 1 from public.profiles as actor
        where actor.id = (select auth.uid()) and actor.role = 'admin'
      )
    )
  )
  or (
    project_id is not null
    and (
      (
        created_by = (select auth.uid())
        and private.can_manage_project_work(project_id)
      )
      or exists (
        select 1 from public.profiles as actor
        where actor.id = (select auth.uid()) and actor.role = 'admin'
      )
    )
  )
);

create or replace function public.update_course_project_roster(
  p_project_id uuid,
  p_member_ids uuid[],
  p_leader_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  project_row public.projects%rowtype;
  current_leader_id uuid;
  requested_count integer;
  enrolled_count integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Not authenticated';
  end if;

  select * into project_row
  from public.projects
  where id = p_project_id
  for update;

  if not found or project_row.section_id is null then
    raise exception 'Course project not found';
  end if;

  if not private.can_administer_course_project(p_project_id) then
    raise exception 'Only the responsible instructor can manage this project group';
  end if;

  select count(distinct member_id) into requested_count
  from unnest(coalesce(p_member_ids, array[]::uuid[])) as member_id;

  select count(distinct enrollment.student_id) into enrolled_count
  from public.enrollments as enrollment
  where enrollment.section_id = project_row.section_id
    and enrollment.student_id = any(coalesce(p_member_ids, array[]::uuid[]))
    and exists (
      select 1 from public.profiles as profile
      where profile.id = enrollment.student_id and profile.role = 'student'
    );

  if requested_count = 0 or requested_count <> enrolled_count then
    raise exception 'Every project member must be an enrolled student';
  end if;

  if project_row.project_type = 'group' then
    if p_leader_id is null or not (p_leader_id = any(p_member_ids)) then
      raise exception 'Select a retained student Group Leader';
    end if;
  elsif requested_count <> 1 then
    raise exception 'An individual project must have exactly one student owner';
  end if;

  select member.user_id into current_leader_id
  from public.project_members as member
  join public.profiles as profile on profile.id = member.user_id
  where member.project_id = p_project_id
    and member.role in ('owner', 'manager')
    and profile.role = 'student'
  limit 1;

  perform set_config('devsched.course_roster_update', 'on', true);

  update public.tasks as task
  set assigned_to = null
  where task.project_id = p_project_id
    and task.assigned_to is not null
    and not (task.assigned_to = any(p_member_ids))
    and task.status not in ('completed', 'cancelled');

  delete from public.project_members as member
  where member.project_id = p_project_id
    and not (member.user_id = any(p_member_ids));

  insert into public.project_members(project_id, user_id, role)
  select
    p_project_id,
    member_id,
    case
      when project_row.project_type = 'individual' then 'owner'
      when member_id = p_leader_id then 'manager'
      else 'member'
    end
  from unnest(p_member_ids) as member_id
  on conflict (project_id, user_id) do update
  set role = excluded.role;

  insert into public.project_activity(project_id, actor_id, action, summary, metadata)
  values (
    p_project_id,
    (select auth.uid()),
    'updated_project',
    'updated the official project group',
    jsonb_build_object(
      'member_ids', to_jsonb(p_member_ids),
      'leader_id', p_leader_id,
      'previous_leader_id', current_leader_id
    )
  );
end
$$;

revoke all on function public.update_course_project_roster(uuid, uuid[], uuid) from public, anon;
grant execute on function public.update_course_project_roster(uuid, uuid[], uuid) to authenticated;

create or replace function public.create_course_project(
  p_section_id uuid,
  p_name text,
  p_project_type text,
  p_due_date date,
  p_member_ids uuid[],
  p_leader_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  created_project_id uuid;
  requested_count integer;
  enrolled_count integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1
    from public.course_sections as section
    where section.id = p_section_id
      and (
        section.instructor_id = (select auth.uid())
        or exists (
          select 1 from public.profiles as actor
          where actor.id = (select auth.uid()) and actor.role = 'admin'
        )
      )
  ) then
    raise exception 'Only the responsible instructor can create this course project';
  end if;

  if nullif(trim(p_name), '') is null then
    raise exception 'Project name is required';
  end if;

  if p_project_type not in ('individual', 'group') then
    raise exception 'Project type must be individual or group';
  end if;

  select count(distinct member_id) into requested_count
  from unnest(coalesce(p_member_ids, array[]::uuid[])) as member_id;

  select count(distinct enrollment.student_id) into enrolled_count
  from public.enrollments as enrollment
  where enrollment.section_id = p_section_id
    and enrollment.student_id = any(coalesce(p_member_ids, array[]::uuid[]))
    and exists (
      select 1 from public.profiles as profile
      where profile.id = enrollment.student_id and profile.role = 'student'
    );

  if requested_count = 0 or requested_count <> enrolled_count then
    raise exception 'Every project member must be an enrolled student';
  end if;

  if p_project_type = 'group' then
    if p_leader_id is null or not (p_leader_id = any(p_member_ids)) then
      raise exception 'Select an enrolled student Group Leader';
    end if;
  elsif requested_count <> 1 then
    raise exception 'An individual project must have exactly one student owner';
  end if;

  insert into public.projects(name, section_id, created_by, project_type, due_date, status)
  values (trim(p_name), p_section_id, (select auth.uid()), p_project_type, p_due_date, 'active')
  returning id into created_project_id;

  insert into public.project_members(project_id, user_id, role)
  select
    created_project_id,
    member_id,
    case
      when p_project_type = 'individual' then 'owner'
      when member_id = p_leader_id then 'manager'
      else 'member'
    end
  from unnest(p_member_ids) as member_id;

  insert into public.project_activity(project_id, actor_id, action, summary, metadata)
  values (
    created_project_id,
    (select auth.uid()),
    'created_project',
    case
      when p_project_type = 'individual' then 'created an individual course project'
      else 'created a course group project'
    end,
    jsonb_build_object('member_ids', to_jsonb(p_member_ids), 'leader_id', p_leader_id)
  );

  return created_project_id;
end
$$;

revoke all on function public.create_course_project(uuid, text, text, date, uuid[], uuid) from public, anon;
grant execute on function public.create_course_project(uuid, text, text, date, uuid[], uuid) to authenticated;

create or replace function public.create_individual_course_projects(
  p_section_id uuid,
  p_names text[],
  p_due_date date,
  p_student_ids uuid[]
)
returns uuid[]
language plpgsql
security definer
set search_path = public
as $$
declare
  item_index integer;
  created_ids uuid[] := array[]::uuid[];
begin
  if coalesce(cardinality(p_names), 0) = 0
     or cardinality(p_names) <> cardinality(p_student_ids) then
    raise exception 'Each individual project needs one name and one student owner';
  end if;

  if (select count(distinct student_id) from unnest(p_student_ids) as student_id)
     <> cardinality(p_student_ids) then
    raise exception 'Each student may receive only one project in this batch';
  end if;

  for item_index in 1..cardinality(p_student_ids) loop
    created_ids := array_append(
      created_ids,
      public.create_course_project(
        p_section_id,
        p_names[item_index],
        'individual',
        p_due_date,
        array[p_student_ids[item_index]],
        p_student_ids[item_index]
      )
    );
  end loop;

  return created_ids;
end
$$;

revoke all on function public.create_individual_course_projects(uuid, text[], date, uuid[]) from public, anon;
grant execute on function public.create_individual_course_projects(uuid, text[], date, uuid[]) to authenticated;
