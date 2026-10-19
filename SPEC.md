# Titus AI specification

## Problem

Codex installations mix portable configuration with credentials, sessions,
caches, and other machine-local state. Coding agents also need consistent
instructions and reusable workflows without replacing project-specific
requirements.

## Users

The primary user is a developer who works across Linux, macOS, and Windows and
wants the same safe Codex baseline in multiple repositories.

## Required behavior

- Install global Codex instructions, configuration, rules, local-model
  profiles, and reusable skills from this repository.
- Optionally install an explicit list of recommended Codex plugins from
  configured marketplaces.
- Trust the current user's `~/github` directory and every Git worktree
  discovered recursively beneath it on each installation.
- Preview installation without changing the target system.
- Preserve existing managed targets in timestamped backups before replacement.
- Leave credentials, sessions, history, caches, plugin state, and runtime
  databases untouched unless plugin installation is explicitly requested.
- Support repeated installation without replacing already-correct links.
- Provide project-planning templates and separate planning from pull-request
  readiness.
- Use built-in Codex review with the scope matching uncommitted work, a branch,
  or a commit, with affected validation and review repeated after actionable fixes.
- Commit validated task-owned changes in coherent batches under standing local
  authorization; require separate authorization for publication actions.
- Validate repository structure, configuration syntax, skill metadata,
  documentation consistency, and installer behavior.
- Run Linux, macOS, and Windows validation for pull requests and default-branch
  pushes.

## Architecture

- `codex-home/` contains portable files installed into `CODEX_HOME`.
- The installer renders `config.toml` with machine-specific exact trust entries
  while linking the other managed files.
- `.agents/skills/` contains reusable workflows linked into `AGENTS_HOME`.
- `scripts/install.sh` and `scripts/install.ps1` perform user-scoped
  installation.
- `codex-plugins.txt` records plugin selectors installed only through the
  explicit plugin option.
- `scripts/validate.sh` and installer integration tests provide local and CI
  evidence.
- `AGENTS.md`, this specification, `ROADMAP.md`, and `TASKS.md` define how the
  repository is maintained.

## Security and privacy

- Never track authentication files, session history, caches, logs, or runtime
  databases.
- Do not require administrator privileges for normal installation.
- Keep destructive actions narrowly scoped and require explicit authorization.
- Give GitHub Actions the minimum permissions required by each job.
- Pin third-party actions and let Dependabot keep those pins current.

## Compatibility

- The shell installer targets Bash on Linux and macOS.
- The PowerShell installer targets supported Windows PowerShell environments
  capable of creating symbolic links.
- Optional tools may add validation but must not make ordinary installation
  depend on unrelated developer tooling.

## Non-goals

- Mirroring the complete Codex home directory.
- Managing credentials, plugin caches or authentication, sessions, or caches.
- Installing plugins without an explicit opt-in.
- Replacing project-specific `AGENTS.md` or requirements.
- Installing Codex, Claude Code, third-party review CLIs, or local model
  servers.
- Adding security scanners that do not support the repository's languages.

## Acceptance criteria

- `./scripts/validate.sh` passes from a clean checkout.
- Linux and macOS installer integration tests verify dry-run safety, backup
  preservation, machine-local configuration state, correct links, generated
  GitHub trust entries, and idempotence in isolated temporary directories.
- Windows CI verifies the equivalent PowerShell installer behavior.
- Installer tests verify plugin opt-in and dry-run behavior without contacting
  a live marketplace.
- Every skill has valid front matter and the documented skill inventory matches
  the actual directories.
- The pull-request readiness workflow requires a clean Codex review loop and
  does not depend on a third-party review service.
- Pull requests run validation and dependency review on the latest commit.
- Workflow documentation covers planning, implementation, review, manual
  testing, and merge gates.

## Unresolved questions

- Whether future installers should offer optional user-wide Claude Code
  instructions in addition to the repository-local `CLAUDE.md` routing.

---

# DevSched specification

**DevSched: A Progressive Web Application for Centralized Academic Workload Optimization and
Collaborative Project Tracking.**

## Authority

The authoritative requirements live in the thesis document approved by the thesis panel. Its local
path is recorded in the ignored `LOCAL_REFERENCES.md` file when that file is available. **This file
is derived from it, not a substitute for it.** Where the
two disagree, the thesis document wins and this file is the one that needs fixing.

Scope is set by the panel, not by preference. Treat any change to it as the user's decision: flag
it, do not assume it.

## Routing

Read only the documents needed for the task:

- `docs/testing/data-gathering-readiness-checklist.md` for per-role verification scripts.
- `docs/context/CONTEXT.md` when a domain term is unclear.

## Problem

