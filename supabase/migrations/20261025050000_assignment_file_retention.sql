-- Preserve object cleanup metadata after academic/account deletion.
alter table public.assignment_uploads drop constraint assignment_uploads_task_id_fkey;
alter table public.assignment_uploads alter column task_id drop not null;
alter table public.assignment_uploads add foreign key(task_id) references public.tasks(id) on delete set null;
alter table public.assignment_uploads drop constraint assignment_uploads_student_id_fkey;
alter table public.assignment_uploads alter column student_id drop not null;
alter table public.assignment_uploads add foreign key(student_id) references public.profiles(id) on delete set null;
create function private.expire_detached_assignment_file() returns trigger language plpgsql set search_path='' as $$
begin
  if new.task_id is null or new.student_id is null or (old.submission_id is not null and new.submission_id is null) then
    new.expires_at:=least(new.expires_at,clock_timestamp());
  end if;
  return new;
end $$;
create trigger expire_detached_assignment_file before update on public.assignment_uploads for each row execute function private.expire_detached_assignment_file();
