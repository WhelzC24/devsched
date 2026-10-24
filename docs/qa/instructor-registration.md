# Instructor registration verification and access inventory

Status: manual workflow deployed and activated on 2026-10-24 through PR #58; production smoke checks passed.

Target: isolated Docker stack `devsched-agent-qa`, database port 55422, API 55421, captured inbox 55424. No production mutation is authorized by this implementation.

## Existing effective RLS paths

- public.assignment_submissions: assignment_submissions_instructors_review (UPDATE); assignment_submissions_students_update_own (UPDATE); assignment_submissions_students_upsert (INSERT); assignment_submissions_workspace_select (SELECT).
- public.audit_logs: Admins can view all audit logs (SELECT); Users can insert own audit logs (INSERT); Users can view own audit logs (SELECT).
- public.course_calendar_events: course_calendar_events_delete (DELETE); course_calendar_events_insert (INSERT); course_calendar_events_read (SELECT); course_calendar_events_update (UPDATE).
- public.course_materials: course_materials_creators_delete (DELETE); course_materials_creators_update (UPDATE); course_materials_instructors_insert (INSERT); course_materials_workspace_select (SELECT).
- public.course_posts: course_posts_authors_update (UPDATE); course_posts_instructors_insert (INSERT); course_posts_workspace_select (SELECT).
- public.course_sections: Anyone can view course sections (SELECT); admins_delete_course_sections (DELETE); admins_update_course_sections (UPDATE); course_sections_insert_admin_or_instructor_workspace (INSERT).
- public.enrollments: Users can view own enrollments (SELECT); admins_full_enrollments (ALL); instructors_view_own_section_enrollments (SELECT); students_view_classmate_enrollments (SELECT).
- public.institutional_events: Admins can delete institutional events (DELETE); Admins can insert institutional events (INSERT); Admins can update institutional events (UPDATE); Anon can read institutional events (SELECT); Anyone can read institutional events (SELECT).
- public.notification_reads: Users can insert own notification reads (INSERT); Users can view own notification reads (SELECT).
- public.notification_settings: notification_settings_insert_own (INSERT); notification_settings_select_own (SELECT); notification_settings_update_own (UPDATE).
- public.notifications: Users can create own notifications and admins can broadcast (INSERT); Users can update own notifications (UPDATE); Users can view own notifications (SELECT).
- public.profiles: Users can insert own profile (INSERT); Users can update own profile (UPDATE); profiles are viewable by everyone (SELECT).
- public.project_activity: project_activity_members_insert (INSERT); project_activity_workspace_select (SELECT).
- public.project_announcements: Announcement authors can delete announcements (DELETE); Announcement authors can update announcements (UPDATE); Project instructors can publish announcements (INSERT); Project viewers can read announcements (SELECT).
- public.project_comments: project_comments_authors_delete (DELETE); project_comments_authors_update (UPDATE); project_comments_members_insert (INSERT); project_comments_workspace_select (SELECT).
- public.project_leader_transfer_requests: Project teams can view leader transfer requests (SELECT); Requesters can cancel pending leader transfers (UPDATE); Student leaders can request leader transfer (INSERT).
- public.project_members: Member roles change through validated operations (UPDATE); Project managers can add members (INSERT); Project managers can remove members (DELETE); Project members can view team roster (SELECT).
- public.projects: Creators and admins can delete projects (DELETE); Users can create course-scoped projects (INSERT); Users can update own projects (UPDATE); Users can view own projects (SELECT).
- public.push_subscriptions: push_subscriptions_delete_own (DELETE); push_subscriptions_insert_own (INSERT); push_subscriptions_select_own (SELECT).
- public.tasks: Users can create tasks (INSERT); Users can delete own tasks (DELETE); Users can update own tasks (UPDATE); Users can view own tasks (SELECT).
- storage.objects: Avatars are publicly readable (SELECT); Users can delete own avatar (DELETE); Users can delete own resource files (DELETE); Users can read own resource files (SELECT); Users can update own avatar (UPDATE); Users can upload own avatar (INSERT); Users can upload own resource files (INSERT).

