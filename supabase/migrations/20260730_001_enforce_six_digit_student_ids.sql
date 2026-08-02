create or replace function private.encrypt_profiles_pii_on_write()
returns trigger
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
begin
  if new.student_id is not null and new.student_id !~ '^\d{6}$' then
    raise exception 'Student ID must be exactly 6 digits';
  end if;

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

revoke all on function private.encrypt_profiles_pii_on_write() from public, anon, authenticated;
