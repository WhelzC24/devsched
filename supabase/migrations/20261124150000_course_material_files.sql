alter table public.course_materials add column if not exists file_name text;

create table private.course_material_file_cleanup (
  storage_path text primary key,
  queued_at timestamptz not null default now()
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'course-material-files', 'course-material-files', false, 10485760,
  array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'image/jpeg', 'image/png']
)
on conflict (id) do nothing;

create policy course_material_file_upload on storage.objects for insert to authenticated
with check (
  bucket_id = 'course-material-files'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and name ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}/[a-f0-9-]{36}/(pdf|docx|xlsx|pptx|jpg|jpeg|png)$'
  and exists (
    select 1 from public.course_sections cs
    where cs.id::text = (storage.foldername(storage.objects.name))[1] and cs.archived_at is null
      and (cs.instructor_id = (select auth.uid()) or exists (
        select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'
      ))
  )
);

create policy course_material_file_read on storage.objects for select to authenticated
using (
  bucket_id = 'course-material-files'
  and (
    owner_id = (select auth.uid())::text and exists (
      select 1 from public.course_sections cs
      where cs.id::text = (storage.foldername(storage.objects.name))[1]
        and (cs.instructor_id = (select auth.uid()) or exists (
          select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'
        ))
    )
    or exists (
      select 1 from public.course_materials m where m.file_path = storage.objects.name
        and storage.objects.name like m.section_id::text || '/' || m.created_by::text || '/' || m.id::text || '/%'
    )
  )
);

create or replace function private.check_course_material_file()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if (new.id, new.section_id, new.created_by, new.file_path, new.file_name)
       is not distinct from (old.id, old.section_id, old.created_by, old.file_path, old.file_name) then
      return new;
    end if;
  end if;
  if new.file_path is not null and (
    nullif(btrim(new.file_name), '') is null
    or length(new.file_name) > 255
    or new.file_path !~ ('^' || new.section_id || '/' || new.created_by || '/' || new.id || '/(pdf|docx|xlsx|pptx|jpg|jpeg|png)$')
  ) then
    raise exception 'Course material file is unavailable.' using errcode = '23514';
  end if;
  if new.file_path is not null then
    perform 1 from storage.objects o where o.bucket_id = 'course-material-files'
      and o.name = new.file_path and o.owner_id = new.created_by::text for update;
    if not found or exists (
      select 1 from private.course_material_file_cleanup q where q.storage_path = new.file_path
    ) then
      raise exception 'Course material file is unavailable.' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger check_course_material_file before insert or update on public.course_materials
for each row execute function private.check_course_material_file();
