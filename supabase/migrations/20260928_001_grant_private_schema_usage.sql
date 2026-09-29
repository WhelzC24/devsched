-- Task- and roster-authority triggers call guarded helpers in `private` while
-- running as the authenticated application role. USAGE resolves those helpers;
-- their individual EXECUTE grants remain the access boundary.
grant usage on schema private to authenticated;
