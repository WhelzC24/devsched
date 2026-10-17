# Calendar Usability Implementation Plan

> **For agentic workers:** Implement the tasks in order. Each task has its own acceptance checks; use the course-class audience specified below unless the user changes it.

**Goal:** Make the student, instructor, and admin calendar easier to navigate and read on desktop and mobile while making event scope, deadlines, errors, and keyboard behavior trustworthy.

**Architecture:** Keep `AcademicCalendar` as the shared role-aware screen. Normalize institutional events, course-class events, project deadlines, and tasks into a common display model, but retain separate database ownership and write rules. Put date/view state in the URL and keep small presentation and query helpers beside the existing academic-calendar feature.

**Tech Stack:** React 19, React Router 7, TypeScript, Supabase/Postgres RLS and Realtime, Sass, Vitest, Testing Library, Playwright MCP.

**Spec:** `SPEC.md` (Personalized Task Management and Administrative sections); this plan also incorporates the 2026-10-16 desktop/mobile calendar evaluation.

## Course-class audience

- An instructor-created class belongs to exactly one `course_sections` row and is visible to that section's instructor, enrolled students, and admins. The instructor selects the section in Add Class. A campus-wide class remains an admin institutional event. If the user specifies a different audience, revise Task 1's schema and policies before coding.
- Existing `institutional_events` rows with `event_type = 'class'` remain campus-visible legacy records until an admin deliberately reclassifies them. Do not infer a section or silently delete/hide them.

## Global constraints

- Preserve existing personal-task offline queue and task drag-rescheduling behavior. Calendar event creation/deletion remains online-only; do not queue announcements or institutional events.
- Preserve the current event categories and the `DESIGN.md` visual system. Motion should be subtle and respect `prefers-reduced-motion`.
- Apply access rules in Postgres RLS, not only in the UI. Keep existing campus events readable while new course-class rules are introduced.
- No unrelated refactor of the large `AcademicCalendar.tsx` component. Extract only the date/query/presentation responsibilities these tasks change.
- Do not commit, push, migrate production, open a PR, or deploy as part of this planning request.

## Review focus

- A student not enrolled in a section must neither read its class entries nor create them, even by direct API request.
- An instructor must not create a class for someone else's section; an admin can see all sections and campus events.
- A late-December calendar and Upcoming panel must include eligible early-January entries.
- Fetch errors must never appear as a successful empty calendar or erase previously visible data without explanation.
- Dense days, narrow screens, keyboard-only navigation, and event details must remain usable without hidden events or lost focus.

## Task 1: Separate course classes from campus events

**Files:** Add a migration under `supabase/migrations/`; modify `src/features/academic-calendar/useCalendarEvents.ts`, `AcademicCalendar.tsx`, and focused tests. Inspect the existing `course_sections`, `enrollments`, institutional-event policies, and notification triggers before writing SQL.

- [ ] Add a `course_calendar_events` table with `section_id`, title, description, date, optional start/end times and location, creator, timestamps, and date/section indexes. Reuse existing section-membership/role helpers where appropriate.
- [ ] Add RLS: enrolled students read their section; owning instructors read/write their section; admins read/manage all. A forged `created_by` or `section_id` cannot grant extra access. Do not add a notification trigger in this calendar usability release; Realtime refresh provides live visibility.
- [ ] Add the table to Realtime publication and the calendar refresh subscriptions, using the existing migration pattern. Keep `institutional_events` unchanged for the first deployment step so the new table can be deployed before the UI.
- [ ] Change instructor Add Class to require one of the instructor's sections and write to `course_calendar_events`; keep admin Add Event on `institutional_events`. Surface a clear no-section state. Fetch and display section labels with class details.
- [ ] After the new UI is active, tighten `institutional_events` write policies to admin-only. Preserve legacy class rows and existing admin CSV/event flows; test the migration order and rollback path in a disposable database before production.

The admin-only write policy is prepared in `docs/superpowers/pending-migrations/20261016065200_institutional_events_admin_writes.sql`. It must remain outside `supabase/migrations/` until the additive table migration and updated frontend are live and verified; then move it into `supabase/migrations/` and apply it as a separate rollout.
- [ ] Verify database role matrix (enrolled/unenrolled student, owning/other instructor, admin), Realtime visibility, legacy events, and both creation forms. Run the relevant SQL/database tests and targeted component tests.

## Task 2: Make data and summaries complete and truthful

**Files:** Modify `useCalendarEvents.ts`, `calendarEventModel.ts`, `AcademicCalendar.tsx`; add focused query/model tests.