Add admission as restrictive policies so every existing row-scope rule stays in effect. Pending callers may read their own minimum profile/status and private status notice only; all portal/storage mutation and protected data reads require active admission. Active callers cannot count or invite pending profiles. Existing publicly readable avatars remain public objects; this change cannot revoke a public bucket URL.

## Existing functions and effective grants

- private.add_project_owner_membership(): definer=true; authenticated=false; anon=false.
- private.can_administer_course_project(project_uuid uuid): definer=true; authenticated=true; anon=false.
- private.can_announce_project(project_uuid uuid): definer=true; authenticated=true; anon=false.
- private.can_manage_project(project_uuid uuid): definer=true; authenticated=true; anon=false.
- private.can_manage_project_membership(project_uuid uuid): definer=true; authenticated=true; anon=false.
- private.can_manage_project_work(project_uuid uuid): definer=true; authenticated=true; anon=false.
- private.can_view_project(project_uuid uuid): definer=true; authenticated=true; anon=false.
- private.check_due_date_reminders(): definer=true; authenticated=false; anon=false.
- private.decrypt_profile_value(value bytea): definer=true; authenticated=false; anon=false.
- private.email_address_key(p_email text): definer=false; authenticated=false; anon=false.
- private.email_apply_events(p_provider_id text): definer=true; authenticated=false; anon=false.
- private.email_can_access(p_user uuid, p_link text): definer=true; authenticated=false; anon=false.
- private.email_enqueue(): definer=true; authenticated=false; anon=false.
- private.email_enrollment_access(p_user uuid, p_type text, p_section uuid, p_student uuid): definer=true; authenticated=false; anon=false.
- private.email_housekeeping(): definer=true; authenticated=false; anon=false.
- private.email_origin_access(p_user uuid, p_task uuid, p_type text, p_link text): definer=true; authenticated=false; anon=false.
- private.email_pause(): definer=true; authenticated=false; anon=false.
- private.email_reminder_current(p_type text, p_link text): definer=true; authenticated=false; anon=false.
- private.email_reminder_current(p_type text, p_link text, p_task uuid, p_deadline timestamp with time zone): definer=true; authenticated=false; anon=false.
- private.email_types(): definer=false; authenticated=false; anon=false.
- private.encrypt_profile_value(value text): definer=true; authenticated=false; anon=false.
- private.encrypt_profiles_pii_on_write(): definer=true; authenticated=false; anon=false.
- private.gmail_config_cancel(): definer=true; authenticated=false; anon=false.
- private.gmail_preferences_cancel(): definer=true; authenticated=false; anon=false.
- private.is_active_student_project_member(project_uuid uuid): definer=true; authenticated=true; anon=false.
- private.is_enrolled_in_section(section_uuid uuid): definer=true; authenticated=true; anon=false.
- private.is_project_member(project_uuid uuid): definer=true; authenticated=true; anon=false.
- private.keep_course_calendar_event_scope(): definer=false; authenticated=false; anon=false.
- private.log_project_task_movement(): definer=true; authenticated=false; anon=false.
- private.notify_push_webhook(): definer=true; authenticated=false; anon=false.
- private.profile_pii_key(): definer=true; authenticated=false; anon=false.
- private.push_webhook_secret(): definer=true; authenticated=false; anon=false.
- private.set_course_section_class_code(): definer=true; authenticated=false; anon=false.
- private.wake_email_worker(): definer=true; authenticated=false; anon=false.
- public.authorize_email_delivery(p_id uuid, p_lease uuid): definer=true; authenticated=false; anon=false.
- public.begin_gmail_email_delivery(p_id uuid, p_lease uuid): definer=true; authenticated=false; anon=false.
- public.claim_email_deliveries(p_limit integer): definer=true; authenticated=false; anon=false.
- public.create_course_project(p_section_id uuid, p_name text, p_project_type text, p_due_date date, p_member_ids uuid[], p_leader_id uuid): definer=true; authenticated=true; anon=false.
- public.create_individual_course_projects(p_section_id uuid, p_names text[], p_due_date date, p_student_ids uuid[]): definer=true; authenticated=true; anon=false.
- public.enforce_project_announcement_update(): definer=false; authenticated=false; anon=false.
- public.enforce_task_update_authority(): definer=false; authenticated=false; anon=false.
- public.ensure_project_task_student_assignee(): definer=false; authenticated=false; anon=false.
- public.ensure_student_project_member(): definer=false; authenticated=false; anon=false.
- public.finish_email_delivery(p_id uuid, p_lease uuid, p_result text, p_provider_id text, p_retry_seconds integer): definer=true; authenticated=false; anon=false.
- public.finish_gmail_email_delivery(p_id uuid, p_lease uuid, p_result text, p_provider_id text, p_retry_seconds integer): definer=true; authenticated=false; anon=false.
- public.get_admin_profiles_decrypted(): definer=true; authenticated=true; anon=false.
- public.get_course_class_code(p_section_id uuid): definer=true; authenticated=true; anon=false.
- public.get_current_profile_decrypted(): definer=true; authenticated=true; anon=false.
- public.get_email_notification_settings(): definer=true; authenticated=true; anon=false.
- public.get_profiles_decrypted(profile_ids uuid[]): definer=true; authenticated=true; anon=false.
- public.get_push_vault_secret(secret_name text): definer=true; authenticated=false; anon=false.
- public.handle_new_user(): definer=true; authenticated=false; anon=false.
- public.join_course_by_code(p_class_code text): definer=true; authenticated=true; anon=false.
- public.notify_course_announcement(): definer=true; authenticated=false; anon=false.
- public.notify_new_enrollment(): definer=true; authenticated=false; anon=false.
- public.notify_new_event(): definer=true; authenticated=false; anon=false.
- public.notify_task_assigned(): definer=true; authenticated=false; anon=false.
- public.notify_task_completed(): definer=true; authenticated=false; anon=false.
- public.prevent_profile_role_escalation(): definer=true; authenticated=false; anon=false.
- public.publish_project_announcement_events(): definer=true; authenticated=false; anon=false.
- public.record_email_provider_event(p_event_id text, p_provider_id text, p_kind text, p_delivery_id uuid): definer=true; authenticated=false; anon=false.
- public.respond_to_leader_transfer_request(p_request_id uuid, p_accept boolean): definer=true; authenticated=true; anon=false.
- public.rls_auto_enable(): definer=true; authenticated=false; anon=false.
- public.set_email_notification_preference(p_enabled boolean, p_type text): definer=true; authenticated=true; anon=false.
- public.set_institutional_events_updated_at(): definer=false; authenticated=true; anon=true.
- public.set_profiles_updated_at(): definer=false; authenticated=true; anon=true.
- public.set_projects_updated_at(): definer=false; authenticated=true; anon=true.
- public.set_tasks_updated_at(): definer=false; authenticated=true; anon=true.
- public.touch_notification_settings_updated_at(): definer=false; authenticated=true; anon=true.
- public.touch_project_announcement_updated_at(): definer=false; authenticated=true; anon=true.
- public.touch_project_comment_updated_at(): definer=false; authenticated=true; anon=true.
- public.unsubscribe_notification_email(p_token uuid): definer=true; authenticated=true; anon=true.
- public.update_course_project_roster(p_project_id uuid, p_member_ids uuid[], p_leader_id uuid): definer=true; authenticated=true; anon=false.
- public.update_updated_at(): definer=false; authenticated=true; anon=true.

