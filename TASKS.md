# DevSched tasks

## Current work

### Proposed authentication follow-up (planning only)

- Plan: [Authentication reliability and usability](docs/superpowers/plans/2026-10-20-auth-experience-reliability.md).
- Evidence: [Login/registration evaluation](docs/qa/2026-10-20-auth-evaluation.md).
- Status: awaiting plan review; no authentication changes implemented. Existing QA limits below remain separate.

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
