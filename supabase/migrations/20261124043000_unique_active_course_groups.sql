create function private.guard_unique_active_course_group()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  group_project public.projects;
  member_id uuid;
begin
  if tg_table_name = 'project_members' then
    if tg_op = 'UPDATE' and new.project_id = old.project_id and new.user_id = old.user_id then
      return new;
    end if;

    select p.* into group_project from public.projects p where p.id = new.project_id;
    member_id := new.user_id;
  else
    if new.section_id is not distinct from old.section_id
      and new.project_type is not distinct from old.project_type
      and old.archived_at is null and old.status is distinct from 'inactive' then
      return new;
    end if;
    group_project := new;
  end if;

  if group_project.section_id is null or group_project.project_type is distinct from 'group'
    or group_project.archived_at is not null or group_project.status = 'inactive' then
    return new;
  end if;

  -- Serialize membership additions and group reactivation within one course.
  perform 1 from public.course_sections c where c.id = group_project.section_id for no key update;

  if exists (
    select 1
    from public.project_members m
    join public.projects p on p.id = m.project_id
    join public.profiles student on student.id = m.user_id and student.role = 'student'
    where p.section_id = group_project.section_id and p.id <> group_project.id
      and p.project_type = 'group' and p.archived_at is null and p.status is distinct from 'inactive'
      and (
        (tg_table_name = 'project_members' and m.user_id = member_id
          and not exists (select 1 from public.project_members current_member
            where current_member.project_id = group_project.id and current_member.user_id = member_id))
        or (tg_table_name = 'projects' and exists (select 1 from public.project_members current_member
          where current_member.project_id = group_project.id and current_member.user_id = m.user_id))
      )
  ) then
    raise exception 'A student already belongs to another active group in this course.' using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function private.guard_unique_active_course_group() from public, anon, authenticated;

create trigger enforce_unique_active_course_group_member
before insert or update of project_id, user_id on public.project_members
for each row execute function private.guard_unique_active_course_group();

create trigger enforce_unique_active_course_group_restore
before update of archived_at, status, section_id, project_type on public.projects
for each row execute function private.guard_unique_active_course_group();
