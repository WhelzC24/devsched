-- Tighten audit_logs INSERT policy.
-- Previously: any authenticated user could insert rows with ANY user_id
-- (WITH CHECK true) — enabling spoofed audit trails.
-- Now: users may only log their own events, or system/pre-auth events
-- (user_id IS NULL, used for failed-login and anonymous event logging).
-- SELECT policies (own rows + admin view-all) are unchanged.

drop policy if exists "Authenticated users can insert audit logs" on audit_logs;

create policy "Users can insert own audit logs"
  on audit_logs
  for insert to authenticated
  with check (user_id is null or user_id = auth.uid());
