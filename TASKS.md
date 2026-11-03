# DevSched tasks

Status audit (2026-10-25): older sections include historical evidence and genuine
follow-ups. The [backlog audit](docs/qa/2026-10-25-task-backlog-audit.md) identifies
superseded entries; an unchecked item is not automatically an unfinished coding
change. Human acceptance, hosted activation and unverified live scenarios remain
separate from local implementation.

## Current work

### Unified course access and academic workflow - implementation

- [x] User approved automatic Student/Instructor coursework cards, separate manual personal tasks, and removal of the duplicate review panel while keeping assessment actions in the relevant detail view.
- [x] Consolidate the [workflow design](docs/superpowers/specs/2026-11-01-automatic-academic-work.md) and single [implementation plan](docs/superpowers/plans/2026-11-01-automatic-academic-work.md) on 2026-11-02: class-code-first authentication, protected initial credentials/BISU Google, independent roster import, automatic academic work, revision-bound project review, grouping, last sign-in and targeted notification/UI verification.
- [x] Resolve identity and activation. Use confirmed BISU email, instructor-requested activation links, independent approved rosters, and owner-controlled recovery for existing accounts. Imports do not enroll students or send mail.
- [x] Implement R1-R3 roster approval/import, protected activation and class-code-first authenticated joining. Focused tests and isolated local Auth/mail/database checks pass. Desktop and Android joining have passed.
- [x] Implement Tasks 1-4 automatic academic derivation, revision-safe project assessment, paged account-scoped loading/cache/realtime, and separate academic/personal My Tasks views. Focused checks pass. Final integrated realtime/device acceptance remains below.
- [x] Settle grouping defaults on 2026-11-03. Include currently ungrouped enrolled students, balance sizes and allow leader/member adjustments before atomic confirmation.
- [x] Implement Task 6 automatic grouping. Pure/UI/database checks pass, live local creation opens the correct workspace, and the preview fits 360-1440 px. Post-creation focus now survives dialog closure. Integrated native checks remain in Task 5.
- [x] Implement Task 7 authorized last successful sign-in display. Database permission checks, service/hook/UI/auth regressions and local real-Auth successful/failed-login/token-refresh checks pass. Current handled-student timestamps render without page overflow at 360-1440 px.
- [x] Implement Task 8 missing-submission follow-ups. User selected one summary within 15 minutes after each eligible deadline. Scheduler/cutoff/deduplication and opt-in email category tests pass. Actual local concurrent runs emitted one notice. Native Android student project and instructor Assignment Follow-up push delivery and exact source navigation passed.
- [ ] Complete positive desktop OS push verification and remaining evidence-backed UI checks. Ambiguous font-size feedback remains unresolved. See the [acceptance record](docs/qa/2026-11-03-automatic-academic-work.md).
- [x] Run Task 5 final application/configuration gates. `npm run gate` passed 933 tests in 152 files, all 22 database suites, build/PWA/contrast checks with process-local `VITEST_MAX_WORKERS=2`; configuration validation passed 11 skills. Student/instructor realtime, installed Android offline/reconnect and Android push passed. Lighthouse public join-course scores are recorded in the [QA evidence](docs/qa/2026-11-03-automatic-academic-work.md).
- [x] Finalize the documentation review and acceptance record. CLI review reports no actionable documentation findings after correcting cron/activation/gate-tracking wording. Application review's archived-student finding is fixed and confirmed. Positive desktop OS push, external BISU Google consent and hosted rollout remain separately tracked. Hosted migrations and publication require separate authorization.

### Oral-defense companion system shortlist

- [x] Add the user-requested inspection shortlist to the automatic-work design and plan, separating confirmed code gaps, verification items and unresolved authentication policy.
- [x] Integrate roster-checked enrollment/import, automatic grouping and instructor-visible last login into the single plan with source boundaries, tests and ordered execution.
- [x] Verify the new missing-submission scheduler and Android push transport with isolated fixtures. Resolve provisioning as BISU activation links and owner-controlled existing-account recovery. Preserve private personal tasks and test role/course visibility and write authority.
- [ ] Finish positive desktop push and clarify the ambiguous font-size/general UI comments before applying further visual changes.

### Forest + Cream redesign