BISU Calape students track academic work across surfaces that do not know about each other:
deadlines announced in class, group work coordinated over chat, personal to-dos kept on paper or in
a phone app, and instructor expectations that live only in the instructor's head. Nothing holds the
whole picture, so the failure is not forgetting a single task — it is being unable to see which of
thirty obligations matters next.

Instructors have the mirror-image problem. They can see the work they set, but not the rest of a
student's load, so they cannot tell whether a deadline lands in a quiet week or on top of four
other submissions.

DevSched exists to be the single place that holds all of it, with the same data legible to
students, instructors, and administrators at their own scope.

## Users

A standalone PWA for BISU Calape, on its own centralised Supabase database. Role determines portal:

| Role | Portal | Provisioning |
| --- | --- | --- |
| Student | `/dashboard` | Public registration, or Google sign-in |
| Instructor | `/instructor-dashboard` | Provisioned by the school |
| Administrator | `/admin-dashboard` | Provisioned by the school |

## Required behavior

A capability is in scope when it is **native to DevSched and backed by this project's own Supabase
tables**. Classroom-style and Monday-style capabilities are welcome when built that way.

### Access

- Sign in with a Google `@bisu.edu.ph` account (the primary path) or with email and password.
- Public registration creates **student** accounts only.
- A Google account's picture and full name are imported on first sign-in; any user can upload,
  replace, or remove their picture afterwards.
- Every role sees only what Row Level Security permits, enforced in the database rather than the
  interface.

### Personalized Task Management

- Create, edit, and delete personal tasks carrying title, description, due date, priority, and
  status.
- Move a task between statuses by dragging it; the board reflects the move immediately and persists
  it, reverting visibly if the write fails.
- Classify tasks on an Eisenhower matrix from **user-supplied inputs only** — urgency from the due
  date, importance from the user-set priority.
- View tasks and institutional events on a month, week, or day calendar, and reschedule by dragging.
- See completion progress across every task RLS makes visible.
- Receive due-date reminders in-app, and by Web Push when the user has granted permission.

### Collaborative

- Create a project, individual or group, optionally linked to a course section.
- A group project has a Group Leader. Transferring leadership requires the recipient to accept.
- Assign tasks to members on a shared board; record comments and an activity trail.
- Join a course with a class code.
- Instructors publish posts, materials, and assignments to a course; students submit; instructors
  grade and return submissions.
- A course workspace shows the roster, stream, materials, assignments, and linked projects.

### Administrative

- Manage the institutional calendar, class schedules, and announcements.
- Oversee course sections and projects across the campus.
- Manage user records and roles.
- Record security-relevant events to an audit log.

### Offline and installation

- Install to the home screen as a PWA.
- Serve previously visited routes from cache while offline, and show a dedicated offline page for
  routes that were never cached.

## Modules

DevSched is defended by **module** but built as components and routes. This table is the
traceability link between the two.

| Thesis module | Surfaces | Primary artefact | Instructor/admin visibility |
| --- | --- | --- | --- |
| Administrative | `/admin-dashboard` (Institutional Calendar · Class Schedules · Announcements · Course Oversight · Project Oversight · Overview · Users · Audit Log) | Institutional event, announcement, course section, user record | Full — this *is* the oversight surface |
| Personalized Task Management | `/tasks` · `/priority-matrix` · `/progress` · `/calendar` | Task with deadline, priority, status | Instructor sees student workload via the students tab |
| Collaborative | `/projects` · `/projects/:projectId` · `/courses/:courseId` | Shared board, members, submissions, activity | Instructor sees boards and submissions per course |

## Architecture

**There is no application backend.** The browser talks to Supabase Postgres directly through
`supabase-js`. There is no server of ours between the two, and no place to put a trusted check.

```
React 19 PWA  ──  supabase-js  ──▶  Supabase Postgres (18 tables)
(browser)                            · Row Level Security decides every read and write
                                     · SECURITY DEFINER RPCs decrypt PII
                                     · service worker caches shell + GET responses
```

- Authorisation is the database's job. A check written in React is a hint; the policy in Postgres
  is the rule. Client-side filtering is presentation, never security.
- Anything shipped to the browser is public. Only the anon key and `VITE_*` build-time values
  belong in client code.
- Schema changes go through `supabase/migrations/`. Drizzle is not part of this stack; running it
  here would desync the migration history.
- Presentation files do not query the database. Queries belong in `src/hooks/use*.ts` or
  `src/lib/*.ts`, enforced by an ESLint boundary rule so a redesign cannot disturb data access.

## Security and privacy

