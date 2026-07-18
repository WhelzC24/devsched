-- Move project owner-membership trigger function out of exposed public RPC schema.

create schema if not exists private;

create or replace function private.add_project_owner_membership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.created_by is not null then
    insert into public.project_members(project_id, user_id, role)
    values (new.id, new.created_by, 'owner')
    on conflict (project_id, user_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists add_project_owner_membership_trigger on public.projects;
create trigger add_project_owner_membership_trigger
  after insert on public.projects
  for each row execute function private.add_project_owner_membership();

drop function if exists public.add_project_owner_membership();