- [x] Retire the old DESIGN.md and its validator without breaking the build; commit `25032db` is local and unpublished.
- [x] User selected shadcn/ui and approved the Forest + Cream palette, dashboard direction and calendar/task-node icon concept. Keep existing dependencies until migrated replacements are working.
- [x] Write the [redesign specification](docs/superpowers/specs/2026-10-28-forest-cream-redesign.md) and retain the approved vector icon concept; fresh builder check: "nothing important left".
- [x] User approved the written migration specification on 2026-10-28.
- [x] Write and self-review the 12-task implementation plan with file targets, interface contracts, source isolation, role/mobile coverage and final acceptance gates.
- [x] Approve the [detailed implementation plan](docs/superpowers/plans/2026-10-28-forest-cream-redesign.md); Native execution remains the user's selected method.
- [x] Implement and locally commit redesign Tasks 1-11 across Student, Instructor and Admin roles.
- [x] Complete Task 12 recovery/legacy removal, bounded desktop/mobile and installed-PWA acceptance, Codex and fresh whole-branch review, owned-fixture cleanup and local source sync. Final 805 tests/132 files pass; main local build, lint and PWA verification pass. See [final QA evidence and limits](docs/qa/2026-10-28-forest-cream-redesign.md).
- [ ] Publish/deploy the redesign after separate authorization. The main local folder uses `feat/forest-cream-local`; master history and user skill/logo changes are preserved.
- [ ] Separately investigate the intermittent preexisting sign-in handoff to account status observed during QA.

### Sign-in loading visibility

- [x] Show the authentication overlay immediately instead of fading from invisible. Keep the existing auth-state handoff without an artificial delay. Focused 35 tests, lint, build and Codex review pass; desktop/mobile browser checks and Android emulator authentication pass. See [loading QA](docs/qa/2026-10-26-signin-loading.md).
- [x] Published with PR #60; merged as `0fe6dce`, production CI and FTP deployment passed.

### Instructor course management - requested

- [x] Draft [course management design](docs/superpowers/specs/2026-10-26-instructor-course-management-design.md). User confirmed all currently assigned courses, including admin-created courses, and deletion of all course-owned work after typed confirmation. Fresh builder check: nothing important left.
- [x] Implement course editing, Active/Archived Courses, archive/restore, protected permanent deletion, clipboard toast, server authority and durable file cleanup. Local Docker/HTTP/Storage/race and desktop/mobile checks passed; final 749 tests/123 files and full application checks pass. See [course lifecycle QA](docs/qa/2026-10-26-course-lifecycle.md).
- [x] User authorized hosted activation; Supabase MCP applied `course_lifecycle` (hosted journal `20261026150407`), verified guards/grants and preserved all 10 active courses. Committed as `3e57f23`; final reviews passed, PR #61 merged as `1d22378`, CI/FTP deployment and public asset smoke passed. Local source is synced.

### Join Course desktop alignment

- [x] Align the class-code input and Join Course button on desktop; retain stacked mobile controls and accessible helper text. Rendered bounds match at 576/768/900/1100/1440px; 360/390px and Android412px have no horizontal overflow. Gate741 tests and Codex review pass. See [alignment QA](docs/qa/2026-10-26-join-course-alignment.md).
- [x] Published with PR #60; production deployment passed.

### Public introduction routing

- [x] Make signed-out visits to the bare site URL explicitly open the introduction even after a prior sign-in visit; preserve explicit auth views, callback context and signed-in routing.
- [x] Verify redirect regressions, desktop/mobile built behavior, local gate (741 tests) and clean Codex review. Android emulator native navigation passed; physical phone unavailable.
- [x] Published through PR #60, merged as `0fe6dce`; CI/deployment pass and fresh production desktop/mobile checks confirm the introduction. See [routing verification](docs/qa/2026-10-26-public-introduction-routing.md).

### Queued: instructor assignment attachments

- [x] Implement and verify [instructor assignment files](docs/superpowers/plans/2026-10-26-instructor-assignment-files.md): 759 tests, 16 database suites, application/repository gates, real private upload/realtime/download and Android native picker/touch publication passed. Final independent finding about guidance placement is fixed. Owned fixtures and Storage objects removed. See [assignment file QA](docs/qa/2026-10-26-instructor-assignment-files.md).
- [x] Apply the separately authorized hosted instruction-file migration and publish the frontend after final review. Hosted journal version `20261026162047`; PR #62 merged as `8931f47`; CI `40358823627` and FTP deployment `40358823609` passed. Course-management rollout is also complete.

### Course navigation, chat and project submission - finalized plan

