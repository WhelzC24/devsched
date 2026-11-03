-- Enable separately with starts_at=clock_timestamp() during authorized rollout.
-- The cutoff avoids a burst of historical overdue assignment notifications.
create table private.assignment_followup_config (
  id boolean primary key default true check(id),
  enabled boolean not null default false,
  starts_at timestamptz not null default now()
);
insert into private.assignment_followup_config(id) values(true);
create table private.assignment_followup_log (
  task_id uuid not null references public.tasks(id) on delete cascade,
  deadline timestamptz not null,
  instructor_id uuid not null references public.profiles(id) on delete cascade,
  notification_id uuid not null,
  created_at timestamptz not null default now(),
  primary key(task_id,deadline,instructor_id)
);
revoke all on private.assignment_followup_config,private.assignment_followup_log from public,anon,authenticated;

create function private.check_assignment_followups()
returns void language plpgsql security definer set search_path='' as $$
declare
  cutoff timestamptz;
  c public.course_sections;
  assignment public.tasks;
  missing_count integer;
  notification uuid;
begin
  select starts_at into cutoff from private.assignment_followup_config where id and enabled;
  if not found then return; end if;
  -- Match lifecycle lock order. Busy courses/tasks are retried on the next run.
  for c in select course.* from public.course_sections course
    join public.profiles teacher on teacher.id=course.instructor_id and teacher.role='instructor'
    where course.archived_at is null and private.is_active_account(teacher.id)
      and exists(select 1 from public.tasks t where t.section_id=course.id and t.project_id is null
        and t.status is distinct from 'cancelled' and t.due_date between cutoff and now()
        and not exists(select 1 from private.assignment_followup_log l
          where l.task_id=t.id and l.deadline=t.due_date and l.instructor_id=course.instructor_id))
    order by course.id for share of course skip locked loop
    for assignment in select t.* from public.tasks t
      where t.section_id=c.id and t.project_id is null and t.status is distinct from 'cancelled'
        and t.due_date between cutoff and now()
        and not exists(select 1 from private.assignment_followup_log l
          where l.task_id=t.id and l.deadline=t.due_date and l.instructor_id=c.instructor_id)
      order by t.id for share of t skip locked loop
      select count(*) into missing_count from public.enrollments e
        join public.profiles student on student.id=e.student_id and student.role='student'
        where e.section_id=c.id and not exists(select 1 from public.assignment_submissions s
          where s.task_id=assignment.id and s.student_id=e.student_id and s.status in('submitted','graded'));
      if missing_count=0 then continue; end if;
      notification:=gen_random_uuid();
      insert into private.assignment_followup_log(task_id,deadline,instructor_id,notification_id)
        values(assignment.id,assignment.due_date,c.instructor_id,notification)
        on conflict do nothing;
      if found then
        insert into public.notifications(id,user_id,type,title,message,link,source_task_id,source_section_id)
          values(notification,c.instructor_id,'assignment_follow_up','Assignment follow-up: '||assignment.title,
            'At the deadline check, '||missing_count||case when missing_count=1 then ' enrolled student had' else ' enrolled students had' end
              ||' missing or returned work. Open the assignment for the latest status.',
            '/courses/'||c.id::text||'#assignment-'||assignment.id::text,assignment.id,c.id);
      end if;
    end loop;
  end loop;
end $$;
revoke all on function private.check_assignment_followups() from public,anon,authenticated;

-- Reuse the existing opt-in email outbox, account/access checks and push path.
create or replace function private.email_types() returns text[] language sql immutable
set search_path='' as $$ select array['task_assigned','task_completed','task_due_soon',
  'project_update','project_announcement','new_enrollment','new_event','system_alert',
  'urgent_admin','info','announcement','emergency','holiday','assignment_follow_up']::text[] $$;
revoke all on function private.email_types() from public,anon,authenticated;
select cron.schedule('devsched-assignment-followups','*/15 * * * *','select private.check_assignment_followups();');