| Boundary | Mechanism | Current state |
| --- | --- | --- |
| Who may read or write a row | Row Level Security | **62 policies across 18 tables — enabled on all 18** |
| Personally identifying profile fields | Encrypted at rest in `bytea` columns | `full_name`, `email`, `student_id`, `department`, `year_level` |
| Reading those fields | `SECURITY DEFINER` decryption RPCs | `get_current_profile_decrypted`, `get_profiles_decrypted`, `get_admin_profiles_decrypted` — granted to `authenticated` and `service_role`, never `anon` |
| Sign-in | Supabase Auth, PKCE flow | `flowType: 'pkce'` set explicitly; the library default is `implicit`, which would put access and refresh tokens in the URL fragment |
| Uploaded files | Bucket policies keyed on the owner's folder | `resources` private; `avatars` public-read, owner-only write |

- Profile PII is **never** read by selecting `public.profiles` directly. Use the RPCs, or the fields
  come back encrypted.
- Recreating any of those RPCs re-grants `EXECUTE` to `anon` through Supabase's default privileges.
  Revoke it explicitly; `revoke ... from public` does not cover a named role.
- 14 `SECURITY DEFINER` functions exist and that is expected — the decryption RPCs plus operations
  such as `join_course_by_code` that must bypass RLS deliberately. Adding another is a security
  decision, not a convenience.

## Compatibility

- Modern evergreen browsers on desktop and mobile.
- **HTTPS is required.** Service workers do not run over plain HTTP, so without it the app silently
  degrades to an ordinary website with no install prompt and no offline support.
- Layouts are responsive from 390px upward; drag interactions work by touch as well as pointer.
- `VITE_*` environment variables are baked in at build time, so changing one requires a rebuild and
  redeploy, not a server restart.

## Non-goals

- **External LMS and registrar integrations.** Google Classroom, Monday.com, Moodle, Canvas,
  Blackboard, and registrar APIs are out of scope and none may be introduced. This is a boundary
  about *integration*, not capability: building a course-posts feature is in scope; syncing one from
  Google Classroom is not.
- Predictive or machine-learning prioritisation of any kind.
- Public self-registration for instructor or administrator accounts.
- A server-side application tier. The browser-to-Postgres architecture is deliberate.

## Invariants

Constraints that hold regardless of how the interface is redesigned.

### PWA qualification must survive every change

A service worker, responsive layouts, and offline access are what make this a PWA rather than a
website. Breaking any of them breaks the thesis claim, not just a feature.

### Prioritisation is deterministic, never predictive

The Eisenhower matrix classifies on user-supplied inputs only. Copy must not imply otherwise —
never "suggested", "recommended for you", "smart", or "predicted". This constrains wording as
strictly as it constrains logic.

### Features are described as DevSched modules, never as integrations

"Course posts", not "Google Classroom sync". This applies to user-facing copy, documentation, and
the defence itself. The naming follows the architecture: these genuinely are native modules.

### Academic language, never database shape

Users see **Group Leader**, not `manager`; **Course Section**, not `section_id`. This applies to
visible text, `label`, `placeholder`, `title`, and `aria-label`.

### Row Level Security is load-bearing

Anything that weakens, bypasses, or works around RLS is a **security change** and must be raised
explicitly, never decided quietly — including "temporarily" during development.

This is also the answer to "why not MySQL": MySQL has no row-level security, so this architecture
would require a full server-side API plus every access rule reimplemented in application code.

## Acceptance criteria

- Every role's workflow script in
  [docs/testing/data-gathering-readiness-checklist.md](docs/testing/data-gathering-readiness-checklist.md)
  passes on the deployed build. That checklist is the executable form of this specification: this
  file states what must be true, the checklist states how you confirm it.
- The local gate passes from a clean checkout: lint, typecheck, tests, build.
- Supabase security advisors report **zero errors**; every remaining warning is listed under Known
  limitations with a reason.
- RLS refuses cross-user access when exercised directly against the API, not merely hidden in the
  interface.
- User-facing changes are verified visually on the affected role portal, with the browser console
  and Supabase requests checked for failures.
- The service worker serves previously visited routes offline, and `/offline` answers routes that
  were never cached.

## Known limitations

Accepted, with reasons. Recorded so they are defended rather than discovered.

| Limitation | Why it stands |
| --- | --- |
| Leaked-password protection is disabled | Supabase gates the HaveIBeenPwned check behind a paid plan. The advisor warning persists on the free tier; a plan limitation, not a defect. |
| No CI pipeline | GitHub Actions is disabled on this account by an external billing lock. The local gate is the active substitute and runs before every commit. |
| Tests are mostly source-text assertions | Roughly 497 `toContain` checks against file contents versus 11 that call a function and check its result. They catch removed markup and copy, not broken behaviour. `dashboardGroupProjects` shows the better pattern. |
| `pg_net` lives in the `public` schema | Installed there by the Supabase push-notification setup. Moving it risks breaking the webhook path for no functional gain. |

## Unresolved questions

- Whether email and password sign-in should remain after the defence. Google is now the primary
  path and every student has an `@bisu.edu.ph` account, but the demo logins used during the defence
  and the school-provisioned instructor and administrator accounts currently depend on it.
