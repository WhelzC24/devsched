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

## Problem

BISU Calape students track academic work across surfaces that do not know about each other:
deadlines announced in class, group work coordinated over chat, personal to-dos kept on paper or
in a phone app, and instructor expectations that live only in the instructor's head. Nothing holds
the whole picture, so the failure is not forgetting a single task — it is not being able to see
which of thirty obligations matters next.

Instructors have the mirror-image problem. They can see the work they set, but not the rest of a
student's load, so they cannot tell whether a deadline lands in a quiet week or on top of four
other submissions.

DevSched exists to be the single place that holds all of it: personal tasks, course work, and
group projects, with deadlines and ownership visible without hunting across pages, and with the
same data legible to instructors and administrators at their own scope.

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

## Architecture and data flow

**There is no application backend.** The browser talks to Supabase Postgres directly through
`supabase-js`. There is no server of ours between the two, and no place to put a trusted check.

```
React 19 PWA  ──  supabase-js  ──▶  Supabase Postgres
(browser)                            · Row Level Security decides every read and write
                                     · SECURITY DEFINER RPCs decrypt PII
                                     · service worker caches shell + GET responses
```

Consequences that constrain every change:

- **Authorisation is the database's job, not the client's.** A check written in React is a hint;
  the policy in Postgres is the rule. Client-side filtering is presentation, never security.
- **Anything shipped to the browser is public.** Only the anon key and `VITE_*` build-time values
  belong in client code. A Postgres connection string or service-role key in the bundle is a
  credential leak, not a style problem.
- **Schema changes go through `supabase/migrations/`**, applied via the Supabase workflow. Drizzle
  is not part of this stack; running it here would desync the migration history.

## Security and privacy

| Boundary | Mechanism | Current state |
| --- | --- | --- |
| Who may read or write a row | Row Level Security | **62 policies across 18 tables — RLS enabled on all 18** |
| Personally identifying profile fields | Encrypted at rest in `bytea` columns | `full_name`, `email`, `student_id`, `department`, `year_level` |
| Reading those fields | `SECURITY DEFINER` decryption RPCs | `get_current_profile_decrypted`, `get_profiles_decrypted`, `get_admin_profiles_decrypted` — granted to `authenticated` and `service_role`, never `anon` |
| Sign-in | Supabase Auth, PKCE flow | `flowType: 'pkce'` is set explicitly; the library default is `implicit`, which would put access and refresh tokens in the URL fragment |
| Uploaded files | Bucket policies keyed on the owner's folder | `resources` private; `avatars` public-read, owner-only write |

Rules that follow from the table:

- Profile PII is **never** read by selecting `public.profiles` directly. Use the RPCs, or the
  fields come back encrypted.
- Recreating any of those RPCs re-grants `EXECUTE` to `anon` through Supabase's default
  privileges. Revoke it explicitly; `revoke ... from public` does not cover a named role.
- 14 `SECURITY DEFINER` functions exist and that is expected — they are the decryption RPCs plus
  operations like `join_course_by_code` that must bypass RLS deliberately. Adding another is a
  security decision, not a convenience.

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

Anything that weakens, bypasses, or works around RLS is a **security change** and must be raised
explicitly, never decided quietly — including "temporarily" during development. The mechanism and
its current state are in [Security and privacy](#security-and-privacy) above.

This is also the answer to "why not MySQL": MySQL has no row-level security, so this architecture
would require a full server-side API plus every access rule reimplemented in application code.

## Known limitations

Accepted, with reasons. Recorded here so they are defended rather than discovered.

| Limitation | Why it stands |
| --- | --- |
| Leaked-password protection is disabled | Supabase gates the HaveIBeenPwned check behind a paid plan. The advisor warning will persist on the free tier; it is a plan limitation, not a defect. |
| No CI pipeline | GitHub Actions is disabled on this account by an external billing lock. Local gates — lint, typecheck, tests, build — are the active substitute and are run before every commit. |
| Tests are mostly source-text assertions | Roughly 497 `toContain` checks against file contents versus 11 that call a function and check its result. They catch removed markup and copy, not broken behaviour. Pure modules like `dashboardGroupProjects` show the better pattern. |
| `pg_net` lives in the `public` schema | Installed there by the Supabase push-notification setup. Moving it risks breaking the webhook path for no functional gain. |

## Acceptance

Functional acceptance criteria — per-role workflow scripts, security checks, realtime checks, and
bug severity rules — live in
[docs/testing/data-gathering-readiness-checklist.md](docs/testing/data-gathering-readiness-checklist.md).
That file is the executable form of this specification; this file states *what* must be true, and
the checklist states *how you confirm it*.
