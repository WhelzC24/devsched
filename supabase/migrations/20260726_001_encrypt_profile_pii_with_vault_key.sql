create schema if not exists private;
create extension if not exists pgcrypto with schema extensions;

do $$
begin
  if not exists (
    select 1
    from vault.decrypted_secrets
    where name = 'devsched_profile_pii_key'
  ) then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'devsched_profile_pii_key',
      'AES-256 key for DevSched profile PII encryption'
    );
  end if;
end $$;

alter table public.profiles
  add column if not exists full_name_encrypted bytea,
  add column if not exists email_encrypted bytea,
  add column if not exists student_id_encrypted bytea,
  add column if not exists department_encrypted bytea,
  add column if not exists year_level_encrypted bytea;

create or replace function private.profile_pii_key()
returns text
language sql
security definer
set search_path = vault, pg_temp
as $$
  select decrypted_secret
  from vault.decrypted_secrets
  where name = 'devsched_profile_pii_key'
  order by updated_at desc
  limit 1;
$$;

create or replace function private.encrypt_profile_value(value text)
returns bytea
language sql
security definer
set search_path = extensions, private, pg_temp
as $$
  select case
    when nullif(value, '') is null then null
    else extensions.pgp_sym_encrypt(value, private.profile_pii_key(), 'cipher-algo=aes256, compress-algo=0')
  end;
$$;

create or replace function private.decrypt_profile_value(value bytea)
returns text
language sql
security definer
set search_path = extensions, private, pg_temp
as $$
  select case
    when value is null then null
    else extensions.pgp_sym_decrypt(value, private.profile_pii_key())
  end;
$$;

update public.profiles
set
  full_name_encrypted = coalesce(full_name_encrypted, private.encrypt_profile_value(full_name)),
  email_encrypted = coalesce(email_encrypted, private.encrypt_profile_value(email)),
  student_id_encrypted = coalesce(student_id_encrypted, private.encrypt_profile_value(student_id)),
  department_encrypted = coalesce(department_encrypted, private.encrypt_profile_value(department)),
  year_level_encrypted = coalesce(year_level_encrypted, private.encrypt_profile_value(year_level));

create or replace function private.encrypt_profiles_pii_on_write()
returns trigger
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
begin
  if tg_op = 'INSERT' or new.full_name is distinct from old.full_name then
    if new.full_name is not null then
      new.full_name_encrypted := private.encrypt_profile_value(new.full_name);
    end if;
  end if;

  if tg_op = 'INSERT' or new.email is distinct from old.email then
    if new.email is not null then
      new.email_encrypted := private.encrypt_profile_value(new.email);
    end if;
  end if;

  if tg_op = 'INSERT' or new.student_id is distinct from old.student_id then
    if new.student_id is not null then
      new.student_id_encrypted := private.encrypt_profile_value(new.student_id);
    end if;
  end if;

  if tg_op = 'INSERT' or new.department is distinct from old.department then
    if new.department is not null then
      new.department_encrypted := private.encrypt_profile_value(new.department);
    end if;
  end if;

  if tg_op = 'INSERT' or new.year_level is distinct from old.year_level then
    if new.year_level is not null then
      new.year_level_encrypted := private.encrypt_profile_value(new.year_level);
    end if;
  end if;

  new.full_name := null;
  new.email := null;
  new.student_id := null;
  new.department := null;
  new.year_level := null;

  return new;
end;
$$;

drop trigger if exists profiles_encrypt_pii_on_write on public.profiles;
create trigger profiles_encrypt_pii_on_write
  before insert or update on public.profiles
  for each row execute function private.encrypt_profiles_pii_on_write();

update public.profiles
set full_name = null,
    email = null,
    student_id = null,
    department = null,
    year_level = null;

revoke all on function private.profile_pii_key() from public, anon, authenticated;
revoke all on function private.encrypt_profile_value(text) from public, anon, authenticated;
revoke all on function private.decrypt_profile_value(bytea) from public, anon, authenticated;
revoke all on function private.encrypt_profiles_pii_on_write() from public, anon, authenticated;
revoke select (full_name_encrypted, email_encrypted, student_id_encrypted, department_encrypted, year_level_encrypted) on public.profiles from anon, authenticated;

create or replace function public.get_profiles_decrypted(profile_ids uuid[])
returns table (
  id uuid,
  full_name text,
  email text,
  role text,
  student_id text,
  department text,
  year_level text,
  onboarding_completed boolean,
  created_at timestamptz
)
language sql
security definer
set search_path = public, private, pg_temp
as $$
  select
    p.id,
    private.decrypt_profile_value(p.full_name_encrypted) as full_name,
    private.decrypt_profile_value(p.email_encrypted) as email,
    p.role,
    private.decrypt_profile_value(p.student_id_encrypted) as student_id,
    private.decrypt_profile_value(p.department_encrypted) as department,
    private.decrypt_profile_value(p.year_level_encrypted) as year_level,
    p.onboarding_completed,
    p.created_at
  from public.profiles p
  where p.id = any(profile_ids)
    and auth.role() = 'authenticated';
$$;

create or replace function public.get_current_profile_decrypted()
returns table (
  id uuid,
  full_name text,
  email text,
  role text,
  student_id text,
  department text,
  year_level text,
  onboarding_completed boolean,
  created_at timestamptz
)
language sql
security definer
set search_path = public, private, pg_temp
as $$
  select *
  from public.get_profiles_decrypted(array[auth.uid()]);
$$;

create or replace function public.get_admin_profiles_decrypted()
returns table (
  id uuid,
  full_name text,
  email text,
  role text,
  student_id text,
  department text,
  year_level text,
  onboarding_completed boolean,
  created_at timestamptz
)
language sql
security definer
set search_path = public, private, pg_temp
as $$
  select
    p.id,
    private.decrypt_profile_value(p.full_name_encrypted) as full_name,
    private.decrypt_profile_value(p.email_encrypted) as email,
    p.role,
    private.decrypt_profile_value(p.student_id_encrypted) as student_id,
    private.decrypt_profile_value(p.department_encrypted) as department,
    private.decrypt_profile_value(p.year_level_encrypted) as year_level,
    p.onboarding_completed,
    p.created_at
  from public.profiles p
  where exists (
    select 1 from public.profiles current_profile
    where current_profile.id = auth.uid()
      and current_profile.role = 'admin'
  )
  order by private.decrypt_profile_value(p.full_name_encrypted) nulls last;
$$;

grant execute on function public.get_profiles_decrypted(uuid[]) to authenticated;
grant execute on function public.get_current_profile_decrypted() to authenticated;
grant execute on function public.get_admin_profiles_decrypted() to authenticated;