- [ ] Query by the visible date range plus the full Upcoming window instead of only `year`, so December-to-January results and off-month calendar cells load. Normalize each source to a stable entry ID, category, date, time, description, location, section, and destination/details action.
- [ ] Check Supabase `{ error }` for each query. Return explicit loading/error/refresh state and preserve the last successful data during a retry; distinguish unavailable data from a genuinely empty date.
- [ ] Include project due dates in Upcoming, sort consistently by date/time, deduplicate any representation of the same entry, and make each Upcoming row actionable. Make week and month overflow counts actionable rather than silently slicing events.
- [ ] Rename the exam stat `Exams This Month` to match its displayed-month count. Make the count's date range explicit in day/week view and avoid implying the currently selected day is the stat range.
- [ ] Test year boundaries, failed queries, retry, project due dates, sort/deduplication, dense overflow, and counter labels. Confirm task and project visibility still respects their existing RLS.

## Task 3: Make navigation predictable and restorable

**Files:** Modify `AcademicCalendar.tsx`; add a small URL/date-state helper if needed and focused tests.

- [ ] Represent `view=month|week|day` and `date=YYYY-MM-DD` in the calendar URL. Parse invalid values safely, preserve other query parameters, and update history intentionally so Back, Forward, refresh, and shared links restore the same view and date.
- [ ] Keep displayed month, selected date, header range, and arrow behavior synchronized. Today returns to today's date without unexpectedly switching view.
- [ ] When a mobile day tap switches from a scrolled month to Day view, scroll the calendar content/header into view and place focus on the Day heading or first meaningful control. Preserve scroll/focus appropriately for other transitions.
- [ ] Initialize Add Class/Add Event from the selected date on every open, not from mount-time today; leave user edits intact while the form is open. Offer a visible Add Personal Task action in an empty student Day view.
- [ ] Test deep links, malformed dates, month/year boundaries, Back/Forward, selected-date form defaults, and the scrolled mobile transition.

## Task 4: Put useful information first on mobile and expose details

**Files:** Modify `AcademicCalendar.tsx` and its calendar styles in `src/index.scss`; extract a focused selected-day agenda/details component only if it reduces duplication.

- [ ] Add a compact selected-day agenda immediately below the month grid on mobile and beside the grid on desktop. Show event type, readable local time, course/section if relevant, and a clear task/project destination.
- [ ] Make every institutional/course event open an accessible details sheet/dialog with title, date, formatted start/end time, description, location, audience/section, and permitted actions. Preserve modal focus trapping and restore focus on close.
- [ ] Put Upcoming above legend and month stats on narrow screens; keep type explanation available but visually secondary. Keep the existing day-tap behavior and make a `+N more` action open the selected day's full agenda.
- [ ] Format SQL `TIME` values for the user's locale without seconds (for example, `8:00 AM–5:00 PM`); handle absent/one-sided times and reject end-before-start in creation forms.
- [ ] Verify rendered layouts at 390, 768, and 1440 px, light/dark, empty and dense days, long titles, keyboard focus, and overlays. Check student, instructor, and admin screens.

## Task 5: Keyboard access and restrained motion

**Files:** Modify `CalendarDragTargets.tsx`, `AcademicCalendar.tsx`, and `src/index.scss`; add interaction tests.

- [ ] Replace the 42 independent day tab stops with one predictable calendar-grid entry point and arrow-key date navigation, with Home/End and PageUp/PageDown if consistent with the chosen grid pattern. Announce full dates and event counts; keep visible focus and separate day selection from nested event/add controls.
- [ ] Retain mouse/touch drag-and-drop and provide keyboard-accessible task navigation/rescheduling without relying on drag gestures. Do not make non-actionable event chips look like buttons.
- [ ] Add only a short selected-day agenda/details transition (roughly 160–200 ms opacity and small vertical movement); remove it under reduced motion. Avoid animation on every month cell or looping attention effects.
- [ ] Test keyboard and screen-reader semantics, focus restoration, reduced-motion behavior, and touch drag/select interactions.

## Final verification and release order

- [ ] Run targeted calendar and database tests while implementing, then `npm run gate` (typecheck, lint, tests, database tests, build, design/PWA/contrast checks). Run `codex review --uncommitted` after the complete local gate; resolve actionable findings.
- [ ] Run Playwright MCP visual and interaction checks for student, instructor, and admin at 390/768/1440 px, light/dark, with sparse/dense and offline/error states. Specifically verify a mobile month-to-day tap after scrolling, a December/January boundary, and class visibility across accounts in real time.
- [ ] Deploy additive table/RLS/Realtime migration first; verify it. Deploy UI second; verify all roles. Apply the institutional write-policy tightening last and verify admin import plus instructor class creation again. Review legacy campus class rows before any later data migration.

**Out of scope:** recurring schedules, reminders/notification redesign, offline event queueing, a new calendar library, and bulk migration of legacy class rows. Revisit these only after the core calendar behaviors pass.
