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

Creation follow-through, submit/unsubmit, chat, their local database/realtime
tests, complete gate/review, final physical-device checks and fixture cleanup are
not yet complete. See the approved implementation plan and TASKS.md. Historical
task-status corrections are recorded separately in the task backlog audit.
