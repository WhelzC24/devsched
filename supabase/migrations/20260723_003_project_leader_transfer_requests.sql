create table if not exists public.project_leader_transfer_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  requested_by uuid not null references public.profiles(id) on delete cascade,
  requested_to uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint project_leader_transfer_different_students check (requested_by <> requested_to)
);

create unique index if not exists project_leader_transfer_one_pending_per_project
  on public.project_leader_transfer_requests(project_id)
  where status = 'pending';

alter table public.project_leader_transfer_requests enable row level security;

drop policy if exists "Project teams can view leader transfer requests" on public.project_leader_transfer_requests;
create policy "Project teams can view leader transfer requests"
  on public.project_leader_transfer_requests
  for select
  to authenticated
  using (
    requested_by = (select auth.uid())
    or requested_to = (select auth.uid())
    or private.can_manage_project(project_id)
  );

drop policy if exists "Student leaders can request leader transfer" on public.project_leader_transfer_requests;
create policy "Student leaders can request leader transfer"
  on public.project_leader_transfer_requests
  for insert
  to authenticated
  with check (
    requested_by = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1
      from public.project_members pm
      join public.profiles p on p.id = pm.user_id
      where pm.project_id = project_leader_transfer_requests.project_id
        and pm.user_id = (select auth.uid())
        and pm.role in ('owner', 'manager')
        and p.role = 'student'
    )
    and exists (
      select 1
      from public.project_members pm
      join public.profiles p on p.id = pm.user_id
      where pm.project_id = project_leader_transfer_requests.project_id
        and pm.user_id = project_leader_transfer_requests.requested_to
        and p.role = 'student'
    )
  );

drop policy if exists "Requesters can cancel pending leader transfers" on public.project_leader_transfer_requests;
create policy "Requesters can cancel pending leader transfers"
  on public.project_leader_transfer_requests
  for update
  to authenticated
  using (requested_by = (select auth.uid()) and status = 'pending')
  with check (requested_by = (select auth.uid()) and status = 'cancelled');

create or replace function public.respond_to_leader_transfer_request(p_request_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = public, private
as $$
declare
  transfer_request public.project_leader_transfer_requests%rowtype;
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select * into transfer_request
  from public.project_leader_transfer_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Leader transfer request not found';
  end if;

  if transfer_request.status <> 'pending' then
    raise exception 'Leader transfer request is no longer pending';
  end if;

  if transfer_request.requested_to <> current_user_id then
    raise exception 'Only the requested replacement can respond';
  end if;

  if not p_accept then
    update public.project_leader_transfer_requests
    set status = 'declined', responded_at = now()
    where id = p_request_id;
    return;
  end if;

  if not exists (
    select 1
    from public.project_members pm
    join public.profiles p on p.id = pm.user_id
    where pm.project_id = transfer_request.project_id
      and pm.user_id = transfer_request.requested_to
      and p.role = 'student'
  ) then
    raise exception 'Replacement must be a student member of the project';
  end if;

  update public.project_members
  set role = 'member'
  where project_id = transfer_request.project_id
    and user_id <> transfer_request.requested_to
    and role in ('owner', 'manager')
    and exists (
      select 1 from public.profiles p
      where p.id = project_members.user_id and p.role = 'student'
    );

  update public.project_members
  set role = 'manager'
  where project_id = transfer_request.project_id
    and user_id = transfer_request.requested_to;

  update public.project_leader_transfer_requests
  set status = 'accepted', responded_at = now()
  where id = p_request_id;
end;
$$;

revoke all on function public.respond_to_leader_transfer_request(uuid, boolean) from public, anon;
grant execute on function public.respond_to_leader_transfer_request(uuid, boolean) to authenticated;

grant select, insert, update on public.project_leader_transfer_requests to authenticated;
