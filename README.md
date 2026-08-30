# DevSched

DevSched is a Progressive Web Application for BISU Calape academic workload management, course workspaces, and collaborative project tracking.

The thesis scope is native DevSched functionality: course posts, materials, assignments, submissions, project boards, workload views, notifications, schedules, and admin oversight are implemented inside DevSched with Supabase. It does not depend on Google Classroom, Monday.com, Moodle, Canvas, registrar APIs, or other external LMS/project-management integrations.

That paragraph is a summary for readers. The normative version — module map, scope boundaries, and
the invariants that must survive a redesign — is [SPEC.md](SPEC.md), which is itself derived from
the panel-approved thesis document. Change SPEC.md first; this summary follows it.

## Thesis Title

**DevSched: A Progressive Web Application for Centralized Academic Workload Optimization and Collaborative Project Tracking**

## Core Roles

### Student

- Sign in to a student portal.
- Join course sections using DevSched class codes.
- View course posts, materials, assignments, and feedback.
- Submit assignments.
- Track personal tasks, course assignments, and project tasks.
- Use the priority matrix, progress, calendar, resources, profile, preferences, and help pages.
- Work inside individual or group project workspaces.
- Request group leadership transfer when applicable.

### Instructor

- Sign in to an instructor portal.
- Create handled course workspaces.
- Share class codes with students.
- Create course posts, materials, and assignments.
- Review submissions, grades, and feedback.
- Create course-scoped group projects and individual projects.
- Monitor student progress, project progress, priority risks, and workload.
- Access handled course and project workspaces without being shown as a student Group Leader.

### Administrator

- Sign in to the admin portal.
- Manage official course sections, instructors, enrollments, schedules, announcements, institutional events, users, project oversight, course oversight, and audit logs.
- Open course and project workspaces from oversight pages.
- Delete institutional events and manage official course cleanup.

Public registration creates **student accounts only**. Instructor and admin accounts are provisioned outside the public register portal.

## Main Modules

- **Administrative Module**: course oversight, project oversight, users, schedules, institutional calendar, announcements, audit log.
- **Personalized Task Management Module**: personal tasks, course assignments, project task context, due dates, priorities, status, progress, calendar visibility, priority matrix.
- **Collaborative Module**: course-scoped project workspaces, group leaders, members, individual projects, board tasks, comments, activity feed, workload, archive/restore/delete.
- **Course Workspace**: posts, materials, assignments, submissions, grading, roster, class codes, project summaries, instructor student progress.
- **Project Workspace**: task board, assignees, comments, activity, team workload, leader transfer, archive/restore/delete.
- **Realtime Updates**: Supabase Realtime refreshes active Course and Project workspaces plus notifications.

## Security And Data Model

- Supabase Auth handles user sessions and password hashing.
- Supabase Row Level Security protects course, enrollment, task, project, submission, notification, and profile access.
- Profile role changes are restricted; users cannot self-promote.
- Public signup ignores role metadata and creates student profiles only.
- Class codes are not selected directly from `course_sections`; authorized views use RPC paths.
- Profile PII is encrypted at rest with `pgcrypto` AES-256 and a Supabase Vault key.
- Decrypted profile values are read through authenticated RPC helpers.
- Project task assignees must be student members of that project.
- Student group leader transfer requires replacement acceptance.

## Tech Stack

- React 19
- TypeScript 6
- Vite 8
- Bootstrap 5 (plain CSS classes, no `react-bootstrap` wrapper)
- Archivo / IBM Plex Sans / IBM Plex Mono, self-hosted via `@fontsource` (latin subsets)
- Supabase Auth, Database, RLS, Realtime, Vault, and RPC functions
- Vite PWA plugin
- Vitest
- OMP browser relay for browser verification
- Graphify for codebase graph updates

## Design System

The interface takes its identity from the DevSched mark: maroon (`#7f1d1d`) on a cool bond-paper
canvas (`#f1f2f4`), with near-black ink (`#171216`) chrome. It is deliberately institutional — a
registrar's counter rather than a consumer app.

- maroon identity, used only for identity: chrome, active nav, primary actions, links
- status hues are reserved and mean one thing each: emerald complete, amber due soon, rose
  overdue, cyan institutional notice
