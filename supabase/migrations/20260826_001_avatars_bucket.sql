-- Profile pictures.
--
-- `profiles.avatar_url` already existed but was never written to by anything, so
-- every avatar in the app fell back to initials. This adds the storage side.
--
-- The bucket is PUBLIC on purpose. Avatars are shown to other people by design —
-- classmates on a course roster, members of a project board, comment authors — so
-- read access is not a secret worth protecting. Signed URLs would mean minting and
-- refreshing a URL per avatar per render, which defeats HTTP caching and breaks the
-- offline story the PWA depends on. Writes stay locked to the owner, which is the
-- part that actually matters.
--
-- Object paths are `<user-id>/<filename>`, matching the convention already used by
-- the `resources` bucket, so `storage.foldername(name))[1]` is the owner's id.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152, -- 2 MB. Avatars render at 96px or smaller; this is generous already.
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Anyone may read. The bucket being public already allows this through the
-- `/object/public/` route, but an explicit SELECT policy is still needed for
-- `list()` calls and keeps the intent visible to anyone auditing policies.
drop policy if exists "Avatars are publicly readable" on storage.objects;
create policy "Avatars are publicly readable"
  on storage.objects for select
  using (bucket_id = 'avatars');

-- Writes are owner-only. `(select auth.uid())` rather than a bare `auth.uid()` so
-- Postgres evaluates it once per statement instead of once per row.
drop policy if exists "Users can upload own avatar" on storage.objects;
create policy "Users can upload own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can update own avatar" on storage.objects;
create policy "Users can update own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete own avatar" on storage.objects;
create policy "Users can delete own avatar"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
