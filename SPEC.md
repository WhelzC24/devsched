# DevSched — Product Specification

**DevSched: A Progressive Web Application for Centralized Academic Workload Optimization and
Collaborative Project Tracking.**

## Authority

The authoritative requirements live in `docs/[CHECKED 05.22] LANIBA & MAGALLEN CHAPTER 1-2.docx`,
approved by the thesis panel. **This file is derived from it, not a substitute for it.** Where the
two disagree, the thesis document wins — and this file is the one that is wrong and needs fixing.

Scope here is set by the panel, not by preference. Treat any change to it as the user's decision:
flag it, do not assume it.

This file exists because these rules previously lived in two places at once — `.omp/AGENTS.md` and
`DESIGN.md` each carried their own copy of the module list, the integration ban, and the
prioritisation rule. Two owners of one decision is how documents drift apart.

## Routing

| Question | Read |
| --- | --- |
| What must the system do, and what is out of bounds | this file |
| How should it look and behave, component by component | [DESIGN.md](DESIGN.md) |
| Why the design is the way it is | [DESIGN-RATIONALE.md](DESIGN-RATIONALE.md) |
| How do I verify a change | [docs/testing/data-gathering-readiness-checklist.md](docs/testing/data-gathering-readiness-checklist.md) |
| How should I work in this repo | [.omp/AGENTS.md](.omp/AGENTS.md) |
| What does this domain word mean | [docs/context/CONTEXT.md](docs/context/CONTEXT.md) |

## Users

A standalone PWA for **BISU Calape** students, instructors, and administrators, running on its own
centralised Supabase database. Three roles, and the role determines the portal:

| Role | Portal |
| --- | --- |
| Student | `/dashboard` and the student surfaces |
| Instructor | `/instructor-dashboard` |
| Administrator | `/admin-dashboard` |

## Modules

DevSched is defended by **module** but built as components and routes. This table is the
traceability link between the two.

| Thesis module | Surfaces | Primary artefact | Instructor/admin visibility |
| --- | --- | --- | --- |
| Administrative | `/admin-dashboard` (Institutional Calendar · Class Schedules · Announcements · Course Oversight · Project Oversight · Overview · Users · Audit Log) | Institutional event, announcement, course section, user record | Full — this *is* the oversight surface |
| Personalized Task Management | `/tasks` · `/priority-matrix` · `/progress` · `/calendar` | Task with deadline, priority, status | Instructor sees student workload via `/instructor-students` |
| Collaborative | `/projects` · `/projects/:projectId` · `/courses/:courseId` | Shared board, members, submissions, activity | Instructor sees boards and submissions per course |

## In scope

A feature is in scope when it is **native to DevSched and backed by this project's own Supabase
tables**. Classroom-style and Monday-style *capabilities* are welcome when built natively: courses,
posts, materials, assignments, submissions, grading, boards, assignees, comments, activity,
invites, workload.

## Out of scope

**External LMS and registrar integrations.** Google Classroom, Monday.com, Moodle, Canvas,
Blackboard, and registrar APIs are all outside the current scope and none may be introduced.

This is a boundary about *integration*, not about capability. Building a course-posts feature is in
scope; syncing one from Google Classroom is not.

## Invariants

Rules that hold regardless of how the interface is redesigned.

### PWA qualification must survive every change

A service worker, responsive layouts, and offline/cached access are part of what makes this a PWA
rather than a website. A change that breaks any of them breaks the thesis claim, not just a
feature. Note that service workers require HTTPS — on plain HTTP the app silently degrades to an
ordinary website with no install prompt and no offline support.

### Prioritisation is deterministic, never predictive

The Eisenhower matrix classifies on **user-supplied inputs only** — urgency from the due date,
importance from the user-set priority field. No inference, no model, no prediction.

Copy must not imply otherwise. Never "suggested", "recommended for you", "smart", or "predicted".
This is a thesis requirement, not a style preference, and it constrains wording as strictly as it
constrains logic.

### Features are described as DevSched modules, never as integrations

"Course posts", not "Google Classroom sync". This applies to user-facing copy, documentation, and
the defence itself. The naming follows the architecture: these genuinely are native modules.

### Academic language, never database shape

Users see **Group Leader**, not `manager`; **Course Section**, not `section_id`. The full mapping
is a rendering contract and lives in [DESIGN.md § Terminology](DESIGN.md#terminology).

### Row Level Security is load-bearing

DevSched has no backend. The browser queries Postgres directly, and that is only safe because RLS
enforces access in the database — currently 62 policies across 18 tables. Anything that weakens or
bypasses RLS is a security change and must be raised explicitly, never decided quietly.

This is also the answer to "why not MySQL": MySQL has no row-level security, so the same
architecture would require a full server-side API plus every access rule reimplemented in
application code.

## Acceptance

Functional acceptance criteria — per-role workflow scripts, security checks, realtime checks, and
bug severity rules — live in
[docs/testing/data-gathering-readiness-checklist.md](docs/testing/data-gathering-readiness-checklist.md).
That file is the executable form of this specification; this file states *what* must be true, and
the checklist states *how you confirm it*.
