# DevSched tasks

## Current work

### Questionnaire pilot corrections

- Evidence: [Implementation and retained acceptance gaps](docs/qa/2026-10-21-questionnaire-pilot-fixes-followup.md).
- [x] Correct admin recent-event states, sync wait/count feedback, reset labels, project landmark and offline wording.
- [x] Preserve existing recovery tests; fix the review-discovered in-memory retention gap when browser storage fails.
- [x] Correct five unsupported questionnaire statements, retain 45 items per role and render every page; add the three-page role rehearsal guide.
- [x] Pass the full local gate: 77 files / 443 tests and six database suites. Required uncommitted Codex review passed after the storage correction.
- [x] Remove all recorded follow-up fixtures and verify zero remaining IDs.
- [ ] Diagnose/fix the observed rapid personal-task create/edit revision conflict without weakening stale-write checks; repeat isolated 20-run sequences.
- [ ] Complete device/clipboard/native installation and item-specific update exercises, isolated import/broadcast/account-email checks, and final-build live acceptance.
- [ ] Obtain detailed controlled Lighthouse audits; six existing summaries and their medians are recorded with limitations.
- Branch: `fix/questionnaire-pilot-corrections`, sibling `devsched-questionnaire-fixes`. No push, merge or deployment authorized/performed.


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
- [ ] Verify signup/confirmation/Student ID persistence and actual password replacement with a captured inbox or disposable test recipient. Blocked: neither environment is available; no existing demo passwords were changed.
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
