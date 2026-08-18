-- Web Push subscriptions: one row per browser/device a user has enabled
-- notifications on. Endpoint is the push service's unique subscription URL;
-- p256dh/auth are the subscription's encryption keys (per the W3C Push API).
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

create index idx_push_subscriptions_user on public.push_subscriptions(user_id);

alter table public.push_subscriptions enable row level security;

create policy "push_subscriptions_select_own"
  on public.push_subscriptions
  for select
  to authenticated
  using (user_id = auth.uid());

create policy "push_subscriptions_insert_own"
  on public.push_subscriptions
  for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "push_subscriptions_delete_own"
  on public.push_subscriptions
  for delete
  to authenticated
  using (user_id = auth.uid());

-- No update policy: the client deletes and re-inserts on subscription change
-- (e.g. browser rotates the endpoint), matching how the Push API itself
-- treats subscriptions as immutable once created.