- roles are told apart within the identity family, never by a status hue
- Archivo for headings, IBM Plex Sans for body and data, IBM Plex Mono for codes — self-hosted,
  so there is no third-party request at load
- tight radii (4 / 6 / 10 / 14px), hairline rules instead of shadows, square-cornered status cells
- a 3px leading rule on anything with a deadline, coloured by urgency, so a list can be triaged
  by shape before any text is read; no rule means no deadline
- a static ruled grid background echoing the mark, in place of animated ambient shapes
- clear Course, Year, and Section labels
- user-facing labels such as Student, Instructor, Administrator, Group Leader, Owner, Assignment,
  and Submission

## Getting Started

Install dependencies:

```powershell
npm install
```

Create a local environment file with Supabase client values:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_or_publishable_key
```

Optional for local demo buttons outside development mode:

```env
VITE_SHOW_DEMO_CREDENTIALS=true
```

Run the development server:

```powershell
npm run dev
```

Build production output:

```powershell
npm run build
```

Preview the production build:

```powershell
npm run preview
```

## Verification Commands

Run these before every formal readiness rehearsal or push:

```powershell
npm run lint
npx vitest run
npx tsc --noEmit
npm run build
graphify update .
```

Additional checks used during readiness testing:

- Browser smoke (omp browser relay driving Chrome) across Student, Instructor, and Admin demo accounts.
- Supabase failed request check must be `0`.
- Browser console error check must be `0`.
- Course Workspace realtime smoke.
- Project Workspace realtime smoke.
- Production PWA artifact check for `manifest.webmanifest` and `sw.js` (service worker is registered client-side via `useRegisterSW` from `virtual:pwa-register/react`, so no standalone `registerSW.js` is emitted).

## Deployment

The app is a static SPA plus a Supabase backend, so any static host works. Two
things must be true on every host, or the app breaks in ways that are easy to
miss because they don't fail locally:

1. **Deep links must fall back to `index.html`.** React Router owns every path;
   the server must not 404 on `/dashboard`. The service worker's
   `navigateFallback` hides a missing rule once installed, so the bug only shows
   up for first-time visitors — test in a fresh private window.
2. **`sw.js` must not be cached.** A stale service worker is sticky: the browser
   keeps reusing the old one and users stop receiving updates entirely, no
   matter how many times you redeploy.

### Vercel

`vercel.json` (repo root) covers both, plus long-lived caching for the
fingerprinted files in `assets/`. Vercel resolves the filesystem before
rewrites, so the catch-all rewrite never shadows a real asset. Set
`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_VAPID_PUBLIC_KEY` in
the project's environment settings. Leave `VITE_SHOW_DEMO_CREDENTIALS` unset so
the demo autofill buttons stay hidden in production.

### Hostinger / cPanel (FTP)

`public/.htaccess` is the Apache equivalent, and Vite copies it into `dist/` on
every build. Deploy by uploading the **contents** of `dist/` into
`public_html/` — `.htaccess` has to land beside `index.html`, not one level
above it. Many FTP clients hide dotfiles by default, so confirm it actually
transferred.

Because there is no build step on the server, the environment variables above
are baked into the bundle at build time — rebuild locally after changing any of
them, then re-upload. Enable Hostinger's free SSL before testing: service
workers only run over HTTPS, so on plain HTTP the PWA silently degrades to an
ordinary website with no install prompt and no offline support. Once SSL is on,
uncomment the HTTPS redirect block at the bottom of `.htaccess`.

## Useful Documentation

- `SPEC.md`: what the product must do, module map, scope boundaries, and product invariants.
- `DESIGN.md`: the visual contract in [google-labs-code/design.md](https://github.com/google-labs-code/design.md) format — machine-readable tokens in front matter, rationale in prose.
- `.omp/AGENTS.md`: how to work in this repo — conventions, tooling, verification expectations.
- `docs/context/CONTEXT.md`: domain glossary.
- `docs/testing/data-gathering-readiness-checklist.md`: acceptance checklist and role scripts.
- `docs/open-source-product-references.md`: legal concept references for ClassroomIO and Plane.

## Repository Notes

- Supabase migrations live in `supabase/migrations/`.
- Browser data access uses `@supabase/supabase-js`; do not add direct Postgres clients to React/Vite code.
- GitHub Actions CI is currently disabled because the GitHub account has an external billing/account lock. Local gates are the active CI substitute.