- [x] User selected persistent category navigation (option 1).
- [x] Inspect existing course sections, task deep links and representative creation handlers.
- [x] Consolidate course/group chat, retained project comments, and student submit/unsubmit requirements.
- [x] Finalize the design and implementation plan at the user's request. Design builder check found a report/deletion ambiguity; specify metadata-only reports after deletion, with an explicit moderator resolution. Plan self-review covered requirements, interfaces, failure cases and scope.
- [x] Implement persistent course/project category navigation.
- [x] Implement exact-item post-create reveal and safe retries; local gate, browser fault checks and follow-up Codex review pass. Installed-device acceptance remains in the final verification item.
- [x] Implement server-authorized project submit/unsubmit, history and task-write protection; local Docker races, cleanup/forgery regressions and follow-up Codex review pass.
- [x] Connect submission controls, health/status displays and offline reconciliation; 684 tests/full gate, clean Codex review, local realtime/offline fault tests and Android emulator touch submit/unsubmit pass. Physical installed-PWA acceptance remains in the final verification item.
- [x] Implement authorized course/group chat, replies, own-message controls, moderation, pagination and in-app unread/mute.
- Chat UI/backend are verified locally: 724 tests/full gate, real Docker HTTP/websocket checks, multirole browser delivery and moderation, Android installed-app touch sending with the keyboard open, plus clean follow-up Codex reviews. Physical-device coverage remains unavailable; final whole-branch acceptance follows.
- [x] Complete bounded desktop/mobile/local Docker/realtime/Lighthouse acceptance, required reviews and fixture cleanup; 732 tests/full gate and repository validation pass. Physical OPPO/all-language IME coverage remains unavailable; Android emulator installed-PWA coverage is recorded. Verified commits are synced into the main local project folder.
- Design: [Course navigation](docs/superpowers/specs/2026-10-25-course-navigation-design.md).
- Plan: [Course collaboration implementation](docs/superpowers/plans/2026-10-25-course-collaboration.md).
- Local implementation and bounded acceptance are complete. User-authorized hosted migrations, PR #59 merge, Hostinger deployment, cleanup Actions run and production public-page checks passed on 2026-10-26. See [hosted rollout](docs/qa/2026-10-26-hosted-collaboration-rollout.md) for exact revisions/runs and remaining coverage limits.

### Coursework evaluator feedback

- [x] Inspect evaluator comments and the existing course assignment/submission/review implementation.
- [x] Confirm gradesheet scope is DevSched assignment scores only; user approved the proposed design on 2026-10-25.
- [x] Record design and phased implementation/verification plan.
- [x] Implement editable instructions with revision checks.
- [x] Implement private attachment lifecycle and student submission/review controls.
- [x] Implement role-scoped assignment gradesheet and safe CSV export.
- [x] Complete desktop/responsive checks, local Docker authorization/realtime tests, installed student upload, Lighthouse and repository gates/review. See the explicit coverage limits in the QA report.
- [x] Reconnect the physical phone; verify instructor edit/return/revision protection/grading and administrator gradesheet/export; remove the temporary app, PDF, CSV, backend fixtures and test connection mappings. Coverage is coursework-specific, not all-role application certification.
- Evidence: [Coursework verification](docs/qa/2026-10-25-coursework-feedback.md).
- [x] Following separate authorization, applied hosted prerequisites and merged PR #59; deployment and GitHub cleanup execution passed. Hosted protected-browser/all-role realtime certification remains separate from the bounded rollout checks.
- Design: [Coursework feedback](docs/superpowers/specs/2026-10-25-coursework-feedback-design.md).
- Plan: [Coursework feedback implementation](docs/superpowers/plans/2026-10-25-coursework-feedback.md).

### Gmail notification sender

- [x] User selected an existing Google mailbox and added the two Gmail Edge secret names; credentials are not stored in Git or printed.
- [x] Implement and test a TLS SMTP adapter, sender binding, opt-in/role preservation and uncertain-send handling.
- [x] Add an additive migration with atomic reservations and a rolling-day budget; pass PGlite assertions, local PostgreSQL races and real local TLS SMTP capture tests.
- [x] Full gate passed (91 files/560 tests and seven DB suites); local Edge TLS SMTP and Deno checks passed. Resolve the review's in-flight disable/re-enable regression and obtain a clean follow-up review; commit local implementation and operations evidence.
- [x] Authorized hosted rollout: apply migration, deploy worker/unsubscribe endpoints, configure worker secret/Vault and active drain/retention schedules.
- [x] Send exactly one approved test to the sender account; Gmail accepted one attempt and the user confirmed arrival in Inbox. Preserve the existing account opt-in.
- [x] User authorized normal delivery after Inbox confirmation. Enabled both Edge/database gates and removed the canary restriction; existing opt-in and per-type preferences remain mandatory.
- Gmail SMTP has no provider delivery/bounce callback. This Inbox confirmation establishes the canary result only.
- Plan: [Gmail sender](docs/superpowers/plans/2026-10-23-gmail-notification-sender.md). Setup: [Operations](docs/qa/email-notification-operations.md).
- Evidence: [Gmail sender QA](docs/qa/2026-10-23-gmail-notification-sender.md).

