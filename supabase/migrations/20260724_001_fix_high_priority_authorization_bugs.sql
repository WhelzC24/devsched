create or replace function public.prevent_profile_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  current_profile_role text;
begin
  if new.role is distinct from old.role then
    if auth.uid() is null then
      return new;
    end if;

    select role into current_profile_role
    from public.profiles
    where id = (select auth.uid());

    if current_profile_role <> 'admin' then
      raise exception 'Only administrators can change account roles.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists prevent_profile_role_escalation on public.profiles;
create trigger prevent_profile_role_escalation
before update of role on public.profiles
for each row
execute function public.prevent_profile_role_escalation();

revoke all on function public.prevent_profile_role_escalation() from public, anon, authenticated;

create or replace function private.can_manage_project(project_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.projects p
    where p.id = project_uuid
      and p.created_by = (select auth.uid())
  )
  or exists (
    select 1
    from public.project_members pm
    where pm.project_id = project_uuid
      and pm.user_id = (select auth.uid())
      and coalesce(pm.role, 'member') in ('owner', 'manager')
  )
  or exists (
    select 1
    from public.profiles pr
    where pr.id = (select auth.uid())
      and pr.role = 'admin'
  )
  or exists (
    select 1
    from public.projects p
    join public.course_sections cs on cs.id = p.section_id
    where p.id = project_uuid
      and cs.instructor_id = (select auth.uid())
  );
$$;

drop policy if exists "Users can view own projects" on public.projects;
create policy "Users can view own projects"
  on public.projects
  for select
  to authenticated
  using (
    created_by = (select auth.uid())
    or private.is_project_member(id)
    or exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
    or exists (
      select 1
      from public.course_sections cs
      where cs.id = projects.section_id
        and cs.instructor_id = (select auth.uid())
    )
  );

drop policy if exists "Users can create tasks" on public.tasks;
create policy "Users can create tasks"
  on public.tasks
  for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and (
      (project_id is null and section_id is null)
      or (
        project_id is not null
        and section_id is null
        and private.can_manage_project(project_id)
      )
      or (
        project_id is null
        and section_id is not null
        and (
          exists (
            select 1
            from public.course_sections cs
            where cs.id = tasks.section_id
              and cs.instructor_id = (select auth.uid())
          )
          or exists (
            select 1
            from public.profiles p
            where p.id = (select auth.uid())
              and p.role = 'admin'
          )
        )
      )
    )
  );

create or replace function public.get_course_class_code(p_section_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_class_code text;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select cs.class_code into v_class_code
  from public.course_sections cs
  where cs.id = p_section_id
    and (
      cs.instructor_id = (select auth.uid())
      or exists (
        select 1
        from public.profiles p
        where p.id = (select auth.uid())
          and p.role = 'admin'
      )
    );

  if not found then
    raise exception 'Class code is only visible to administrators and assigned instructors.';
  end if;

  return v_class_code;
end;
$$;

revoke all on function public.get_course_class_code(uuid) from public, anon;
grant execute on function public.get_course_class_code(uuid) to authenticated;

revoke select on public.course_sections from authenticated, anon;
grant select (id, name, code, instructor_id, created_at, year_level, section) on public.course_sections to authenticated;
grant insert, update, delete on public.course_sections to authenticated;
