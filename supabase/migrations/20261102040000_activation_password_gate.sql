-- GoTrue can initialize an invite with an unusable random password hash. Track
-- replacement of that exact initial hash instead of testing for an empty hash.
create table private.course_activation_passwords (
  user_id uuid primary key references auth.users(id) on delete cascade,
  initial_fingerprint text not null,
  setup_fingerprint text,
  completed_at timestamptz
);
alter table private.course_activation_passwords enable row level security;
revoke all on private.course_activation_passwords from public,anon,authenticated;

create function private.capture_course_activation_password() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from private.course_activation_requests where email=lower(trim(new.email))) then
    insert into private.course_activation_passwords(user_id,initial_fingerprint)
      values(new.id,md5(coalesce(new.encrypted_password,''))) on conflict(user_id) do nothing;
  end if;
  return new;
end$$;
revoke all on function private.capture_course_activation_password() from public,anon,authenticated;
create trigger capture_course_activation_password after insert or update of invited_at on auth.users
  for each row execute function private.capture_course_activation_password();

create or replace function private.course_activation_needs_password(p_user uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.course_activation_passwords where user_id=p_user and completed_at is null);
$$;

-- GoTrue also replaces its generated hash when verifying an invitation. Take
-- a new checkpoint after email verification; only a subsequent password update
-- can complete setup. Client metadata cannot mark activation complete.
create function public.begin_course_password_setup() returns boolean
language plpgsql security definer set search_path='' as $$
declare fingerprint text;
begin
  select md5(coalesce(encrypted_password,'')) into fingerprint from auth.users
    where id=auth.uid() and email_confirmed_at is not null and deleted_at is null and (banned_until is null or banned_until<now());
  if fingerprint is null then raise exception 'Verify the activation email first.' using errcode='42501';end if;
  update private.course_activation_passwords set setup_fingerprint=fingerprint where user_id=auth.uid() and completed_at is null;
  return found;
end$$;
create function public.complete_course_password_setup() returns void
language plpgsql security definer set search_path='' as $$
declare pending private.course_activation_passwords; fingerprint text;
begin
  select * into pending from private.course_activation_passwords where user_id=auth.uid() for update;
  if pending.user_id is null then raise exception 'No pending activation.' using errcode='42501';end if;
  if pending.completed_at is not null then return;end if;
  select md5(encrypted_password) into fingerprint from auth.users where id=auth.uid() and email_confirmed_at is not null
    and coalesce(encrypted_password,'')<>'' and deleted_at is null and (banned_until is null or banned_until<now());
  if fingerprint is null or pending.setup_fingerprint is null or fingerprint=pending.setup_fingerprint then
    raise exception 'Set a new password before completing activation.' using errcode='42501';end if;
  update private.course_activation_passwords set completed_at=now() where user_id=auth.uid();
end$$;
revoke all on function public.begin_course_password_setup(),public.complete_course_password_setup() from public,anon,authenticated;
grant execute on function public.begin_course_password_setup(),public.complete_course_password_setup() to authenticated;
