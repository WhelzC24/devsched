-- Catch any legacy role-targeted announcement copies written during the small
-- window before the client-insert policy was tightened. Preserve each
-- recipient's personal read state before deleting the duplicate row.
with legacy_copies as (
  select
    personal.id as personal_id,
    personal.user_id,
    personal.read,
    broadcast.id as broadcast_id
  from public.notifications as personal
  join public.notifications as broadcast
    on broadcast.user_id is null
    and broadcast.audience in ('students', 'instructors')
    and personal.type = broadcast.type
    and personal.title = broadcast.title
    and personal.message = broadcast.message
    and coalesce(personal.link, '') = coalesce(broadcast.link, '')
    and personal.created_at = broadcast.created_at
  where personal.user_id is not null
    and personal.audience is null
), preserved_receipts as (
  insert into public.notification_reads (notification_id, user_id)
  select broadcast_id, user_id
  from legacy_copies
  where read
  on conflict do nothing
)
delete from public.notifications as personal
using legacy_copies
where personal.id = legacy_copies.personal_id;
