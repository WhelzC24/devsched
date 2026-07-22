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
    from public.projects pr
    where pr.id = transfer_request.project_id
      and pr.archived_at is null
  ) then
    raise exception 'Archived projects cannot transfer leadership';
  end if;

  if not exists (
    select 1
    from public.project_members pm
    join public.profiles p on p.id = pm.user_id
    where pm.project_id = transfer_request.project_id
      and pm.user_id = transfer_request.requested_by
      and pm.role in ('owner', 'manager')
      and p.role = 'student'
  ) then
    raise exception 'Requester is no longer the current group leader';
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
