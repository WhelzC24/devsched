alter table public.tasks add column max_points numeric(5,2) check (max_points>0 and max_points::text not in ('NaN','Infinity','-Infinity'));
alter table public.tasks add column max_points_locked boolean not null default false;
alter table public.assignment_review_history add column max_points numeric(5,2);
create function private.default_assignment_points() returns trigger language plpgsql set search_path='' as $$
begin
  if new.section_id is not null and new.project_id is null then new.max_points:=coalesce(new.max_points,100); end if;
  return new;
end $$;
create trigger default_assignment_points before insert on public.tasks for each row execute function private.default_assignment_points();

create function public.set_assignment_max_points(p_id uuid,p_expected_updated_at timestamptz,p_max_points numeric)
returns public.tasks language plpgsql security definer set search_path='' as $$
declare result public.tasks;
begin
  select * into result from public.tasks where id=p_id for update;
  if not private.can_review_assignment(p_id,auth.uid()) then raise exception 'Permission denied' using errcode='42501'; end if;
  if result.updated_at is distinct from p_expected_updated_at then raise exception 'Assignment changed. Reload before saving.' using errcode='40001'; end if;
  if p_max_points is null or p_max_points<=0 or p_max_points>999.99 or p_max_points::text in ('NaN','Infinity','-Infinity') then raise exception 'Maximum points must be between 0.01 and 999.99'; end if;
  if result.max_points_locked or exists(select 1 from public.assignment_submissions s where s.task_id=p_id and (s.grade is not null or exists(select 1 from public.assignment_review_history h where h.submission_id=s.id and h.grade is not null))) then
    if result.max_points is not null and result.max_points<>p_max_points then raise exception 'Maximum points are locked after grading'; end if;
    if exists(select 1 from public.assignment_submissions s where s.task_id=p_id and (s.grade>p_max_points or exists(select 1 from public.assignment_review_history h where h.submission_id=s.id and h.grade>p_max_points))) then raise exception 'Maximum points cannot invalidate existing scores'; end if;
  end if;
  update public.tasks set max_points=p_max_points,updated_at=clock_timestamp() where id=p_id returning * into result;
  return result;
end $$;
revoke all on function public.set_assignment_max_points(uuid,timestamptz,numeric) from public,anon;
grant execute on function public.set_assignment_max_points(uuid,timestamptz,numeric) to authenticated;

create function private.check_assignment_score() returns trigger language plpgsql set search_path='' as $$
declare maximum numeric;
begin
  select max_points into maximum from public.tasks where id=new.task_id;
  if new.grade is not null and (new.grade<0 or new.grade::text in ('NaN','Infinity','-Infinity') or (maximum is not null and new.grade>maximum)) then raise exception 'Score must be between zero and the assignment maximum'; end if;
  if new.grade is not null and maximum is not null then update public.tasks set max_points_locked=true where id=new.task_id; end if;
  return new;
end $$;
create trigger check_assignment_score before insert or update of grade on public.assignment_submissions for each row execute function private.check_assignment_score();

create function private.guard_assignment_points() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if old.max_points_locked and not new.max_points_locked then raise exception 'Maximum points are locked after grading'; end if;
  if old.max_points is distinct from new.max_points then
    if old.max_points_locked or exists(select 1 from public.assignment_submissions s where s.task_id=old.id and (s.grade is not null or exists(select 1 from public.assignment_review_history h where h.submission_id=s.id and h.grade is not null))) then
      if old.max_points is not null then raise exception 'Maximum points are locked after grading'; end if;
      if new.max_points is null or exists(select 1 from public.assignment_submissions s where s.task_id=old.id and (s.grade>new.max_points or exists(select 1 from public.assignment_review_history h where h.submission_id=s.id and h.grade>new.max_points))) then raise exception 'Maximum points cannot invalidate existing scores'; end if;
      new.max_points_locked:=true;
    end if;
  end if;
  return new;
end $$;
create trigger guard_assignment_points before update of max_points,max_points_locked on public.tasks for each row execute function private.guard_assignment_points();

create function private.snapshot_review_maximum() returns trigger language plpgsql security definer set search_path='' as $$
begin
  select t.max_points into new.max_points from public.tasks t join public.assignment_submissions s on s.task_id=t.id where s.id=new.submission_id;
  return new;
end $$;
create trigger snapshot_review_maximum before insert on public.assignment_review_history for each row execute function private.snapshot_review_maximum();
update public.tasks t set max_points_locked=true where t.max_points is not null and not t.max_points_locked
  and exists(select 1 from public.assignment_submissions s where s.task_id=t.id and (s.grade is not null or exists(select 1 from public.assignment_review_history h where h.submission_id=s.id and h.grade is not null)));
