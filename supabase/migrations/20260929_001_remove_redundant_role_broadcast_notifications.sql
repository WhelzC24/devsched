-- Role-targeted broadcasts are shared notification rows. Older client builds
-- also inserted a matching personal row for every recipient, so each recipient
-- saw the same announcement twice. Retain the shared broadcast and remove only
-- personal rows that exactly match it, including their creation timestamp.
--
-- A read personal copy is converted to a per-user broadcast receipt first, so
-- removing the redundant row does not make the announcement unread again.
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
