create or replace function public.touch_project_comment_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_catalog
as $$
begin
  new.updated_at = now();
  return new;
end
$$;

drop trigger if exists touch_project_comment_updated_at on public.project_comments;
create trigger touch_project_comment_updated_at
before update on public.project_comments
for each row execute function public.touch_project_comment_updated_at();
