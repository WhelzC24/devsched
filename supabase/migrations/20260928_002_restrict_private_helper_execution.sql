-- The authenticated role needs schema usage for RLS and trigger helpers, but
-- helper functions must not inherit PostgreSQL's default PUBLIC EXECUTE grant.

revoke execute on function private.is_enrolled_in_section(uuid) from public;
grant execute on function private.is_enrolled_in_section(uuid) to authenticated;

revoke execute on function private.is_project_member(uuid) from public;
grant execute on function private.is_project_member(uuid) to authenticated;

revoke execute on function private.set_course_section_class_code() from public;