Authenticated business RPCs require active admission before their existing authorization. Own minimum profile/admission/setup/request RPCs are the explicit applicant exceptions. Public unsubscribe remains a revocation capability and must work without active admission. Trigger functions are not new client entry points. Private email recipient authorization must reject inactive recipients. Service-role push fanout must filter by authoritative admission before subscription lookup. Read-only inspection of hosted google-classroom-sync version 11 confirmed it returns HTTP 410 with native-module guidance and performs no protected data access. No automated teacher verification is being shipped.

## Contract

Own get_account_admission, complete_student_setup, submit_instructor_request and withdraw_instructor_request derive identity from auth.uid(). Administrator list_instructor_requests and decide_instructor_request require a currently active admin; decisions use request UUID, expected version, decision and reason. One pending request per account, immutable decision history, server-confirmed institutional email, private applicant evidence, row locks and a 60-second submission limit. Missing admission after cutover fails closed.

## Execution rulings

- Work in the main local folder on a new feature branch to preserve the user requirement to keep local source synchronized. Existing Gmail commits remain in ancestry; isolation is by branch rather than a separate worktree.
- User selected manual approval only on 2026-10-24. Google teacher verification/automatic approval is not scheduled. The tradeoff is continued administrator review workload.
- Local additive migration/cutover only; live deployment requires separate authorization. Email sending is now live by a later user authorization, superseding the plan historical unfinished-email note.