### Hostinger worker verification recovery

- [x] Reproduce expired-verification worker HTTP 403 and prove normal same-origin frame verification restores update access.
- [x] Implement a standalone network-only recovery page, origin/source/nonce checks, cleanup, cooldown and bounded manual fallback.
- [x] Integrate registration/update recovery and foreground/reconnect checks without page navigation, cache deletion, offline-queue changes or automatic update activation.
- [x] Verify built-browser recovery, retained form text, a single main-document load, timeout cleanup and manual completion; include desktop/mobile Lighthouse and mobile-device connectivity limits.
- [x] Complete final Codex review, fix the worker/probe classification gap with a failing regression, and commit verified changes locally. Full gate: 538 tests/seven DB suites; post-review affected checks: 35 focused tests, TypeScript, build and PWA verification.
- [x] Authorized publication completed: PR #56 merged and its CI/FTP deployment succeeded. See the backlog audit for GitHub evidence.
- [ ] Verify deployed recovery against a deliberately expired CDN session, including retained queued work and manual fallback. A successful deployment alone does not establish this acceptance.
- Plan: [Worker recovery](docs/superpowers/plans/2026-10-23-cdn-worker-recovery.md). Evidence: [QA](docs/qa/2026-10-23-cdn-worker-recovery.md).

### Instructor self-registration

- [x] Inspect current signup, student onboarding, role guards, profile access and administrator Users UI.
- [x] Draft a staged plan for server-owned admission, self-service instructor requests, administrator approval and conditional Google teacher verification.
- Plan: [Instructor self-registration](docs/superpowers/plans/2026-10-23-instructor-self-registration.md).
- [x] User approved local implementation of the manual approval release.
- [x] Implement manual instructor requests, server-owned admission, private status signals, administrator decisions and account-type resolution on `feat/instructor-self-registration` locally.
- [x] Verify local PostgreSQL authorization/races, captured confirmation/reset inbox and multi-session approval/rejection; retain personal work across role changes.
- [x] Pass the full local gate (97 files/600 tests, eight DB suites) and fix eight review findings; final Codex follow-up clean. Record current acceptance evidence in [Instructor registration QA](docs/qa/instructor-registration.md).
- [x] User chose manual administrator approval on 2026-10-24. Google teacher verification/automatic approval is not scheduled; no MIS confirmation is needed for the manual workflow.
- [x] User authorized hosted prerequisites and rollout on 2026-10-24. PR #58 merged into master; both admission migrations, send-push v11 and manual admission activation are deployed. Existing roles and setup-account isolation passed production smoke checks. Physical installed-PWA coverage still requires an available mobile device.

### Opt-in email notifications

