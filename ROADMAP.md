# DevSched roadmap

## Phase 1 Native academic workspaces

Implementation exists for Student, Instructor, and Administrator portals, personal tasks, courses, submissions/review, projects, calendars, notifications, and administrative oversight.

Exit evidence: role permissions, meaningful unit/database checks, and representative browser workflows. Existing code is not itself proof of every production workflow.

## Phase 2 PWA experience and offline recovery

Implementation exists for installation, cached application assets, offline resources, task/comment mutation queues, conflict controls, onboarding, tours, and shared navigation.

Exit evidence: cached reload, local-save persistence, reconnect, conflict handling, account isolation, and mobile/desktop interaction checks. Retain the existing offline and PWA experience designs as the authority for this phase.

## Phase 3 Calendar usability

The local checkout contains calendar URL state, a selected-day agenda, details/overflow actions, course-class data access, and arrow-key date navigation. The earlier calendar plan contains unchecked tasks alongside evidence of applied migrations; reconcile each item against code, database records, and the actual deployed frontend.

Exit evidence: role-scoped class visibility, date/year boundaries, query failures/retry, keyboard operation, and mobile layouts. Never infer production deployment from local source alone.

## Phase 4 Evaluation corrections

Current implementation phase. Follow docs/superpowers/plans/2026-10-20-pwa-evaluation-improvements.md.

Ordered outcomes:

1. Accurate dashboard metrics, explicit unavailable states, and realtime refresh.
2. Consistent offline task header/navigation totals.
3. Truthful admin unread status and upcoming project deadlines.
4. Compact mobile tools and contextual permission invitations.
5. Complete keyboard date selection and skip links.
6. Controlled cross-role, realtime, and offline workflow evidence.
7. Product documentation matching the implemented system and verified status.

Exit evidence: targeted regressions, full local gate, repository-required review, browser checks, and fixture cleanup. List any incomplete acceptance items explicitly.

## Phase 5 Publication and production verification

Pending separate publication authorization for the evaluation corrections.

- Publish reviewed changes through the repository workflow.
- Check CI and the Hostinger deployment result for the exact revision.
- Recheck corrected metric populations, offline reload, keyboard dates, and mobile first-viewport behavior on production.
- Apply production database changes only if a separately reviewed migration becomes necessary; none is currently planned for the evaluation corrections.

## Continuing evaluation

Course collaboration is implemented locally: focused workspace categories, exact
creation reveal/retry, student submit/unsubmit and private course/group chat.
Bounded local acceptance, independent review fixes and cleanup are complete;
coverage limits are recorded in TASKS.md and docs/qa/2026-10-25-course-collaboration.md.
Hosted rollout is separate and must
follow docs/qa/course-collaboration-operations.md before frontend activation.

Use role-appropriate evaluation questionnaires and documented hands-on procedures. Keep software-quality claims bounded by the supporting tests and user results; local checks are not an ISO certification or proof of academic outcomes.

Private research documents and machine-specific paths stay in ignored local references.

## Forest + Cream redesign (local, unpublished)

The approved 12-task redesign is implemented through Task 11. Task 12 integrates
recovery surfaces, legacy dependency removal, compiled component proof, final
role/device/offline acceptance, review and local checkout synchronization.
See TASKS.md and docs/qa/2026-10-28-forest-cream-redesign.md for current evidence.
Publication and hosted deployment require separate authorization.