- Preserve original function OIDs when installing guards: copy private legacy implementations and replace original function bodies. Renaming originals would leave existing policy dependencies bound to revoked functions.
- Add deliberate administrator account-type resolution after rejection/withdrawal. This is a small support control beyond the original file map, required to make the approved resolution rule usable; it cannot grant instructor access.
- Keep an OAuth account-type hint in session storage for at most one hour, only to preselect setup UI. A different selected Google identity may see the Instructor choice, but all server checks still apply.

## Initial verification

Baseline: 91 Vitest files / 560 tests passed. New contract and database tests were observed failing before implementation. Contract and push-admission tests: 7 passed. Shared behavioral SQL passes against PGlite and the real local Supabase schema inside a rolled-back transaction. No hosted changes.


## Local acceptance evidence (2026-10-24)

- The final local gate passed 97 Vitest files / 600 tests, eight database suites, TypeScript, ESLint, production build, design checks, PWA verification and contrast checks. Three existing design warnings remain; there are no design errors.
- The shared SQL suite passed against both PGlite and the real local Supabase schema. Real concurrent PostgreSQL sessions passed duplicate approval, approval/rejection, approval/withdrawal and enrollment/promotion races. Synthetic race fixtures are removed after each run.
- Two browser sessions proved administrator approval and rejection refresh applicant status automatically. Approval reused the same identity and reached the instructor portal. Rejection showed its private reason; deliberate administrator account-type resolution then allowed valid six-digit student setup.
- Captured local inbox confirmation and password-reset links worked. No real user inbox was used. Google teacher verification is deferred, and no live Google consent was tested.
- Responsive Playwright checks covered 360, 390, 768, 1024 and 1440 px with no horizontal overflow on status/request layouts. Screenshots were inspected for pending desktop, admin desktop and rejected mobile layouts.
- Lighthouse MCP targeted `http://127.0.0.1:5184/auth?view=signup`: desktop and mobile accessibility 100 and best-practices 100. These are local development-server audits, not production performance or SEO claims. Unauthenticated status/admin Lighthouse navigation cannot establish authenticated coverage.
- mobile-mcp returned no available physical/emulated device. Installed-PWA upgrades, native touch and device push behavior are unverified; responsive browser checks do not replace these.
- Regression coverage includes missing admission failing closed, account switches/stale responses, no duplicate login observer, pending login audit inserts, role-change offline-write invalidation while retaining queued payloads, loading-route preservation, and stale administrative confirmations.

## Operator rollout and rollback (not executed on hosted Supabase)

