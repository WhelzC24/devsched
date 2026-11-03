alter table public.projects
  add column review_outcome text check(review_outcome in('accepted','returned')),
  add column review_revision bigint,
  add column review_feedback text,
  add column reviewed_by uuid references public.profiles(id) on delete set null,
  add column reviewed_at timestamptz;
create table public.project_review_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  operation_id uuid not null,
  actor_id uuid references public.profiles(id) on delete set null,
  outcome text not null check(outcome in('accepted','returned')),
  reviewed_revision bigint not null,
  applied_revision bigint not null,
  feedback text not null,
  created_at timestamptz not null default now(),
  unique(project_id,operation_id),
  unique(project_id,applied_revision)
);
alter table public.project_review_events enable row level security;
revoke all on public.project_review_events from public,anon,authenticated;
grant select on public.project_review_events to authenticated;
create policy project_review_read on public.project_review_events for select to authenticated
  using(private.can_view_project_submission(project_id));

create function private.guard_project_review_columns() returns trigger
language plpgsql set search_path='' as $$
begin
  if current_user in('anon','authenticated') then
    if (tg_op='INSERT' and (new.review_outcome is not null or new.review_revision is not null or new.review_feedback is not null or new.reviewed_by is not null or new.reviewed_at is not null))
      or (tg_op='UPDATE' and row(new.review_outcome,new.review_revision,new.review_feedback,new.reviewed_by,new.reviewed_at)
        is distinct from row(old.review_outcome,old.review_revision,old.review_feedback,old.reviewed_by,old.reviewed_at)) then
      raise exception 'Project review must use the authorized transition.' using errcode='42501';
    end if;
  end if;
  return new;
end$$;
revoke all on function private.guard_project_review_columns() from public,anon,authenticated;
create trigger a_project_review_columns before insert or update on public.projects for each row execute function private.guard_project_review_columns();

alter table public.project_activity drop constraint if exists project_activity_action_check;
alter table public.project_activity add constraint project_activity_action_check check(action in(
  'created_project','added_task','updated_task','moved_task','commented','added_member','updated_project','changed_leader','posted_announcement','submitted','unsubmitted','reviewed_project','returned_project'));
create policy project_review_activity_server_only on public.project_activity as restrictive
  for insert to authenticated with check(action not in('reviewed_project','returned_project'));

create function public.review_course_project(p_project_id uuid,p_action text,p_expected_revision bigint,p_operation_id uuid,p_feedback text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid(); target_course uuid; c public.course_sections; p public.projects;
  prior public.project_review_events; outcome text; feedback text:=coalesce(p_feedback,''); replayed boolean:=false;
begin
  if actor is null or not private.is_active_account(actor) then raise exception 'Active course review permission is required.' using errcode='42501';end if;
  if p_action is null or p_action not in('accept','return') or p_expected_revision is null or p_expected_revision<0 or p_operation_id is null or length(feedback)>5000 then
    raise exception 'Invalid project review request.' using errcode='22023';end if;
  select section_id into target_course from public.projects where id=p_project_id;
  if target_course is null then raise exception 'Only a handled course project can be reviewed.' using errcode='42501';end if;
  -- SHARE prevents course reassignment/archive without blocking the SHARE
  -- lock acquired by concurrent student submission/task guards.
  select * into c from public.course_sections where id=target_course for share;
  if c.id is null or not exists(select 1 from public.profiles staff where staff.id=actor
    and (staff.role='admin' or (staff.role='instructor' and c.instructor_id=actor))) then
    raise exception 'Current course review permission is required.' using errcode='42501';end if;
  if c.archived_at is not null then raise exception 'Archived courses cannot review projects.' using errcode='42501';end if;
  select * into p from public.projects where id=p_project_id for update;
  if p.id is null or p.section_id is distinct from target_course then raise exception 'Project course changed. Refresh before reviewing.' using errcode='PT409';end if;
  if p.archived_at is not null or p.status='inactive' then raise exception 'Archived or inactive projects cannot be reviewed.' using errcode='42501';end if;
  outcome:=case when p_action='accept' then 'accepted' else 'returned' end;
  select * into prior from public.project_review_events where project_id=p.id and operation_id=p_operation_id;
  if found then
    if prior.actor_id is distinct from actor or prior.outcome<>outcome or prior.reviewed_revision<>p_expected_revision or prior.feedback<>feedback then
      raise exception 'Review operation was used for a different request.' using errcode='22023';end if;
    replayed:=true;
  else
    if p.submission_revision<>p_expected_revision or p.submission_state<>'submitted' then
      raise exception 'Project submission revision changed. Refresh before reviewing.' using errcode='PT409';end if;
    if p_action='accept' and p.review_revision=p.submission_revision and p.review_outcome='accepted' then
      raise exception 'This project is already accepted. Refresh before reviewing.' using errcode='PT409';end if;
    update public.projects set submission_revision=submission_revision+1,
      submission_state=case when p_action='return' then 'in_progress' else 'submitted' end,
      submitted_by=case when p_action='return' then null else submitted_by end,
      submitted_at=case when p_action='return' then null else submitted_at end,
      review_outcome=outcome,review_revision=submission_revision+1,review_feedback=feedback,reviewed_by=actor,reviewed_at=now()
      where id=p.id returning * into p;
    insert into public.project_review_events(project_id,operation_id,actor_id,outcome,reviewed_revision,applied_revision,feedback)
      values(p.id,p_operation_id,actor,outcome,p_expected_revision,p.submission_revision,feedback) returning * into prior;
    insert into public.project_activity(project_id,actor_id,action,summary,metadata)
      values(p.id,actor,case when p_action='accept' then 'reviewed_project' else 'returned_project' end,
        case when p_action='accept' then 'accepted the submitted project' else 'returned the project for student revision' end,
        jsonb_build_object('review_id',prior.id,'reviewed_revision',p_expected_revision,'submission_revision',p.submission_revision));
    insert into public.notifications(user_id,type,title,message,link)
      select distinct m.user_id,'project_update',
        case when p_action='accept' then 'Project accepted' else 'Project returned for revision' end,
        case when p_action='accept' then 'Your instructor accepted the submitted project.' else 'Open your project to read the feedback and revise your work.' end,
        '/projects/'||p.id::text||'?section=overview'
      from public.project_members m join public.profiles student on student.id=m.user_id and student.role='student'
      join public.enrollments e on e.student_id=m.user_id and e.section_id=p.section_id
      where m.project_id=p.id and private.is_active_account(m.user_id);
  end if;
  return jsonb_build_object('project_id',p.id,'submission_state',p.submission_state,'submission_revision',p.submission_revision,
    'submitted_by',p.submitted_by,'submitted_at',p.submitted_at,'review_outcome',p.review_outcome,'review_revision',p.review_revision,
    'review_feedback',p.review_feedback,'reviewed_by',p.reviewed_by,'reviewed_at',p.reviewed_at,'replayed',replayed,'outcome',to_jsonb(prior));
end$$;
revoke all on function public.review_course_project(uuid,text,bigint,uuid,text) from public,anon,authenticated;
grant execute on function public.review_course_project(uuid,text,bigint,uuid,text) to authenticated;
do $$begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then alter publication supabase_realtime add table public.project_review_events;end if;
end$$;