- Proposal: [Opt-in email delivery](docs/superpowers/plans/2026-10-22-email-notification-proposal.md).
- [x] Inspect the existing notification source, audiences, push handler and preferences.
- [x] Confirm email is opt-in and disabled by default.
- [x] Propose independent email delivery, duplicate protection, preferences, validation and rollback.
- [x] User approved implementation; add the Resend adapter and local-only capture transport.
- [x] Implement the private transactional outbox, own-account RPCs, independent email settings, server worker, signed callbacks and public unsubscribe confirmation.
- [x] Add recovery/retention cron jobs, current-access/deadline checks, immutable retries, provider suppression and canary recipient gating.
- [x] Pass the complete local gate: 86 files / 512 tests, seven database suites, build/lint/design/PWA/contrast; repository validation and local security advisors also pass.
- [x] Verify three-role Preferences, keyboard/offline/retry behavior, responsive and dark layouts, real local Edge capture delivery, scheduler recovery and concurrent PostgreSQL races.
- [x] Include Lighthouse MCP for desktop/mobile; report anonymous sign-in redirect and missing mobile device coverage explicitly.
- [x] Resolve the independent review findings, obtain a clean final review and commit the verified backend/UI batches.
- [x] Sync the verified commits and test tooling into the main local checkout; confirm its tracked source matches the reviewed feature branch.
- [x] Apply reviewed hosted email migrations and deploy the three Edge endpoints with sending disabled; verify settings load across all three production roles and a reversible save/reload test.
- [x] Sender/provider and live canary completed through the later Gmail rollout; user confirmed Inbox arrival and authorized normal opt-in sending. See Gmail notification sender above.
- Upstream CDN policy exception is deferred by the user's decision to retain Hostinger's challenge; the recovery approach supersedes requesting panel changes as this release's implementation path. The deployed expired-session acceptance remains tracked above.
- [x] Verify temporary foreground recovery via `/api/pwa-refresh`: normal CDN verification completes, the old browser updates its worker, and reopening loads the current bundle without clearing storage. This does not permanently change CDN challenge policy.
- Publication: PR #55 merged as `9aa2632`; post-merge CI and website deployment passed. The later Gmail rollout supersedes its initially unconfigured sender state.
- Production smoke found a missing hosted RPC (`PGRST202`), now fixed; the existing-browser service-worker HTTP 403 remains. See [initial evidence](docs/qa/2026-10-23-production-email-smoke.md), [backend correction](docs/qa/2026-10-23-production-email-fix.md) and [administrator handoff](docs/qa/hostinger-service-worker-support-request.md).
- Evidence: [Email verification](docs/qa/2026-10-23-email-notifications.md).
- Setup/rollback: [Operations runbook](docs/qa/email-notification-operations.md).
- Hosted email schema/endpoints, Gmail sender activation and one approved Inbox canary are recorded as complete. Wider delivery remains subject to opt-in/access/quota rules; do not infer delivery of untested messages.

### Questionnaire pilot corrections

- Evidence: [Current fixes and acceptance](docs/qa/2026-10-21-questionnaire-remaining-fixes.md) and [135-item matrix](docs/qa/2026-10-22-questionnaire-after-fixes.csv).
- [x] Correct admin event/offline states, sync wait/count feedback, reset labels, project landmark and offline wording; retain live rows when storage fails.
- [x] Add recipient-independent recovery route/template, accepted worker update handoff, reconnect page-code recovery, pending-sync retry and account-bound device push subscriptions.
- [x] Continuously verify rapid create/edit acknowledgement, retry after lock release and genuine competing revision conflict without weakening leases or revision checks.
- [x] Verify separate-browser recipient recovery, isolated broadcast audiences/read state, Gmail Inbox/app recovery delivery, native clipboard, Excel CSV import and other-instructor private-record denial.
- [x] Verify desktop standalone role reads/update/removal and Android browser-backed standalone install/student task/update/home-entry removal; Android OS push display/tap/opt-out/sign-out pruning passed.
- [x] Preserve all 135 questionnaire statements and DOCX hashes: 80 PASS, 31 PARTIAL, 24 HUMAN; no invented Likert responses.
- [x] Record original implementation gate (82 files/466 tests), clean Codex reviews and throttled public /auth Lighthouse desktop/mobile: performance59/81, accessibility100/100, best practices100/100, SEO82/82.
- [ ] Complete repeated 20-run/sustained performance, installed offline/full role mutations, separate WebAPK uninstall, physical-device and human respondent acceptance.
- [ ] Apply the hosted recovery email template with the frontend rollout; production SMTP/push/expiry/redirect acceptance remains separate from local evidence.
- Publication: user authorized a PR and merge on 2026-10-22 for questionnaire fixes plus Serena/Eisenhower documentation; publication branch `fix/questionnaire-acceptance` excludes older Titus/calendar work. Existing master merge triggers the FTP deployment workflow. Final PR-base gate, review and CI results are recorded in the PR.

### Calendar motion selector

- [x] Add an opt-in sliding Day/Week/Month indicator to the shared role calendar.
- [x] Preserve native radio behavior, keyboard focus, query state and browser history.
- [x] Pass the full local gate: 73 files / 424 tests and six database suites.
- [x] Verify all three roles at desktop/mobile widths, dark theme and reduced motion.
- [x] Run Lighthouse MCP in desktop/mobile modes; document its sign-in redirect limitation.
- [x] Complete independent Codex review with no actionable regressions.
- Evidence: [Calendar motion selector verification](docs/qa/2026-10-20-calendar-motion-tabs.md).
- Publication has not been requested for this change.

