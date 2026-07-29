-- Restrict profile grants to least privilege (no DELETE for authenticated users)
revoke all privileges on profiles from authenticated;
grant select, insert, update on profiles to authenticated;
grant select on profiles to anon;
-- Only service_role retains full control
grant all privileges on profiles to service_role;
