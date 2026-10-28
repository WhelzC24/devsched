# DevSched Forest + Cream redesign

## Status and intent

The user approved the Forest + Cream palette and the interactive dashboard and
calendar/task-node icon concept on 2026-10-28. This specification records that
visual approval and defines the remaining migration scope. A fresh builder check
reported "nothing important left". The user approved the written specification
on 2026-10-28; production migration has not started.

Replace the existing maroon/Bootstrap presentation with locally owned shadcn/ui
components and a coherent desktop/mobile academic workspace. Preserve the
working product, its permissions, and its data throughout the migration.

## Approved direction

- Forest green branding and primary actions, warm cream canvas, white cards,
  restrained blue links, quiet borders and moderately rounded controls.
- Deep green-charcoal surfaces and brighter green actions in dark mode.
- An understated global navigation rail that expands as a desktop drawer on
  hover or keyboard focus. Expansion overlays rather than repeatedly reflowing
  page content. A mobile drawer and role-appropriate bottom navigation remain.
- Page-specific navigation remains within the page; course/project sections keep
  their own addressable categories and mounted drafts.
- Dashboard hierarchy: greeting/context, concise workload counts, timely work,
  relevant project/oversight panel, and recent announcement. The approved preview
  includes Student, Instructor and Admin variations.
- The updated brand mark retains a calendar and four connected task nodes. The
  simplified geometry and Forest/Cream treatment are approved as the icon
  direction; platform exports still require small-size and crop verification.
  The [approved icon concept](assets/devsched-forest-icon-concept.svg) is retained
  as a portable design reference, separate from the production icon files.

The preview illustrates presentation, not new business logic. Its sample names,
counts, dates, progress, messages and sync badge are not requirements to invent
data or show a successful state unconditionally. Production uses existing role
scoping, truthful loading/error/empty states and actual offline synchronization.

## Approaches and choice

1. **Replace everything at once.** A shorter period with two styling systems,
   but a broad regression surface and an unusable intermediate checkout.
2. **Migrate shared foundations and then complete workflows.** Keep the current
   product runnable, introduce isolated shadcn styling, replace coherent groups
   of controls/screens, and uninstall obsolete packages after usages are gone.

Use approach 2. The user explicitly chose to keep installed UI dependencies until
their replacements are provided and integrated. shadcn/ui is the selected source
distribution foundation, not a single replacement for every functional package.

## Theme and typography

| Role | Light | Dark starting value |
| --- | --- | --- |
| Canvas | `#FAF9F5` | `#111B15` |
| Card/popover | `#FFFFFF` | `#19251D` |
| Primary | `#166534` | `#86EFAC` |
| On primary | `#FFFFFF` | `#0E2617` |
| Main text | `#192A20` | `#EDF4EA` |
| Secondary text | `#637064` | `#A9B7A9` |
| Border | `#E4E7DD` | `#304034` |
| Subtle selected surface | `#EDF4E9` | `#253C2B` |
| Link/focus | `#2563EB` | `#93C5FD` |

These are starting tokens, not a substitute for checking rendered contrast.
Provide explicit foreground/background pairs and distinct danger, warning,
information and success tokens. Labels/icons accompany status colors; green
branding must not imply that every selected item is complete or successful.

Builder defaults derived from the approved preview: Inter with system sans-serif
fallback, approximately 14 px card radii and 8 px control radii, quiet separators,
limited shadows, readable body/metadata text and comfortable touch targets. Use
consistent spacing and minimum readable text sizes rather than copying every
pixel of the small mockup. Self-host any adopted font assets.

Dark mode, system preference, visible focus and reduced-motion behavior remain.
Use short, interruptible drawer/transitional motion without delaying sign-in,
data display or interaction. Preserve the existing auth flip-card concept with
a reduced-motion alternative. Welcome/tour frequency and Help replay remain.

## Architecture and migration constraints

- Retain React, TypeScript, Vite, routing, Supabase, IndexedDB, PWA infrastructure
  and existing domain/service hooks. No database migration is expected.
- Add only needed shadcn source components to a clearly defined local UI folder;
  use the current supported Vite/Tailwind integration and pin compatible versions
  during implementation planning. Choose one consistent primitive foundation;
  the builder may select it based on compatibility and accessible behavior.
- Start with buttons, inputs/fields, cards, badges, dialogs/confirmation, selects,
  tabs, menus, tooltips, tables, loading skeletons and feedback surfaces. Reuse
  stable component interfaces where that reduces workflow churn; avoid a second
  permanent abstraction layer that merely mirrors shadcn.
- Bootstrap and Tailwind may coexist only during migration. Prefix/isolate new
  utilities and reset behavior so the new foundation does not globally alter
  unmigrated screens. Theme selectors and portalled overlays must agree.
- Migrate complete affected workflows in desktop and mobile together, including
  dialogs, empty/error/loading/offline states and long content. A replaced shared
  control must be checked in all its callers, not only on the student dashboard.
- Preserve URL routes/query/hash state, post-create reveal, draft retention,
  browser history, role authority, retries and realtime subscription ownership.