### Authentication reliability and usability follow-up

- Plan: [Authentication reliability and usability](docs/superpowers/plans/2026-10-20-auth-experience-reliability.md).
- Evidence: [Login/registration evaluation](docs/qa/2026-10-20-auth-evaluation.md).
- Follow-up evidence: [Implementation and verification](docs/qa/2026-10-20-auth-improvements-followup.md).
- [x] Implement resilient auth errors/storage, account-bound password reset, explicit registration/confirmation navigation, and mobile/dark/reduced-motion fixes.
- [x] Verify first-attempt login, session reload, logout and protected routes for student, instructor and admin against the local production build.
- [x] Pass the complete local gate (418 tests/six database suites plus build/lint/design/PWA/contrast), then recheck the last history correction with 74 affected tests and a fresh typecheck.
- [x] Complete the independent whole-branch review, reproduce/fix its recovery-restoration finding, and obtain a clean independent fix review (26 tests also passed during review).
- [x] Include Lighthouse MCP verification: final sign-in/signup mobile and sign-in desktop accessibility/best-practices scores are 100/100; performance and SEO remain follow-up opportunities.
- [x] Sync into the main local checkout, preserve existing local work, and verify its build, 35 auth/routing tests, repository checks and Lighthouse MCP results.
- [x] Captured local confirmation/password-reset checks were completed in later admission/questionnaire QA; password replacement accepted the new password and rejected the old/reused link. No existing demo passwords were changed.
- [ ] Reconcile full signup-to-Student-ID persistence/reload acceptance for this earlier auth checklist. Local captured inbox is now available; the old environment-unavailable blocker is obsolete. Valid six-digit setup is recorded, but that alone is not complete end-to-end persistence evidence.
- [x] User authorized PR publication and merge after disclosure of the live-email test gap. Keep that limitation explicit; GitHub records CI and merge status.

Plan: docs/superpowers/plans/2026-10-20-pwa-evaluation-improvements.md.
Implementation branch: fix/pwa-evaluation-improvements, in the devsched-pwa-evaluation sibling worktree.

### Implemented with targeted regression checks

- [x] Count distinct instructor students and unfinished handled-course work.
- [x] Filter Progress institutional events to the current calendar month.
- [x] Add metric query errors, retry, account-scoped saved values, reconnect, and realtime invalidation.
- [x] Derive task header/navigation counts from the offline-aware workload.
- [x] Label unread notifications accurately and exclude closed task deadlines from Next due.
- [x] Add compact mobile task actions/inline filters and compact admin page details.
- [x] Move the mobile push invitation into Notifications while retaining Preferences controls.
- [x] Use native date buttons for day activation, retain existing arrow navigation, and add public/authenticated skip links.
- [x] Restore the root DevSched product specification and roadmap.

### Validation and remaining work

- [x] Reproduce the metric and offline count regressions before their fixes.
- [x] Pass the first targeted phase: 57 tests across six relevant suites.
- [x] Verify the local production build's mobile toolbar and cached offline header count in Playwright MCP.
- [x] Verify demo assignment publication, submission, grading/feedback, and course-post delivery across two browser contexts without recipient refresh.
- [x] Finish project task/comment, offline sync/conflict, role, and viewport checks; clean up fixture-owned records.
- [x] Run the complete local gate on the final changes: 66 files/393 unit tests, six database suites, typecheck, lint, build, design, PWA, and contrast checks.
- [x] Complete the required Codex review: all three actionable findings fixed; final review reported no actionable new defects.
- [x] Reconcile earlier calendar-plan status against local and migration evidence; frontend production revision remains unverified.
- [ ] Verify admin audience-wide announcement delivery in a demo-isolated environment. Shared production recipients must not receive test broadcasts.
- [ ] Publish and verify the exact production revision after separate authorization.

## Evidence

Record the follow-up results in docs/qa/2026-10-20-pwa-evaluation-followup.md, including environment, roles, actions, expected/actual behavior, limitations, and fixture cleanup.

The earlier evaluation of the starting source passed 373 tests, the production build, and PWA verification. Its lint run reported two calendar accessibility warnings. These are baseline results, not final evidence for subsequent changes.

## Completion rule

Check off an acceptance item only when its required evidence exists. Separate local implementation, local verification, production deployment, and live workflow verification. Report failed or unavailable required checks as blockers.
