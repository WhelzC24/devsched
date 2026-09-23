create or replace function public.notify_course_announcement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.post_type = 'announcement' then
    insert into public.notifications(user_id, type, title, message, link)
    select distinct enrollment.student_id,
      'announcement',
      new.title,
      'A new announcement was posted in your course workspace.',
      '/courses/' || new.section_id::text
    from public.enrollments enrollment
    where enrollment.section_id = new.section_id
      and enrollment.student_id <> new.author_id;
  end if;

  return new;
end
$$;

revoke all on function public.notify_course_announcement() from public, anon, authenticated;

drop trigger if exists notify_course_announcement on public.course_posts;
create trigger notify_course_announcement
after insert on public.course_posts
for each row execute function public.notify_course_announcement();
