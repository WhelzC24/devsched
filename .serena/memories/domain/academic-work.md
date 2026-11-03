# Automatic academic work and roster access

Implemented locally November 2026. Start with docs/superpowers/specs/2026-11-01-automatic-academic-work.md and docs/qa/2026-11-03-automatic-academic-work.md for contracts, evidence and rollout boundaries.

- src/features/workload derives student Coursework and instructor Teaching Work from assignments/submissions and revision-bound project reviews. Cards never write academic status. Personal remains private and manually managed.
- Course eligibility uses confirmed BISU email and independent approved rosters. Roster import never copies enrollments or credentials. Instructor-requested activation links require new users to choose their first password. Existing accounts keep credentials.
- review_course_project binds accept/return to the current submission revision and idempotent operation ID. Unsubmit invalidates an earlier acceptance, retaining history.
- Automatic grouping defaults to currently ungrouped active enrolled students, with balanced preview and atomic stale-context checks.
- Authorized last sign-in uses auth.users.last_sign_in_at, not token refresh or a new auth listener.
- Assignment Follow-up runs a registered 15-minute cron. Generation starts disabled in private.assignment_followup_config. Authorized rollout must set a current cutoff and enable generation. Email is independently opt-in. Strict enrollment cutover also requires private.course_access_config.strict_joining.

Hosted activation is separate from local implementation. Positive desktop OS push and real external BISU Google consent remain unverified. Do not infer deployment from local migration files.
