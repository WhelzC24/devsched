# Instructor registration verification and access inventory

Status: implementation in progress; not deployed.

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

Authenticated business RPCs require active admission before their existing authorization. Own minimum profile/admission/setup/request RPCs are the explicit applicant exceptions. Public unsubscribe remains a revocation capability and must work without active admission. Trigger functions are not new client entry points. Private email recipient authorization must reject inactive recipients. Service-role push fanout must filter by authoritative admission before subscription lookup. Legacy hosted google-classroom-sync is absent from this checkout and must be inspected before any hosted cutover; no automated teacher verification is being shipped.

## Contract

Own get_account_admission, complete_student_setup, submit_instructor_request and withdraw_instructor_request derive identity from auth.uid(). Administrator list_instructor_requests and decide_instructor_request require a currently active admin; decisions use request UUID, expected version, decision and reason. One pending request per account, immutable decision history, server-confirmed institutional email, private applicant evidence, row locks and a 60-second submission limit. Missing admission after cutover fails closed.

## Execution rulings

- Work in the main local folder on a new feature branch to preserve the user requirement to keep local source synchronized. Existing Gmail commits remain in ancestry.
- Optional Google automation remains blocked on MIS evidence; manual approval is the authorized release.
- Local additive migration/cutover only; live deployment requires separate authorization. Email sending is now live by a later user authorization, superseding the plan historical unfinished-email note.

## Initial verification

Baseline: 91 Vitest files / 560 tests passed. New contract and database tests were observed failing before implementation. Contract and push-admission tests: 7 passed. Shared behavioral SQL passes against PGlite and the real local Supabase schema inside a rolled-back transaction. No hosted changes.
