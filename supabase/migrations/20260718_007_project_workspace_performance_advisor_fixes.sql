-- Address project workspace performance advisor findings.

create index if not exists project_comments_author_idx
  on public.project_comments(author_id);

create index if not exists project_activity_actor_idx
  on public.project_activity(actor_id);

drop policy if exists "project_comments_members_insert" on public.project_comments;
create policy "project_comments_members_insert"
on public.project_comments for insert to authenticated
with check (
  author_id = (select auth.uid())
  and (private.is_project_member(project_id) or private.can_manage_project(project_id))
);

drop policy if exists "project_comments_authors_update" on public.project_comments;
create policy "project_comments_authors_update"
on public.project_comments for update to authenticated
using (author_id = (select auth.uid()))
with check (author_id = (select auth.uid()));

drop policy if exists "project_comments_authors_delete" on public.project_comments;
create policy "project_comments_authors_delete"
on public.project_comments for delete to authenticated
using (author_id = (select auth.uid()));

drop policy if exists "project_activity_members_insert" on public.project_activity;
create policy "project_activity_members_insert"
on public.project_activity for insert to authenticated
with check (
  (actor_id is null or actor_id = (select auth.uid()))
  and (private.is_project_member(project_id) or private.can_manage_project(project_id))
);
