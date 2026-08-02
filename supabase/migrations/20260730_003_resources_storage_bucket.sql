-- Private Resources bucket for student file uploads.
-- Files live under {user_id}/ and are only accessible to their owner.
insert into storage.buckets (id, name, public)
values ('resources', 'resources', false)
on conflict (id) do nothing;

drop policy if exists "Users can read own resource files" on storage.objects;
create policy "Users can read own resource files"
on storage.objects for select to authenticated
using (bucket_id = 'resources' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users can upload own resource files" on storage.objects;
create policy "Users can upload own resource files"
on storage.objects for insert to authenticated
with check (bucket_id = 'resources' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users can delete own resource files" on storage.objects;
create policy "Users can delete own resource files"
on storage.objects for delete to authenticated
using (bucket_id = 'resources' and (storage.foldername(name))[1] = (select auth.uid())::text);