- Keep notification permission, update/install, offline and conflict surfaces
  usable without covering primary actions, keyboards or bottom navigation.
- Audit every package before removal. Remove Bootstrap/Popper after all dependent
  imports and CSS classes are migrated. Remove Sass or old fonts only if unused.
  Lucide, Sonner, motion, TanStack Table and drag-and-drop may remain where their
  functionality is still used. shadcn does not replace those capabilities merely
  by being installed. Do not remove tests, auth or backend packages as UI cleanup.
- Rebuild the new root DESIGN.md when the implementation contract is established,
  recording the new tokens/components rather than restoring the retired maroon
  document. Any automated contract checks must validate the new implementation.

## Account and workflow coverage

| Area | Required preservation during redesign |
| --- | --- |
| Public/auth | Introduction, flip card, email/Google sign-in, register/confirmation, password recovery, admission/setup and welcome/tour |
| All roles | Appropriate shell/navigation, personal/profile/preferences views, notifications, calendar, Help/About and offline/update controls |
| Student | Personal tasks, task board/matrix, courses/joining, assignments/files/submissions/results, personal/course projects, leadership, progress/resources |
| Instructor | Own personal tasks, handled courses and class codes, edit/archive/restore/typed delete, coursework/instruction files, review/gradesheets, schedules/students and course-project oversight |
| Admin | Admissions, users, official courses and instructor assignments, enrollments, schedules/events, announcements, audit/moderation and existing oversight tools |
| Collaboration | Course/project categories, project board/assignees, comments, announcements, activity, eligible submit/unsubmit and course/group chat |
| Realtime/offline | Current account isolation, cached resources, permitted local edits, pending/conflict/retry/discard, reconnect and private file access |

Instructor dashboards retain oversight rather than acquiring student assignment
or leadership powers. Only eligible students remain project task assignees and
leaders. Role selection exists only in the design preview, not as a production
privilege switch. Dashboard statistics must retain their existing population
definitions, error handling, realtime refresh and account boundaries.

## Icon, install and update scope

Maintain one canonical vector mark. Use it consistently in the shell/auth brand,
favicon, standard PWA icons, Apple touch icon, maskable/monochrome exports and
app-related splash assets. Update manifest theme/background and HTML theme-color
declarations to the new theme without changing manifest identity, start URL or
the existing installation identity.

Verify opaque standard icons, maskable safe zones/circular crops, monochrome
alpha/tint handling and legibility at 16/32/48 px as well as launcher sizes.
Keep originals recoverable in Git. Do not promise immediate launcher refresh:
an existing installation can cache its icon independently of the application.
The current service-worker update/recovery behavior must continue to work.

## Phases and exit criteria for the implementation plan

1. **Inventory and baseline:** map routes/role features, shared component callers,
   CSS/package dependencies and current validation. Record existing failures
   separately; use current functionality as the regression baseline.
2. **Foundation and brand:** isolate Tailwind/shadcn, establish theme/fonts and
   shared primitives, finalize canonical icon/export pipeline and new design
   contract. Unmigrated pages remain functional and visually stable.
3. **Shell, auth and dashboard:** implement the approved desktop/mobile direction
   across roles, including focus/hover/touch navigation and real dashboard data.
4. **Academic workspaces:** migrate tasks/matrix, calendar, courses, assignments,
   submissions/review/grades, projects and collaboration without losing controls.
5. **Remaining role tools and recovery:** finish admin/instructor tools, profile,
   preferences, notifications, resources/progress, onboarding/help and PWA/offline
   surfaces; remove obsolete styles/components/dependencies only after coverage.
6. **Integrated acceptance:** validate all role workflows, permissions, realtime,
   offline recovery, install/update and representative long/error/empty states.
   Commit coherent phases and document actual coverage and remaining limitations.

Run affected functional tests during each phase, plus meaningful regressions for
changed interactions. Final gates include typecheck, lint, full unit/database
suites, production build, PWA/icon verification and contrast checks. Inspect
desktop, narrow desktop (including 768-1100 px), and 320-430 px mobile layouts;
check keyboard/focus, touch, scrolling, dialogs, safe areas and reduced motion.

Use isolated Docker Supabase with fictional accounts for mutations/realtime/auth;
do not email real users. Include Lighthouse for desktop/mobile and state its
actual authenticated/public target. Prefer the connected phone for installed-PWA
checks; otherwise use the configured Android emulator and explicitly record the
physical-device coverage gap. Do not broaden this into unrelated backend fixes.

## Rollback and delivery

Keep the old UI recoverable by coherent Git commits while migrating on a feature
branch. A phase is complete only after its checks pass; do not hide missing
features behind the visual refresh. Preserve unrelated user changes. No push,
PR, merge, hosted change or production deployment is implied by visual approval;
obtain publication authorization when the reviewed change is ready.

## Non-goals

No new academic features, permission changes, database redesign, replacement
authentication, chat transport change, offline policy expansion, marketing claims
or claimed ISO certification. The redesign changes presentation and interaction
quality while preserving the approved product rules.