1. Back up the target database and verify the intended project. Apply `20261023151445_account_admission.sql`, then `20261023151448_account_admission_enforcement.sql`. Both leave admission enforcement disabled on initial installation; inspect private configuration and role/backfill counts before continuing.
2. Deploy the compatible frontend and the updated `send-push` Edge Function. Its recipient filter depends on the new service-only RPC. Preserve existing email opt-ins and sender gates; this release does not authorize changing them.
3. Confirm existing student, instructor and administrator sessions, including previously cached clients, against the deployed build. Inspect RLS/grants and private status delivery. The retired Classroom endpoint must remain inert.
4. Only with explicit hosted activation authorization, run `select private.activate_account_admission();` from a trusted database-operator session. This locks/reconciles accounts created or completed during the expansion window before enabling enforcement. It is intentionally not a client-callable operation.
5. Verify a dedicated applicant and all existing roles after activation. Keep compatible setup/status pages available for pending accounts. No domain or client metadata alone grants instructor access.
6. To pause requests, run `update private.account_admission_config set requests_enabled = false where id;` from the operator session. Preserve admission enforcement and existing active access. Do not disable the admission gate after applicants exist, drop history, or restore a client student fallback. Prefer forward fixes.

The migrations and browser tests above ran only on the named Docker QA stack. No hosted schema, function, configuration or account was changed by this task. Publication and deployment require separate authorization.


## Final regression verification

The final full gate passed 97 files / 600 tests and eight database suites after review fixes. The real local SQL and concurrent PostgreSQL suites also passed, including legacy sectionless membership versus approval. Review regressions were observed failing before correction: trusted Auth email replaces editable profile identity evidence; all student project memberships block promotion; cache-only personal drafts migrate into the new role task cache without auto-submission; reconnect no longer invalidates initial authentication. Independent whole-branch review completed and its two backend findings were addressed. Final Codex review completed with no actionable defects after all corrections below.

Fresh local instructor sign-in reached the instructor portal in one attempt. The approved status page passed all five responsive widths, keyboard focus and active-account offline/reconnect checks. Light and dark mobile screenshots were inspected; sign-out and portal-link contrast were corrected. Browser media emulation covered reduced motion. The development server produced an unsupported service-worker MIME warning during reconnect; production worker checks passed in the built gate, but installed-PWA upgrades remain untested without a connected device. Intentional offline API failures were observed only during simulated disconnection.

Fresh Lighthouse MCP audits of local signup on 2026-10-24 again returned accessibility 100 and best-practices 100 in desktop and mobile modes. mobile-mcp again reported no connected device.


Cleanup: the three exact synthetic browser accounts and their request/history/notification/audit rows were removed. The original local Auth container was restored and its health endpoint returned HTTP 200. Local admission enforcement and local email delivery both remain disabled; the development server was stopped and temporary credential/config files removed. Migrations remain available locally. Production was untouched.

The follow-up review identified a fifth regression: queued personal work retained its payload but Keep as draft could not find the old cache. Role reconciliation now migrates owned personal recovery snapshots and mutation references together, preserving the working recovery action in the new role. The integration regression failed without recovery migration and passed after it; 67 focused auth/offline tests passed. The final full gate passed 600 tests after all corrections; the scoped Codex follow-up completed with no actionable defects.

A sixth review regression involved network responses started before promotion: a late success could remove a reviewed mutation and a transient failure could resume automatic retry. Sync now captures the write generation, fences nested cache/queue writes and ignores stale error responses/lease heartbeats. Delayed success/failure regressions passed for both personal and project tasks. The personal cases failed before the fix. The final full gate passed 600 tests after this correction. The scoped review completed with no actionable defects.

Two final review regressions required shared-tab enforcement and dependency recovery. A persisted account epoch is now checked in the same IndexedDB transaction as fenced writes, and role reconciliation/sign-out advance it. Two independent stores sharing one database prove late success/failure cannot undo review state; direct tests prove cache/mutation writes are rejected atomically after another store changes role or signs out. Keep/discard of a reviewed personal create now resolves its later reviewed edits too. These regressions failed before correction; 104 focused tests pass. The final full gate passed 600 tests after these changes; the final scoped review completed with no actionable defects.

The shared epoch is an internal random-token tombstone, containing no task/profile content. It survives account-cache purging to prevent a pre-sign-out sync from becoming valid again in another tab. Epoch validation and the cache/queue change share one transaction.


