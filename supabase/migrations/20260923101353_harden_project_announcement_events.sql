revoke all on function public.publish_project_announcement_events() from public, anon, authenticated;

create index if not exists project_announcements_author_id_idx
  on public.project_announcements(author_id);
