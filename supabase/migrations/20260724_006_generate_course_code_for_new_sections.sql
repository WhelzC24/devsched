create or replace function private.set_course_section_class_code()
returns trigger
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_code text;
begin
  if new.class_code is null then
    loop
      v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
      exit when not exists (
        select 1 from public.course_sections where class_code = v_code
      );
    end loop;

    new.class_code = v_code;
  else
    new.class_code = upper(trim(new.class_code));
  end if;

  if new.code is null or btrim(new.code) = '' then
    new.code = 'DSC-' || new.class_code;
  else
    new.code = upper(trim(new.code));
  end if;

  return new;
end;
$$;
