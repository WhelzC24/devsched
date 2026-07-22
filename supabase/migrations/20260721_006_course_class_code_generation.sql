create schema if not exists private;

create or replace function private.set_course_section_class_code()
returns trigger
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_code text;
begin
  if new.class_code is not null then
    new.class_code = upper(trim(new.class_code));
    return new;
  end if;

  loop
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    exit when not exists (
      select 1 from public.course_sections where class_code = v_code
    );
  end loop;

  new.class_code = v_code;
  return new;
end;
$$;

drop trigger if exists set_course_section_class_code on public.course_sections;
create trigger set_course_section_class_code
  before insert on public.course_sections
  for each row execute function private.set_course_section_class_code();
