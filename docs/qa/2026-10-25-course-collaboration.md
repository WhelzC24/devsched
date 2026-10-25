# Course collaboration implementation evidence

Local work in progress on `feat/course-collaboration`, based on `c2c97a3`.
No hosted migrations or publication are performed by this implementation.

## Phase 1: focused workspace navigation

- Baseline: 630 tests / 106 files. Navigation changes: 638 tests / 107 files pass;
  TypeScript, affected ESLint and the production build also pass.
- Course navigation regressions were observed failing before implementation.
  Project section/draft regressions likewise failed before the project layout.
  A Grades-to-assignment regression failed and then passed with scoped navigation.
- Local built target `http://127.0.0.1:4177` uses the isolated Docker Supabase API
  on port 55421. Dedicated synthetic accounts/course/group are retained in the
  ignored plan workspace for later phases; local email delivery is disabled.
- Student, instructor and admin course categories and student project categories
  were exercised with Playwright. Assignment/review, project task and comment
  drafts survive category switches. Legacy assignment links and score links open
  Assignments; the board and project comments are separate focused sections.
- Inspected desktop and mobile screenshots. Student widths 360/390/768/900/1100
  had no page horizontal overflow. Instructor desktop 1440/mobile390 and admin
  mobile390/dark were inspected. A narrow-label visual failure was corrected by
  reserving mobile button width for text/counts; Assignments occupies one text
  line at360. Desktop retains icons. Header/sidebar/global navigation remain
  distinct. Late screenshots wait for the selected panel and disable finite
  animations rather than capturing a transition frame.
- mobile-mcp reports the physical OPPO A3x connected. Native installed-PWA checks
  for the new collaboration scope remain part of the final acceptance phase.

## Phase 2: exact-item creation navigation

- Creation uses the returned/stable record ID rather than matching titles. The
  shared consumer waits for rendered content and dialog closure, focuses once,
  and highlights for 1.5 seconds; it respects reduced motion and rejects late
  route/account completions. Tall cards align their beginning below fixed chrome.
- Built local browser checks covered personal tasks/projects, course creation,
  posts/materials/assignments, project tasks/comments/announcements, group project
  redirects, individual-batch result links, administrative notices and CSV imports.
  The inspected desktop/mobile destinations had no horizontal overflow. Pending
  local task publication and subsequent search changes have regression coverage.
- Fault injection accepted a course post on the server, then dropped its response.
  Automatic confirmation found one record. When confirmation reads also failed,
  a manual retry retained the ID, produced one record and focused it at 360px.
  A tall assignment initially focused above the viewport; the regression now
  aligns its heading inside the visible area.
- Direct inserts confirm ambiguous responses with authorized ID reads; they never
  upsert an original payload over newer remote edits. Bulk confirmations are
  chunked to avoid URL/row limits. The new local-only creation-receipt migration
  makes group/individual project RPC retries return the original IDs and checks
  current active-account/course authority before receipt access.
- PGlite and actual isolated PostgreSQL checks cover retries, changed requests,
  preserved newer data, concurrent group creation, individual batches and lost
  responses. The first Codex review found an unrelated roster update changing a
  group retry key. A component regression reproduced it; the key now contains
  only actual submitted fields. Follow-up Codex review found no actionable regressions.
- Current phone check: ADB and mobile-mcp both report no connected device. The
  requested Docker fallback cannot map `/dev/kvm` because it is absent from the
  Docker VM. No host virtualization settings were changed and no paid cloud
  device was allocated. Installed-PWA coverage remains pending.

### Creation-flow inventory

| Flow | Saved identity | Destination |
| --- | --- | --- |
| Instructor/admin course | Retained client UUID | Course heading |
| Personal project | Retained client UUID, no INSERT return representation | Project heading |
| Course group project | Retained operation UUID, server receipt project UUID | Project heading |
| Course individual batch | Retained operation UUID, ordered server UUIDs | One summary with exact workspace links |
| Personal task / published local draft | Existing command result / stable draft UUID | Task board, exact task filter |
| Course post, material, assignment | Retained client UUID | Owning category and exact card |
| Project task/comment | Existing local command result; retained UUID for online fallback | Board/Comments exact record |
| Project announcement | Retained client UUID | Announcements exact card |
| Class/campus event | Retained client UUID | Created date, day view, exact entry |
| Calendar quick task | Existing task command result | Calendar day and exact entry |
| Admin schedule CSV | Retained per-row UUIDs | One import summary and exact calendar links |
| Admin general notice | Retained client UUID, one shared notification | Exact broadcast history row |

Auth, enrollment, approval, roster transfers, upload staging and background
notification/activity inserts are outside content-creation reveal scope.

The phase-2 full local gate passes: 659 tests / 111 files, TypeScript, ESLint,
database suites, build, design/token checks, PWA verification and contrast.
Repository validation also passes. In a local browser offline check, a project
task focused immediately, then synchronized under the same UUID; the database
and a reload each showed one record. A new off-month instructor class opened its
January 15, 2027 day and exact entry at 360px without page overflow.

## Lighthouse MCP

Built sign-in `/auth?view=signin`, default throttling, Lighthouse13.5.0:

| Mode | Performance | Accessibility | Best practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Mobile | 82 | 100 | 100 | 82 |
| Desktop | 63 | 100 | 100 | 82 |

LCP was about3.9s mobile and3.7s desktop. These scores cover sign-in, not protected
course/project workspaces; the MCP audit has no authenticated-session input.
Functional/screenshot checks above establish the inspected protected layouts.

## Remaining acceptance

Submit/unsubmit, chat, their local database/realtime
tests, complete gate/review, final installed-device checks and fixture cleanup are
not yet complete. See the approved implementation plan and TASKS.md. Historical
task-status corrections are recorded separately in the task backlog audit.

Phase 2 Lighthouse repeat, same built sign-in target/default throttling:
mobile82/100/100/82 (LCP3.8s), desktop62/100/100/82 (LCP3.9s).
Authenticated workspaces are outside the Lighthouse MCP session capability.

An admin broadcast response was deliberately dropped after acceptance: one POST,
one shared history row and exact focus; both creation dialogs closed. Local
email delivery stayed disabled. The complete phase-2 follow-up Codex review is
clean; its targeted tests passed. Installed-device coverage remains unavailable.