Final readiness: `npm run gate` passed 97 files / 600 tests, eight database suites, TypeScript, ESLint, production build, design checks, PWA verification and contrast. Final `codex review --uncommitted` completed successfully: no actionable defects. The independent whole-branch review also completed; all eight actionable findings across the review passes were fixed with regressions. Repository validation passed previously for the unchanged configuration/install scope. Local implementation is ready for publication review; hosted migration/deployment/cutover and physical installed-PWA coverage remain separate.


## Manual approval decision (2026-10-24)

The user reported that the official Google API Explorer profile check returned HTTP 403 PERMISSION_DENIED. No verifiedTeacher value was obtained, and the error does not establish the account's teacher/student status or the institution's exact API policy. The user then chose to keep manual administrator approval. Automatic Google approval and further teacher-verification tests are not scheduled. Normal Google sign-in remains available for authentication; instructor privileges still require an administrator decision. This documentation decision changes no runtime code or hosted configuration.


## Authorized hosted rollout (2026-10-24, PR #58)

The user explicitly authorized applying backend prerequisites and completing the merge. PR #58 merged as `ee9b1505defa6907f9c64079456c6a600b0da645`; local master was fast-forwarded to match. GitHub operations used gh. The standalone GitHub MCP entry was removed, gh authentication verified, and active/portable global instructions now prefer gh. The instruction change passed scripts/validate.sh (installer integration and 18 skills).

- A pre-migration logical backup of the affected public/private/auth/storage/migration schemas was saved outside the repository. pg_restore read the complete 854,967-byte archive and validated 877 catalog objects, including profiles, Auth users and email configuration. Previous send-push v10 source was preserved beside it. Machine-local backup paths and data are not committed.
- Applied account_admission and account_admission_enforcement through Supabase MCP. Aligned migration history with repository versions 20261023151445 and 20261023151448; no duplicate entries remain for these names.
- Backfill covered all 15 profiles: 13 active and two setup_required. Roles remained one admin, two instructors and 12 students. New tables have RLS; authenticated clients cannot read private request tables or invoke cutover; anonymous callers cannot execute admission status.
- Deployed send-push v11 with the existing custom webhook authentication preserved. An unauthenticated request returned HTTP 401.
- PR CI, master CI and Hostinger deployment succeeded. Master CI passed 97 test files / 600 tests. A concurrent npm-cache save warning did not affect CI success. Copilot's optional review was unavailable because of quota; the completed independent review and clean Codex reviews covered the implementation.
- A fresh production browser loaded the new Student/Instructor signup choices before operator activation. Then private.activate_account_admission() enabled the manual workflow, retaining 13 active and two setup_required accounts. Requests are enabled; existing email delivery remains enabled and its opt-ins unchanged.
- Existing student, instructor and admin demo logins passed before and after activation, including decrypted profile role, active admission and task access. The administrator request queue returned an empty array. A rolled-back, read-only authenticated-role check for a setup_required account returned zero visible tasks, courses and other profiles.
- Production browser checks: admin queue visible and empty at 1440 and 390 px; student/instructor sign-in in 390 px touch-emulated contexts reached their correct dashboards after the expected first-device welcome screen. No horizontal overflow was observed. No accounts, requests or email messages were created for production smoke testing.
- Lighthouse MCP targeted https://devsched.dcsbisu.com/auth?view=signup: desktop/mobile accessibility 100 and best practices 100. No performance/SEO claim. mobile-mcp again found no connected device; physical installed-PWA and old-client upgrade coverage remain unavailable.

Security advisors were inspected before and after the schema change. The new private tables add expected informational RLS-without-policy notices: client table grants are revoked and access is through guarded functions. Authenticated SECURITY DEFINER notices include the intentional guarded RPCs. Existing warnings remain for pg_net in public, intentional anonymous token unsubscribe, and disabled leaked-password protection; no out-of-scope settings were changed. References: [private RLS notices](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), [extension placement](https://supabase.com/docs/guides/database/database-linter?lint=0014_extension_in_public), [anonymous function access](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable), [authenticated function access](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable), [password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

Rollback remains a forward fix or request pause while retaining admission enforcement and history. Manual approval is the selected production path; Google teacher verification remains outside scope.
