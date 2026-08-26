# DevSched Design System

Target design specification for the running Vite app. Supersedes the v3 "CampusKit" (BISU institutional) system.

Captured surfaces: `/auth`, student routes, native course/project workspaces, instructor dashboard tabs, admin dashboard tabs, admin oversight tabs, and a 390px mobile viewport.

This file is the **contract**: tokens, class strings, prop signatures, states, and short normative statements. Every "why" — specificity traps, failure modes, history — lives in [DESIGN-RATIONALE.md](DESIGN-RATIONALE.md).

> **Migration status**: the foundation (tokens, typography, base components, app shell/navigation, PWA hardening) is rebuilt. The entire frontend was subsequently rebuilt a second time from Tailwind CSS v4 + react-aria-components + a vendored Untitled UI component library onto **plain Bootstrap 5** — hand-built wrapper components on Bootstrap CSS classes and Sass variable overrides, no `react-bootstrap`. Individual route sections below are being rewritten screen-by-screen as each one migrates onto the new base primitives; a route not yet migrated still automatically inherits the new colors/type/radius via shared CSS custom properties, but its layout/component structure reflects its most recent rebuild pass. Rationale: [DESIGN-RATIONALE.md#migration-status](DESIGN-RATIONALE.md#migration-status).

## Index

| Concern | Anchor |
| --- | --- |
| Which thesis module a surface belongs to | [#thesis-module-map](#thesis-module-map) |
| Academic wording, banned DB labels, priority copy | [#terminology](#terminology) |
| Any token value in either theme — colour, type scale, tracking, radius, shadow, easing, font stacks | [#token-index](#token-index) |
| Which library provides what | [#component-sourcing](#component-sourcing) |
| Dark-mode mechanism | [#dark-mode](#dark-mode) |
| Font loading, weight discipline, sub-`small` sizes | [#typography](#typography) |
| Shell regions, dimensions, class strings | [#layout](#layout) |
| Elevation contract (`.card-surface`), focus rings, role accents | [#elevation](#elevation) |
| Hairline / border rules | [#borders](#borders) |
| Concentric radius rule | [#radius-usage](#radius-usage) |
| Component contracts | [#card](#card) · [#button](#button) · [#input](#input) · [#textarea](#textarea) · [#select](#select) · [#checkbox](#checkbox) · [#toggle](#toggle) · [#pill](#pill) · [#modal](#modal) · [#table](#table) · [#pagination](#pagination) · [#profilepicturefield](#profilepicturefield) |
| State coverage per component (rest/hover/focus/disabled/loading/invalid/empty) | [#component-states](#component-states) |
| Focus ring colour + measured WCAG contrast | [#focus-ring](#focus-ring) |
| Error boundaries, offline degradation | [#error--offline-states](#error--offline-states) |
| Empty-state, stat-card, and copy patterns | [#patterns](#patterns) |
| Navbar, sidebar, offcanvas, bottom nav, profile menu | [#navigation](#navigation) |
| Role-scoped nav sections | [#role-specific-nav](#role-specific-nav) |
| Motion, easing, reduced-motion | [#motion--ambient-background](#motion--ambient-background) |
| PWA, offline, service worker | [#pwa--offline-support](#pwa--offline-support) |
| Web Push | [#push-notifications](#push-notifications) |
| Per-route specifications | [#route-designs](#route-designs) |
| Instructor tabs | [#instructor-frontends](#instructor-frontends) |
| Admin tabs | [#admin-frontends](#admin-frontends) |
| Mobile behaviour (390px) | [#responsive-behavior](#responsive-behavior) |
| Deep links | [#deep-links-observed](#deep-links-observed) |
| Why any of this is the way it is | [DESIGN-RATIONALE.md](DESIGN-RATIONALE.md) |

## Token Index

Every design token, resolved. `--*` custom properties come from **`src/index.scss`**; `$*` Sass variables come from **`src/styles/_bootstrap-overrides.scss`**. `=` means the value is identical in both themes.

Bootstrap-generated classes (`.bg-primary`, `.text-danger`, `.rounded-3`, `.shadow`) compile from the `$*` Sass variables and therefore carry the same value in both themes; only the `--color-*` custom properties are re-declared under `[data-bs-theme="dark"]`. Where a class and a token share a row they share a role, not necessarily a runtime value.

| Token | Light | Dark | Bootstrap class (if any) | Use |
| --- | --- | --- | --- | --- |
| `--color-canvas` | `#f7f7f5` | `#151313` | `.bg-body` (`$body-bg` / `$body-bg-dark` hold the same pair) | Page background |
| `--color-surface` | `#ffffff` | `#221f1a` | — | Cards, modal panel, offcanvas panel |
| `--color-surface-warm` | `#efeee9` | `#2a2724` | — | Tabs, hover fills, muted controls, kanban columns |
| `--color-ink` | `#151313` | `=` | — | Always-dark chrome surface (navbar, sidebar, offcanvas). **Never a text colour** |
| `--color-deep-900` | `#f7f7f5` | `#151313` | — | Scale step (lightest end) |
| `--color-deep-800` | `#ffffff` | `#221f1a` | — | Scale step |
| `--color-deep-700` | `#efeee9` | `#2a2724` | — | Scale step |
| `--color-deep-600` | `#ded9d0` | `#3a352e` | — | Scale step |
| `--color-deep-500` | `#c7c0b3` | `#4d4740` | — | Scrollbar thumb hover |
| `--color-deep-400` | `#766c5f` | `#a89d8c` | — | Muted text, section labels, `Pagination` summary |
| `--color-deep-300` | `#5c554b` | `#cbc2b3` | — | Secondary text, nav links, `Pagination` page label |
| `--color-deep-200` | `#362f28` | `#e5e0d5` | — | Primary body text |
| `--color-deep-100` | `#221f1a` | `#f0ece3` | — | Emphasized body text; dark `.text-bg-light` foreground |
| `--color-deep-50` | `#151313` | `#f7f7f5` | — | Headings, strong labels — the body-text token in both themes |
| `--color-accent` | `#ff5734` | `#ff7a5c` | `.text-primary` / `.bg-primary` / `.btn-primary` (`$primary: #ff5734`) | Primary actions, CTAs, nav highlights |
| `--color-accent-light` | `#ff8f73` | `#ffab94` | — | Soft icon tint, hover |
| `--color-accent-dark` | `#c23417` | `=` | `$link-hover-color` | Readable coral text on light, pressed/active |
| `--color-focus-ring` | `#c23417` | `#ff7a5c` | — | Global `:focus-visible` outline |
| `--color-purple` | `#be94f5` | `#cdb0f8` | `.bg-purple` (app class) | Secondary decorative accent, category colour |
| `--color-purple-dark` | `#7c3fd9` | `#9b6ef0` | `.text-purple` (app class — resolves to `--color-purple` in dark) | Purple text on light surfaces |
| `--color-gold` | `#fccc42` | `#fdd873` | `.bg-gold` (app class) | Tertiary accent, instructor identity, highlights, callouts |
| `--color-gold-dark` | `#8a6608` | `#a3790a` | `.text-gold` (app class — resolves to `--color-gold` in dark) | Gold text on light surfaces |
| `--color-rose` | `#e5484d` | `#ff8992` | `.text-danger` / `.bg-danger` (`$danger: #e5484d`) | Errors, critical alerts, destructive actions, failed/withdrawn |
| `--color-rose-dark` | `#c22a3e` | `#ff8992` | — | Error text on light surfaces |
| `--color-amber` | `#e8920a` | `#ffc94d` | `.text-warning` / `.bg-warning` (`$warning: #e8920a`) | Warnings, deadline approaching |
| `--color-amber-dark` | `#96590a` | `#ffc94d` | — | Warning/deadline text on light surfaces |
| `--color-emerald` | `#1f9d55` | `#5ee08a` | `.text-success` / `.bg-success` (`$success: #1f9d55`) | Success, pass, enrollment confirmed, published/live |
| `--color-emerald-dark` | `#15803d` | `#5ee08a` | — | Success text on light surfaces |
| `--color-cyan` | `#3b7cf6` | `#8fb4ff` | `.text-info` / `.bg-info` (`$info: #3b7cf6`) | Announcements, updates, informational links |
| `--color-border-cream` | `#e9e4da` | `#332f28` | `.border` (`$border-color: #e9e4da`, `$border-color-dark: #2a2724`) | Default hairline: card edges, table row dividers, nested surfaces |
| `--color-border-warm` | `#d8cfbd` | `#443e35` | — | Stronger edge: emphasis panels, kanban columns, `Card`/`Modal` border |
| `--font-display` | `"Kodchasan", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif` | `=` | — | Auth headlines, page titles, editorial emphasis — bold weight |
| `--font-body` | identical stack to `--font-display` | `=` | `$font-family-sans-serif`, `$headings-font-family` | Shell, tables, forms, cards — regular/medium weight |
| `--font-mono` | `"Source Code Pro", ui-monospace, "JetBrains Mono", Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace` | `=` | `.font-monospace` (`$font-family-monospace`) | Course codes, IDs, demo credentials, technical values |
| `--text-2xs` | `0.6875rem` (11px) | `=` | — | Dense table meta, timestamps, column headers |
| `--text-xs` | `0.75rem` (12px) | `=` | — | Secondary labels, hints, card sub-labels |
| `--text-sm` | `0.8125rem` (13px) | `=` | `.small` (matches `$small-font-size`) | Smallest body-adjacent size |
| `--tracking-display` | `-0.02em` | `=` | — | Large display text |
| `--tracking-label` | `0.06em` | `=` | — | Uppercase micro-labels, table column headers |
| `$h1-font-size` | `1.75rem` (28px) | `=` | `h1` | Page titles |
| `$h2-font-size` | `1.375rem` (22px) | `=` | `h2` | Section titles |
| `$h3-font-size` | `1.125rem` (18px) | `=` | `h3` | Card/panel titles |
| `$h4-font-size` | `1rem` (16px) | `=` | `h4` | Sub-headings |
| `$h5-font-size` | `0.9375rem` (15px) | `=` | `h5` | Sub-headings |
| `$h6-font-size` | `0.875rem` (14px) | `=` | `h6` | Smallest heading tier |
| `$headings-font-weight` | `600` | `=` | — | Every heading tier |
| `$headings-line-height` | `1.25` | `=` | — | Headings — tight, so a heading reads as one block |
| `$line-height-base` | `1.55` | `=` | — | Body copy |
| `$small-font-size` | `0.8125rem` (13px) | `=` | `.small` | One deliberate step below body |
| `$body-color` | `#362f28` (`deep-200`) | `#cbc2b3` (`deep-300`, via `$body-color-dark`) | `.text-body` | Default text colour |
| `$link-color` | `#ff5734` (`$primary`) | `=` | `a` | Link text |
| `$link-hover-color` | `#c23417` | `=` | `a:hover` | Link hover |
| `$border-radius-sm` | `0.5rem` (8px) | `=` | `.rounded-1` | Inline code, small badges, tags |
| `$border-radius` | `0.75rem` (12px) | `=` | `.rounded-2`, bare `.rounded` | Buttons, inputs, selects, small controls |
| `$border-radius-lg` | `1.25rem` (20px) | `=` | `.rounded-3` | Cards, panels, kanban columns |
| `$border-radius-xl` | `1.75rem` (28px) | `=` | `.rounded-4` | Modals, feature panels, hero cards |
| `$border-radius-xxl` | `1.75rem` (28px) | `=` | `.rounded-5` | Kept equal to `xl` — the app has no 5th tier |
| `$border-radius-pill` | `9999px` | `=` | `.rounded-pill` | Avatars, chips, pills, progress bars, toggles, status badges |
| `$box-shadow-sm` | `0 1px 2px rgba(21, 19, 19, 0.05), 0 1px 3px rgba(21, 19, 19, 0.06)` | `=` | `.shadow-sm` | Lightest contact elevation |
| `$box-shadow` | `0 1px 2px rgba(21, 19, 19, 0.04), 0 3px 6px -1px rgba(21, 19, 19, 0.07), 0 8px 16px -4px rgba(21, 19, 19, 0.05)` | `=` | `.shadow` | Resting card elevation — the `--card-elevation` fallback |
| `$box-shadow-lg` | `0 1px 2px rgba(21, 19, 19, 0.04), 0 6px 12px -2px rgba(21, 19, 19, 0.07), 0 18px 32px -8px rgba(21, 19, 19, 0.08)` | `=` | `.shadow-lg` | Hover-lifted card, modal panel |
| `--edge-highlight` | `inset 0 1px 0 rgba(255, 255, 255, 0.65)` | `inset 0 1px 0 rgba(255, 255, 255, 0.06)` | — | 1px inset top highlight, composed first in `.card-surface` |
| `--card-elevation` | unset — falls back to `--bs-box-shadow` | `=` | — | Swapped to `--bs-box-shadow-lg` by `.card-interactive:hover` |
| `--ease-devsched` | `cubic-bezier(0.2, 0, 0, 1)` | `=` | — | Standard app easing |
| `--ease-spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | `=` | — | Overshoot easing |
| `$enable-negative-margins` | `true` | `=` | `.m-n*` utilities | Negative-margin utilities are generated |

`deep-*` is a light-to-dark scale under post-v2 compat naming: `deep-900` is the lightest (background) end, `deep-50` the darkest (ink) end. Only the steps with a stated Use have an assigned role. Rationale: [DESIGN-RATIONALE.md#token-index](DESIGN-RATIONALE.md#token-index).

## Thesis Module Map

DevSched is defended by **module**, but specified by component and route. This table is the traceability link between the two. Every surface listed is implemented natively in DevSched against its own Supabase schema — there are no external LMS, registrar, or project-management integrations, and none may be introduced.

| Thesis module | Surfaces | Primary artefact | Instructor/admin visibility |
| --- | --- | --- | --- |
| Administrative | `/admin-dashboard` (Institutional Calendar · Class Schedules · Announcements · Course Oversight · Project Oversight · Overview · Users · Audit Log) | Institutional event, announcement, course section, user record | Full — this *is* the oversight surface |
| Personalized Task Management | `/tasks` · `/priority-matrix` · `/progress` · `/calendar` | Task with deadline, priority, status | Instructor sees student workload via `/instructor-students` |
| Collaborative | `/projects` · `/projects/:projectId` · `/courses/:courseId` | Shared board, members, submissions, activity | Instructor sees boards and submissions per course |

**Scope rule.** A feature is in scope when it is native to DevSched and backed by the project's own Supabase tables. Describe features as DevSched modules, never as integrations — "Course posts", not "Google Classroom sync".

## Terminology

User-facing copy uses academic language, never the database shape. Rendered copy is currently clean; this table exists to prevent regression, and applies to visible text, `label`, `placeholder`, `title`, and `aria-label`.

| Never render | Always render |
| --- | --- |
| `manager`, `owner` | **Group Leader** |
| `member_id`, `assigned_to` | **Assigned to** *(person's name)* |
| `created_by` | **Created by** *(person's name)* |
| `section_id`, bare `section` | **Course Section** |
| `class_code` | **Class Code** *(mono, neutral Pill — it is a value to copy, not an action)* |
| `submission_row`, `submission_id` | **Submission** |
| `profile`, `user_id` | **Student** / **Instructor** / **Administrator** |
| `status: todo/doing/done` | **To Do** / **In Progress** / **Completed** |

**Priority language is deterministic.** The Eisenhower matrix classifies on user-supplied inputs only — urgency from the due date, importance from the user-set priority field. Copy must not imply inference: never "suggested", "recommended for you", "smart", or "predicted". This is a thesis requirement, not a style preference.

## Visual Identity

DevSched uses a **Learnify**-inspired interface, adapted from Ronas IT's "Education Website Courses" concept (Dribbble). An off-white canvas, a near-black sidebar, and a coral/purple/yellow brand trio replace the previous maroon-and-gold CampusKit identity; heavily rounded cards, pills, and avatar clusters replace CampusKit's crisp bordered panels.

The signature look is the combination of a warm off-white canvas (`#f7f7f5`), coral (`#ff5734`) as the primary action color, purple (`#be94f5`) and yellow (`#fccc42`) as secondary/tertiary decorative accents, a single rounded geometric sans (Kodchasan) for both display and body copy, and heavily rounded geometry throughout (20–28px card radii, fully pill-shaped chips/avatars/buttons). Rationale: [DESIGN-RATIONALE.md#visual-identity](DESIGN-RATIONALE.md#visual-identity).

### Component sourcing

UI is **hand-built directly on Bootstrap 5 CSS classes** — no prebuilt component library.

| Tier | Source | Scope |
| --- | --- | --- |
| 1 | **Bootstrap 5** (`bootstrap` npm package, `^5.3.8`) | CSS/utility foundation for every surface: `.btn-*`, `.form-control`/`.form-select`/`.form-check`, `.card`, `.badge`, `.table`, `.accordion`, `.offcanvas`, `.navbar`, `.btn-group`/`.btn-check`, grid utilities (`d-flex`, `row`/`col-*`, `g-*`), and the full `rounded-0`–`rounded-5`/`rounded-pill` radius scale |
| 2 | **Hand-coded wrappers** (`src/components/{base,application}`) | `Button`, `Input`/`InputBase`, `Textarea`, `Select`/`SelectItem` (native `<select>`), `Checkbox`, `Toggle`, `Card`, `Pill`, `Avatar`/`AvatarStack`, `ProgressBar`, `Accordion`, `Dropdown`, `Tooltip`, `Table`, `Pagination`, `SegmentedControl`, `Modal` |
| 3 | **Hand-coded, no Bootstrap equivalent** | Academic calendar drag-to-reschedule (`@dnd-kit/core`), kanban board (`ProjectBoard.tsx`/`Tasks.tsx`), priority matrix quadrants, ambient background blobs, and native `<input type="date">`/`<input type="time">` |

- Bootstrap's JS bundle (`bootstrap.bundle.js`, Popper-backed) is **not** used for interactive behavior. Every stateful widget (dropdown, accordion, tooltip, mobile offcanvas) is a small hand-written React component that renders Bootstrap's markup/classes but manages open/expanded state itself. `@popperjs/core` ships as a Bootstrap peer dependency; nothing in this codebase imports it directly.
- Any wrapper, sub-component, or prop that reaches zero call sites is deleted.
- There is no custom date/time picker. The old `InputDate`/`DatePicker`/`Calendar` components were deleted outright — no exceptions: every due-date/event-date field in the app is a plain native date/time input styled with `.form-control`.
- Untitled UI and MUI (Material UI + MUI X) are **fully gone** — no trace in `package.json`, `node_modules`, or any import. `DataGrid` usages were migrated to `@tanstack/react-table`'s headless row model driving the hand-built `Table` wrapper.
- Bootstrap's Sass variables (`$primary`, `$danger`, `$info`, `$success`, `$warning`, `$border-radius-*`, `$body-bg`, `$border-color`, fonts, …) are overridden in `src/styles/_bootstrap-overrides.scss`, imported **before** `bootstrap/scss/bootstrap` in `src/index.scss`, so every Bootstrap-generated class already carries the brand palette.
- Purple and gold have no slot in Bootstrap's 8 default theme colors and get hand-written utility classes (`.text-gold`/`.bg-gold`/`.text-purple`/`.bg-purple`) in `src/index.scss`.

Rationale: [DESIGN-RATIONALE.md#component-sourcing](DESIGN-RATIONALE.md#component-sourcing).

### Dark mode

Dark mode is driven by Bootstrap's own `data-bs-theme="dark"` attribute on `<html>` — **not** a `.dark` class — set/removed by `src/pages/Preferences.tsx` via `document.documentElement.setAttribute('data-bs-theme', …)`. `[data-bs-theme="dark"]` custom-property overrides in `src/index.scss` layer on top of Bootstrap's own dark-mode variable swap. The navbar/sidebar/offcanvas chrome stays dark in both modes.

## Typography

Values: [#token-index](#token-index).

- Kodchasan is self-hosted via `@fontsource/kodchasan` (weights 400/500/600/700 imported in `src/main.tsx`), never the Google Fonts CDN. Workbox precaches the woff2 files alongside the app shell.
- `$font-family-sans-serif` and `$font-family-monospace` are set in `src/styles/_bootstrap-overrides.scss`, so `$headings-font-family` and every element inheriting the body font already render in Kodchasan without per-component overrides.
- Use at most two weights per screen (regular + semibold); Kodchasan bold for display text.
- Display and body are the same face, differentiated by weight, not family.
- Sub-`small` sizes are tokens, not magic numbers: Bootstrap ships no micro-size utility, so use `--text-2xs`/`--text-xs`/`--text-sm` inline rather than inventing a rem value per component.
- Section labels are uppercase + `--tracking-label`.

Rationale: [DESIGN-RATIONALE.md#typography](DESIGN-RATIONALE.md#typography).

## Layout

| Region | Dimensions / Style |
| --- | --- |
| Top navbar (all breakpoints) | `<nav className="navbar navbar-dark bg-dark fixed-top px-3">`, fixed `height: 56px`, `z-index: 1040`, invariant dark chrome in both themes; mobile hamburger (`d-md-none`) + logo/wordmark on the left, notification bell + profile avatar/dropdown on the right — spans the full viewport width above both the sidebar and the content, and is the **only** place the bell and profile menu render (no duplicate mobile-only instances) |
| Desktop sidebar | `<aside aria-label="Primary navigation" className="d-none d-md-flex flex-column bg-dark overflow-y-auto flex-shrink-0 p-2" style={{ width: 240 }}>` — a **fixed 240px width, always showing icon + label together**. There is no collapsed/expanded state and no hover-to-expand animation |
| Mobile offcanvas panel | `.offcanvas.offcanvas-start`, `280px` wide, `bg-dark text-white`, rendered/removed by a manual `sidebarOpen` React boolean (not Bootstrap's own JS offcanvas plugin) alongside a hand-rendered `.offcanvas-backdrop`; opened by the navbar hamburger or `BottomNav`'s "More" button, closed by backdrop click, its own close button, Escape, or automatically on route change |
| Bottom nav (mobile only) | `<nav className="d-md-none fixed-bottom d-flex bg-body border-top px-1 pt-1">`, `z-index: 1040`, 4 primary role-scoped destinations (icon+label+badge) plus a "More" button opening the same offcanvas panel — no dedicated notifications tab |
| Per-page header | `<header className="border-bottom bg-body px-3 px-md-4 py-3">` inside the main content column — renders the current route's title/subtitle at **every** breakpoint (not mobile-only); it never duplicates the bell/avatar, which live solely in the top navbar |
| Main content | `<main className="flex-grow-1 px-3 px-md-4 py-4" style={{ paddingBottom: '5rem' }}>`, vertical scroll inside a flex column that fills the space below the fixed 56px navbar (`marginTop: 56` on the row wrapper); bottom padding clears the fixed mobile bottom nav |
| Footer | `<footer className="mt-5 border rounded-3 bg-body-tertiary px-3 py-3">`, centered thesis/campus line |

```text
┌──────────────────────────────────────────────────────────────────┐
│ Top navbar: logo · · · · · · · · · · · · · · · · bell + avatar    │
├────────┬────────────────────────────────────────────────────────┤
│sidebar │ Page header (title/subtitle)                             │
│240px,  │ Route content: cards, boards, tables                     │
│always  │                                                          │
│expanded│                                                          │
└────────┴────────────────────────────────────────────────────────┘
```

On mobile the sidebar is replaced by the offcanvas overlay, the page header stays, content is single-column, and the bottom nav (4 + More) pins to the viewport bottom. Rationale: [DESIGN-RATIONALE.md#layout](DESIGN-RATIONALE.md#layout).

## Foundations

### Elevation

Elevation is a **surface** property, applied by one class rather than composed at each call site. Components set no shadow inline at all; they wear `.card-surface`.

```scss
.card-surface { box-shadow: var(--edge-highlight), var(--card-elevation, var(--bs-box-shadow)); }
@media (hover: hover) and (pointer: fine) {
  .card-interactive:hover { --card-elevation: var(--bs-box-shadow-lg); }
}
```

| Rule | Value |
| --- | --- |
| Every elevation composes | `--edge-highlight` + one warm-tinted 2–3 layer drop shadow from the `$box-shadow-*` scale |
| Shadow tint | `rgba(21, 19, 19, …)` — the app's ink — never pure black |
| Active/selected nav links | Solid `bg-primary` (coral) fill with white text, Bootstrap's native `.nav-link.active` idiom — **not** a left-border accent bar or a soft-tint "bookmark" edge tab |
| Role-accent chrome | `ROLE_ACCENT` (`src/components/navConfig.ts`): student → `bg-primary`/`text-primary`; instructor → `bg-warning`/`text-warning`; admin → `bg-success`/`text-success`. Instructor-identity chrome elsewhere (page icons, `Pill`s, stat cards) uses `.text-gold`/`.bg-gold` directly |
| Focus rings | Global `:focus-visible { outline: 2px solid var(--color-focus-ring); outline-offset: 2px; }` plus Bootstrap's own `.form-control:focus` / `.btn:focus-visible` |

Rationale: [DESIGN-RATIONALE.md#elevation](DESIGN-RATIONALE.md#elevation).

### Borders

Borders are hairlines, and they must remain **visible in both themes** — a border token that blends into its surface is a bug, not a subtle style. On light surfaces borders step **darker** than the surface; on dark surfaces they must step **lighter**. Default hairline is `--color-border-cream`, stronger edge is `--color-border-warm` ([#token-index](#token-index)). Rationale: [DESIGN-RATIONALE.md#borders](DESIGN-RATIONALE.md#borders).

### Radius usage

Scale and utility classes: [#token-index](#token-index).

- Radii are consumed via Bootstrap's generated `.rounded-0`–`.rounded-5`/`.rounded-pill` classes. **Never mix tiers.**
- **Concentricity.** A nested element must always use a *smaller* radius than its parent, never equal or larger: `.rounded-3` cards hold `.rounded-2` controls, which hold `.rounded-1` chips. `.rounded-pill` is the one exception — scale-free, correct at any nesting depth.
- Same component role → same tier, on every portal.
- `.rounded-pill` is used far more liberally than the old CampusKit scale; err toward more rounded.

Rationale: [DESIGN-RATIONALE.md#radius-usage](DESIGN-RATIONALE.md#radius-usage).

## Shared Components

Every section below uses the same schema, in this order: **Import**, **Emits**, props table, **States**, **A11y**, **Never**. Props tables list each component's own props; the inherited native-element attributes are named on the **Import** line.

### Card

**Import** `@/components/base/card/card` — extends `ComponentPropsWithRef<"div">`
**Emits** `.card-surface .rounded-3 .border` · `.p-4` unless `noPadding` · `.card-interactive` when `interactive` · `.cursor-pointer` when `interactive` **and** `onClick`

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `variant` | `"default" \| "coral" \| "purple" \| "gold"` | `"default"` | Inline `backgroundColor`/`borderColor` only. `default` → `var(--color-surface)` / `var(--color-border-warm)`; `coral` → `rgba(255, 87, 52, 0.08)` / `rgba(255, 87, 52, 0.2)`; `purple` → `rgba(190, 148, 245, 0.12)` / `rgba(190, 148, 245, 0.25)`; `gold` → `rgba(252, 204, 66, 0.12)` / `rgba(252, 204, 66, 0.25)` |
| `interactive` | `boolean` | `false` | Hover lift + shadow escalation |
| `noPadding` | `boolean` | `false` | Drops `.p-4` for cards that manage their own internal layout (tables/lists) |

**States** rest · hover (`translateY(-2px)` + `--bs-box-shadow-lg`, gated on `@media (hover: hover) and (pointer: fine)`) · active (`scale(0.99)`, unconditional) · focus-visible (only when keyboard-activatable)
**A11y** `interactive` **and** `onClick` together ⇒ `role="button"`, `tabIndex={0}`, Enter/Space triggers the click; `interactive` alone is hover styling, not a focusable control
**Never** set `boxShadow` or `--card-elevation` inline — either kills the hover lift ([#elevation](#elevation)). Never give a child a radius ≥ the card's ([#radius-usage](#radius-usage)). Rationale: [DESIGN-RATIONALE.md#card](DESIGN-RATIONALE.md#card)

### Button

**Import** `@/components/base/buttons/button` — extends button or anchor HTML attributes, discriminated on `href`
**Emits** `.btn .position-relative .d-inline-flex .align-items-center .justify-content-center` + gap class + colour class + size class · `.p-0` when `noTextPadding` · `.px-2` when icon-only

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `color` | `ButtonColor` | `"primary"` | `primary`→`btn-primary` · `secondary`→`btn-outline-secondary` · `tertiary`/`ghost`→`btn-link text-decoration-none text-body-secondary` (aliases of each other) · `link-color`→`btn-link p-0 align-baseline` · `link-gray`→`btn-link p-0 align-baseline text-body-secondary` · `primary-destructive`→`btn-danger` · `secondary-destructive`→`btn-outline-danger` · `tertiary-destructive`→`btn-link text-decoration-none text-danger` · `link-destructive`→`btn-link p-0 align-baseline text-danger` |
| `size` | `"xs" \| "sm" \| "md" \| "lg" \| "xl"` | `"sm"` | `xs`/`sm`→`btn-sm` · `md`→ no size class · `lg`/`xl`→`btn-lg`. Icon/text gap `gap-1` (xs/sm) or `gap-2` |
| `href` | `string` | — | Present ⇒ react-router `Link` for internal paths, plain `<a>` for `http(s)://`, `//`, `mailto:`, `tel:`. Absent ⇒ native `<button type="button">` |
| `isDisabled` | `boolean` | `false` | On a button: `disabled`. With `href`: `<span role="link" aria-disabled="true">` carrying `.disabled` |
| `isLoading` | `boolean` | `false` | Adds `.spinner-border.spinner-border-sm`, sets `aria-busy`, `pointerEvents: none`, disables the control |
| `showTextWhileLoading` | `boolean` | `false` | Keeps the label visible while loading; otherwise label and icons go `.invisible` and the spinner centres |
| `iconLeading` / `iconTrailing` | `FC<{ className?: string }> \| ReactNode` | — | Component form receives `aria-hidden="true"` + `.flex-shrink-0` |
| `noTextPadding` | `boolean` | `false` | Drops the label's `.px-1`; forced `true` for `link-color`/`link-gray`/`link-destructive` |

**States** rest · hover · focus-visible · active (`scale(0.97)` via the global `.btn:active:not(:disabled):not(.disabled)` rule) · disabled · loading
**A11y** icon-only buttons require an explicit `aria-label`; the spinner is `role="status" aria-hidden="true"` with `aria-busy` on the control
**Never** wrap in `<a>` or `<Link>` — pass `href`, which renders the router `Link` itself. Rationale: [DESIGN-RATIONALE.md#button](DESIGN-RATIONALE.md#button)

### Input

**Import** `@/components/base/input/input` (`Input`, `InputBase`) — extends `InputHTMLAttributes<HTMLInputElement>` minus `size`/`className`, including `ref`
**Emits** `Input`: `.d-flex.flex-column.gap-1.w-100` wrapper → `Label` (`.form-label.d-flex.align-items-center.gap-1.mb-1`) → `InputBase` → `HintText` (`.form-text`, or `.invalid-feedback.d-block` when invalid). `InputBase`: `.position-relative.d-flex.align-items-center` wrapper → `.form-control` · `.form-control-sm` when `size="sm"` · `.is-invalid` when `isInvalid` · `.ps-5` when `icon`

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `size` | `"sm" \| "md"` | `"md"` | `sm` adds `.form-control-sm` and sizes the leading icon 16px (else 18px) |
| `label` | `string` | — | `Input` only; renders `Label`, wired by generated id |
| `hint` | `ReactNode` | — | `Input` only; renders `HintText` below the field |
| `isInvalid` | `boolean` | `false` | Adds `.is-invalid`, sets `aria-invalid`, tints the label, shows a trailing `AlertCircle` (16px, `text-danger`) |
| `isRequired` | `boolean` | `false` | Sets `required` and renders a coral `*` in the label |
| `icon` | `FC<{ className?, size?, style? }>` | — | Rendered absolutely inside the field at `left: 12`, `pointer-events: none`, `text-body-secondary` |
| `className` / `inputClassName` | `string` | — | Wrapper vs. field. `InputBase` instead takes `className` (field) + `wrapperClassName` |

**States** rest · focus (Bootstrap `.form-control:focus` + global `:focus-visible`) · invalid · disabled
**A11y** `label` is wired via a `useId`-generated `htmlFor`; `hint` gets id `{fieldId}-hint` and is appended to `aria-describedby`; `isInvalid` sets `aria-invalid`
**Never** build a bespoke date/time picker — every date/time field is a native `<input type="date">`/`<input type="time">` on `.form-control`. No `border-accent`/`ring-accent` classes exist: radius, border, and focus ring all come from Bootstrap's own `.form-control` rules

### Textarea

**Import** `@/components/base/textarea/textarea` (`Textarea`, `TextareaBase`) — extends `TextareaHTMLAttributes<HTMLTextAreaElement>` minus `className`, including `ref`
**Emits** `Textarea`: `.d-flex.flex-column.gap-1.w-100` wrapper → `Label` → `TextareaBase` → `HintText`. `TextareaBase`: `.form-control` on a `<textarea>` · `.is-invalid` when `isInvalid`

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `label` | `string` | — | `Textarea` only |
| `hint` | `ReactNode` | — | `Textarea` only |
| `isInvalid` | `boolean` | `false` | Adds `.is-invalid`, sets `aria-invalid`, tints the label |
| `isRequired` | `boolean` | `false` | Sets `required` and renders a coral `*` |
| `rows` | `number` | `4` (in `TextareaBase`) | Passed straight to the element |
| `className` / `textareaClassName` | `string` | — | Wrapper vs. field |

**States** rest · focus · invalid · disabled
**A11y** identical wiring to [#input](#input): generated id, `{fieldId}-hint` appended to `aria-describedby`, `aria-invalid` on the field
**Never** hand-roll the label/hint wiring — pass `label`/`hint` so ids and `aria-describedby` stay generated

### Select

**Import** `@/components/base/select/select` (`Select`, `SelectItem`) — extends `SelectHTMLAttributes<HTMLSelectElement>` minus `size`/`className`, including `ref`
**Emits** `.d-flex.flex-column.gap-1.w-100` wrapper → `Label` → native `<select class="form-select">` · `.form-select-sm` when `size="sm"` · `.is-invalid` when `isInvalid` → `HintText`. `SelectItem` renders a plain `<option>`

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `size` | `"sm" \| "md"` | `"md"` | `sm` adds `.form-select-sm` |
| `label` | `string` | — | Wired by generated id |
| `hint` | `ReactNode` | — | Rendered below the control |
| `isInvalid` | `boolean` | `false` | Adds `.is-invalid`, sets `aria-invalid` |
| `isRequired` | `boolean` | `false` | Sets `required` and renders a coral `*` |
| `children` | `ReactNode` | — | Required. `SelectItem` or plain `<option>` |
| `SelectItem.id` | `string` | — | Becomes the `<option value>` |
| `SelectItem.label` | `ReactNode` | — | Becomes the `<option>` content |
| `SelectItem.icon` / `.supportingText` | `unknown` | — | Accepted for prior-API compatibility and **silently ignored** — not renderable inside a native `<option>` |

**States** rest · focus · invalid · disabled
**A11y** generated `htmlFor`/`id` pair, `{fieldId}-hint` appended to `aria-describedby`, `aria-invalid` when invalid
**Never** add a custom listbox, popover, or keyboard-nav layer — this is a native `<select>`. Rationale: [DESIGN-RATIONALE.md#select](DESIGN-RATIONALE.md#select)

### Checkbox

**Import** `@/components/base/checkbox/checkbox` (`Checkbox`, `CheckboxBase`) — extends `InputHTMLAttributes<HTMLInputElement>` minus `size`/`type`, including `ref`
**Emits** `.form-check.d-flex.align-items-start.gap-2` → `.form-check-input.mt-1.flex-shrink-0` (+ `.form-check-input-lg` and an inline `1.25rem` square when `size="md"`) → `<label>` holding `.form-check-label` and `.form-text`

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `size` | `"sm" \| "md"` | `"sm"` | `md` adds `.form-check-input-lg`, a `1.25rem` square, and `.fs-6` on the label |
| `label` | `ReactNode` | — | Rendered inside the wired `<label>` |
| `hint` | `ReactNode` | — | `.form-text` under the label; its click is stopped from toggling the box |
| `CheckboxBase` | `{ size?, className?, checked?, disabled? }` | `size: "sm"` | Bare, unlabeled square for decorative/preview contexts: `readOnly`, `tabIndex={-1}`, `aria-hidden="true"` |

**States** rest · checked · focus-visible · disabled
**A11y** `label`/`hint` are wired to a `useId`-generated field id; `CheckboxBase` is explicitly removed from the a11y tree and the tab order
**Never** add a `RadioButton` wrapper — mutually-exclusive choices use `SegmentedControl` (which renders `.btn-check` radios) or a native `<select>`

### Toggle

**Import** `@/components/base/toggle/toggle` (`Toggle`, `ToggleBase`) — extends `InputHTMLAttributes<HTMLInputElement>` minus `size`/`type`
**Emits** `.form-check.form-switch.d-flex.align-items-start.gap-2` → `.form-check-input` with `role="switch"` (inline `3rem × 1.5rem` when `size="md"`) → `<label>` holding `.form-check-label.fw-medium` and `.form-text`

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `size` | `"sm" \| "md"` | `"sm"` | `md` sizes the track to `3rem × 1.5rem` |
| `label` | `string` | — | Rendered inside the wired `<label>` |
| `hint` | `ReactNode` | — | `.form-text` under the label |
| `ToggleBase` | `{ size?, className?, checked?, disabled? }` | `size: "sm"` | Bare track+thumb for decorative/preview contexts: `readOnly`, `tabIndex={-1}`, `aria-hidden="true"` |

**States** rest · on · focus-visible · disabled
**A11y** `role="switch"` on the input; `label`/`hint` wired to a generated field id; `ToggleBase` is removed from the a11y tree and the tab order
**Never** use Bootstrap's own JS — on/off state is plain React (`checked`/`onChange`). Rationale: [DESIGN-RATIONALE.md#checkbox-and-toggle](DESIGN-RATIONALE.md#checkbox-and-toggle)

### Pill

**Import** `@/components/base/badges/pill` — extends `ComponentPropsWithRef<"span">` minus `color`
**Emits** `.badge .rounded-pill .d-inline-flex .align-items-center .fw-semibold .text-nowrap` + size padding + colour class · `.text-uppercase` when `uppercase`

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `color` | `"neutral" \| "coral" \| "purple" \| "gold" \| "success" \| "warning" \| "error" \| "info"` | `"neutral"` | `neutral`→`text-bg-light` · `coral`→`text-bg-primary` · `purple`→`bg-purple text-dark` · `gold`→`bg-gold text-dark` · `success`→`text-bg-success` · `warning`→`text-bg-warning` · `error`→`text-bg-danger` · `info`→`text-bg-info`. Status chips follow: Enrolled (`success`), Pending (`warning`), Dropped (`error`), Waitlisted (`info`) |
| `size` | `"sm" \| "md"` | `"md"` | `sm`→`gap-1 px-2 py-1` · `md`→`gap-2 px-3 py-1`. Both stay on `.badge`'s `.75em` font-size |
| `uppercase` | `boolean` | `false` | Uppercase, letter-spaced status label vs. normal-case category/name chip |
| `dot` | `boolean` | `false` | Pill body becomes `text-bg-light`; a `0.375rem` solid `rounded-circle` dot carries the colour (`bg-secondary`/`bg-primary`/`bg-purple`/`bg-gold`/`bg-success`/`bg-warning`/`bg-danger`/`bg-info`) |
| `onRemove` | `MouseEventHandler<HTMLButtonElement>` | — | Renders a trailing `.btn-close` chip button; `.btn-close-white` on the saturated variants (`coral`/`success`/`error`/`info`) unless `dot` |
| `removeLabel` | `string` | `"Remove"` | `aria-label` and visually-hidden text on the remove button |

**States** static · removable (`onRemove`) · dot
**A11y** the dot is `aria-hidden="true"`; the remove button carries `removeLabel` as both `aria-label` and `.visually-hidden` text
**Never** set an explicit `fs-*` — it overrides the `.badge` baseline and inverts the size scale. Rationale: [DESIGN-RATIONALE.md#pill](DESIGN-RATIONALE.md#pill)

### Modal

**Import** `@/components/base/modal/modal` — own props only
**Emits** backdrop `.modal-anim-backdrop.position-fixed.top-0.start-0.w-100.h-100.d-flex.align-items-center.justify-content-center` (`z-index: 1080`, `rgba(0, 0, 0, 0.6)`, `backdrop-filter: blur(4px)`) → panel `.modal-anim-panel.w-100.rounded-4.border.p-4.shadow-lg` (`var(--color-surface)` on `var(--color-border-warm)`)

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `isOpen` | `boolean` | — | Controls both mount and the entrance/exit animation |
| `onClose` | `() => void` | — | Called by Escape and by a backdrop click that both started and ended on the backdrop |
| `children` | `ReactNode` | — | Callers render their own header (title + close button) and body |
| `maxWidth` | `number` | `420` | Panel max width in px |
| `ariaLabel` | `string` | — | Accessible name when there is no visible heading to point at. Ignored if `ariaLabelledBy` is passed |
| `ariaLabelledBy` | `string` | — | Id of the caller's own header/title element. Takes precedence over `ariaLabel` |

**States** closed (unmounted) · entering (`opacity 0`→`1`, `scale(0.96)`→`scale(1)`, 200ms `cubic-bezier(0.23, 1, 0.32, 1)`, `transform-origin: center` — modals are the one exception to trigger-anchored origin) · open · exiting (stays mounted 200ms after `isOpen` flips false, then unmounts). Reduced-motion-safe via `.modal-anim-backdrop`/`.modal-anim-panel` in `src/index.scss`
**A11y** `role="dialog"`, `aria-modal="true"`, `tabIndex={-1}`, `outline: none`; focus moves into the panel on open and is restored to the previously-focused element on close; Escape closes. There is deliberately no focus trap
**Never** re-implement Escape or backdrop dismissal in a caller, and never render the header inside `Modal` — it owns only the backdrop/panel/dismissal machinery. Rationale: [DESIGN-RATIONALE.md#modal](DESIGN-RATIONALE.md#modal)

### Table

**Import** `@/components/application/table/table` (`Table`, `Table.Header`, `Table.Head`, `Table.Body`, `Table.Row`, `Table.Cell`) — each sub-component forwards its native element's attributes and `ref`
**Emits** `.table-responsive` wrapper → `.table.table-hover.align-middle.mb-0` (+ `.table-sm` when `size="sm"`); `Table.Head` → `<th scope="col" class="text-secondary text-uppercase fw-semibold">` at `--text-2xs` / `--tracking-label`; `Table.Row` → `.table-active` when `isSelected`, `.small` when the table is `size="sm"`

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `size` | `"sm" \| "md"` | `"md"` | On `Table`; shared with rows through context |
| `Table.Head` `label` | `ReactNode` | — | Rendered in place of `children` when present |
| `Table.Row` `isSelected` | `boolean` | `false` | Adds `.table-active` |

**States** rest · row hover (`.table-hover`) · selected row · sorted column (`aria-sort` on the `<th>`) · loading (skeleton bars, `Skeleton.tsx`) · empty (dashed-border panel with calm, specific copy, e.g. "No students found")
**A11y** `scope="col"` on every header; sortable headers render a real `<button>` inside the `<th>` with `aria-sort` on the `<th>` — the element screen readers consult
**Never** define column-header typography in a page — `Table.Head` is the single source of truth, and the global `thead th .btn { font: inherit; text-transform: inherit; letter-spacing: inherit; color: inherit; }` rule makes nested sort buttons inherit it

Sort state is owned by each consuming page (`useState` + `.localeCompare()`/numeric comparators driven by a `Table.Head` sort button), not a shared `SortDescriptor` API. Instructor tables share `SortableHead` (`src/pages/instructor/sortableColumnHeader.tsx`) with the toggle semantics in `src/pages/instructor/sorting.ts`: re-picking a column flips direction, picking a new one starts ascending. Body cells are secondary text on `bg-surface` rows. Rationale: [DESIGN-RATIONALE.md#table](DESIGN-RATIONALE.md#table).

### Pagination

**Import** `@/components/application/pagination/pagination` — own props only
**Emits** `.mt-3.d-flex.align-items-center.justify-content-between.gap-3.border-top.pt-3` → summary `<span>` (`--text-2xs`, `var(--color-deep-400)`) + `<nav class="d-flex align-items-center gap-2" aria-label="Pagination">` holding two `.btn.btn-sm.btn-outline-secondary` `1.75rem` icon buttons (`ChevronLeft`/`ChevronRight`, 14px) around the page label (`--text-2xs`, `var(--color-deep-300)`)

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `page` | `number` | — | Current page, 1-based; clamped into `1…pageCount` for display |
| `pageCount` | `number` | — | Values below 1 are clamped, so the control always reads "Page 1 of 1" |
| `onPageChange` | `(page: number) => void` | — | Receives the requested 1-based page; never called for out-of-range pages |
| `label` | `string` | — | Optional leading summary, e.g. "Showing 1–25 of 60 users" |
| `className` | `string` | — | Appended to the root |

**States** both bounds enabled · first page (Prev `disabled`) · last page (Next `disabled`) · single page (both disabled)
**A11y** semantic `<nav aria-label="Pagination">`; `aria-label="Previous page"`/`"Next page"` on the icon buttons; `aria-current="page"` on the "Page N of M" label; icons `aria-hidden="true"`
**Never** hold paging state inside the component — it is purely presentational; the consuming page's table instance owns `page`

### ProfilePictureField

**Import** `../components/ProfilePictureField` — own props only
**Emits** `.d-flex.align-items-end.gap-3` → `.position-relative` holding an `Avatar` (`size="2xl"`, 4px `--color-surface` ring), a `32px` circular `.position-absolute.bottom-0.end-0` `<button>` on `var(--bs-primary)` with a 3px `--color-surface` ring (`Camera`, 15px), and a `.visually-hidden` `<input type="file">`; a `tertiary` `sm` `Button` (`Trash2`, "Remove") follows only when a picture is set

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `userId` | `string` | — | Owns the storage folder; writes are RLS-scoped to `avatars/<userId>/` |
| `avatarUrl` | `string \| null \| undefined` | — | Committed picture; a local preview outranks it only while an upload is in flight |
| `initials` | `string` | — | Fallback shown when no picture is set |
| `contentClassName` | `string` | — | Applied to the avatar's inner content, and *only* while showing initials, so the role colour never tints a photo |
| `onChange` | `(avatarUrl: string \| null) => void` | — | Fires after a committed upload or removal; `null` means reverted to initials |

**States** no picture (camera reads "Add a profile picture", no Remove) · picture set ("Change profile picture" + Remove) · uploading (both controls disabled, `cursor: wait`, optimistic preview painted) · removing (Remove shows its spinner) · rejected file (toast; avatar unchanged)
**A11y** the camera control is a real `<button>`, not a styled `<label>`, so it is keyboard-focusable and announced as a control; its `aria-label` tracks whether a picture exists; the file input is `.visually-hidden` rather than `display: none`, keeping it reachable by assistive tech; `Camera`/`Trash2` are `aria-hidden`
**Never** render this beside a second copy of the same avatar — the control *is* the avatar; and never point an `<img>` at the provider's CDN, since every avatar is served from the `avatars` bucket (see DESIGN-RATIONALE.md)

## Component States

Normative state coverage. `—` means the state does not apply to that component; **`✗`** means the state is *undefined* and must not be relied on until specified.

| Component | Rest | Hover | `:focus-visible` | Active | Disabled | Loading | Invalid | Empty |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `Button` | ✓ | ✓ | ring | `scale(.97)` | ✓ | **✗** | — | — |
| `Input` / `Textarea` / `Select` | ✓ | — | ring | — | ✓ | — | `.is-invalid` + `aria-invalid` | — |
| `Checkbox` / `Toggle` | ✓ | — | ring | — | ✓ | — | — | — |
| `Card` (`interactive`) | ✓ | lift `-2px` | ring | `scale(.99)` | — | `CardSkeleton` | — | — |
| `Table` | ✓ | row tint | ring | — | — | `Skeleton` rows | — | dashed panel |
| `Modal` | ✓ | — | focus trap | — | — | — | — | — |
| `SegmentedControl` | ✓ | ✓ | ring | ✓ | ✓ | — | — | — |
| `Pagination` | ✓ | ✓ | ring | — | at bounds | — | — | — |
| `Pill` | ✓ | — | ring *(dismissible only)* | — | — | — | — | — |
| `Dropdown` | ✓ | ✓ | ring | ✓ | ✓ | — | — | — |

`Button` has **no loading state**. Submitting forms currently gate on an ad-hoc `disabled={saving}` at each call site, which prevents double-submit but gives no progress feedback. Treat this as a known gap; do not invent a per-page spinner convention.

### Focus ring

One global rule in `src/index.scss` covers every focusable element:

```scss
:focus-visible {
  outline: 2px solid var(--color-focus-ring);
  outline-offset: 2px;
}
```

`outline-offset` is load-bearing. The ring is painted **outside** the border box, so its contrast is judged against the surface *behind* the control, not the control's own fill — which is why a coral `.btn-primary` needs no special case.

`--color-focus-ring` is a dedicated token, not `--color-accent-dark`, because the ring must satisfy **WCAG 2.2 SC 1.4.11 (non-text contrast, ≥3:1)** on every surface it can land on. Measured:

| Surface | Light `#c23417` | Dark `#ff7a5c` |
| --- | --- | --- |
| Canvas | 5.16:1 | 7.22:1 |
| Card | 5.53:1 | 6.40:1 |
| Surface-warm | 4.76:1 | 5.79:1 |

Any change to the ring colour, or to a surface token it lands on, must be re-measured against this table. Rationale: [DESIGN-RATIONALE.md#focus-ring](DESIGN-RATIONALE.md#focus-ring).

## Patterns

| Pattern | Contract |
| --- | --- |
| Empty states | Dashed-border, bordered panels with calm explanatory copy. The dashed style is the app's own `.border-dashed` utility (`src/index.scss`, `border-style: dashed !important`) composed with Bootstrap's `.border`. **Normative:** an empty state names the missing artefact in academic language and exposes **exactly one** primary action — it explains absence *and* offers the next step. An empty state with no action is only correct when the user genuinely cannot act (e.g. a student viewing an instructor-owned roster). Examples: "No tasks due today" → **New Task** · "No submissions yet" → **Open assignment** · "No team members yet" → **Invite** |
| Loading states | `Skeleton` / `ListSkeleton` bars |
| Stat cards | The dashboard-metric `stat-card` pattern — padding, hover lift, large bold number, small muted label — is composed ad hoc from `Card` plus page-local markup. There is no separate named component |

### UX language

Labels describe the academic action, not the database shape.

- Use `Group Leader`, `Instructor`, `Student`, `Assignment`, `Submission`, `Roster`, and `Workspace` in user-facing UI.
- Avoid exposing implementation terms such as `manager`, `member_id`, foreign keys, or raw table names.
- Primary actions state the result: `Publish Post`, `Create Assignment`, `Add Material`, `Submit Assignment`, `Review`, `Invite`, `Open Workspace`.
- Empty and loading states point to the next useful action rather than only reporting absence.

## Navigation

Region dimensions and class strings: [#layout](#layout). All shell chrome lives in `src/components/Layout.tsx` unless noted.

| Region | Contract |
| --- | --- |
| Top navbar | Renders at every breakpoint (not desktop-only): a mobile-only hamburger (`d-md-none`, opens the offcanvas panel) on the far left, the "DevSched" logo + wordmark next to it (navigates home), and on the right a `NotificationsButton` (bell icon + pulsing unread badge) plus `ProfileMenu` (avatar chip + name/role, `d-none d-sm-flex` on the text portion). This is the single, only place either control renders |
| Desktop sidebar | Visible from the `md` breakpoint up. **Fixed width, always expanded** — 240px, icon + label shown together at all times; no collapsed state, no hover-to-expand rail. Composed from `SidebarSection` (an uppercase, letter-spaced group title plus its `SidebarLink` rows) — the direct replacement for the old `RailGroup`/`RailLink` pair. Each `SidebarLink` renders inside `NavLink`, resolving its query-string-aware destination via `resolveNavTo()`/`getCurrentTab()` (`src/components/navConfig.ts`) |
| Sidebar row | `nav-link d-flex align-items-center gap-2 px-3 py-2 rounded-2 mb-1`; when active, `active bg-primary text-white`. Each row shows a leading `lucide-react` icon (`size={18}`), the label (`text-truncate`), and — for the `/tasks` link only — a task-count badge (`badge rounded-pill bg-white bg-opacity-25`) |
| Sidebar exclusions | No logo mark and no Sign Out control inside the sidebar: the logo lives solely in the top navbar, Sign Out solely in the `ProfileMenu` dropdown |
| Mobile offcanvas panel | Rendered conditionally from a plain `sidebarOpen` React boolean — **not** Bootstrap's JS offcanvas plugin — triggered by the navbar hamburger or `BottomNav`'s "More" button. Header: DevSched icon + wordmark, a role badge (`badge bg-white bg-opacity-25`, e.g. "Instructor"), and a close button (`.btn-close.btn-close-white`). Body: the same `SidebarSection`/`SidebarLink` nav rows as the desktop sidebar, rendered via the shared `navSections()` closure, followed by a bottom "profile" button showing the user's avatar-initials circle, display name, role subtitle, and — for students only — their enrolled course/year/section. Focus moves into the panel as soon as it mounts. Closes on backdrop click, its own close button, Escape, or automatically on route change (`queueMicrotask(() => setSidebarOpen(false))` inside a `useEffect` keyed on `location.pathname`/`location.search`) |
| Profile menu | `ProfileMenu` (defined inline in `Layout.tsx`) is an avatar-chip trigger that opens `Dropdown` (`src/components/base/dropdown/dropdown.tsx`), a **hand-built compound component** (`Dropdown.Root`/`.Trigger`/`.Popover`/`.Menu`/`.Item`/`.Separator`/`.DotsButton`) managing its own open state, outside-pointerdown-to-close, and Escape-to-close via plain `useState`/`useEffect`. It is neither React Aria's `MenuTrigger`/`Popover`/`Menu` (fully removed) nor Bootstrap's JS dropdown plugin. The popover shows a header block with the user's name and email, then Profile / Preferences / Help (each with a `lucide-react` icon) via `Dropdown.Item`, a `Dropdown.Separator`, then Sign Out. Rendered exactly once, in the top navbar, for every breakpoint |
| Bottom nav (mobile) | `src/components/BottomNav.tsx`, `d-md-none fixed-bottom`, `z-index: 1040`. 4 primary role-scoped destinations (icon + label + badge where applicable, e.g. task count) chosen as the most-used per role, plus a trailing "More" button that opens the same offcanvas panel as the navbar hamburger. Active-state styling uses the `ROLE_ACCENT` helper's `softBg`/`softFg` classes. Deliberately excludes a notifications tab |

### Role-specific nav

| Role | Sections |
| --- | --- |
| Student | **Main**: Dashboard, My Tasks, Calendar, Projects · **Academic**: My Courses, Progress, Priority Matrix, Resources |
| Instructor | **Instructor**: Dashboard, Courses, My Students, Calendar, Course Schedule |
| Admin | **Admin**: Institutional Calendar, Class Schedules, Announcements, Course Oversight, Project Oversight, Overview, Users, Audit Log |

Rationale: [DESIGN-RATIONALE.md#navigation](DESIGN-RATIONALE.md#navigation).

## Motion & Ambient Background

Interaction states are defined globally, not per component — one rule is felt everywhere and cannot drift.

| Surface | Contract |
| --- | --- |
| Ambient background | `src/components/AmbientBackground.tsx`, `.ambient-bg`/`.ambient-blob*` in `src/index.scss`: three softly blurred gradient blobs (coral / gold / plum), mounted once at the app root (`App.tsx`, outside `<Routes>`) so they persist across navigation. Each blob drifts on its own independent `translate`+`scale` keyframe loop. Fixed, `z-index: -1`, `pointer-events: none`. Pure CSS animation (no framer-motion), frozen under `prefers-reduced-motion: reduce` |
| Route transitions | None. `<Outlet />` renders directly inside `Layout.tsx` with no crossfade or height-tween wrapper; pages swap immediately with no animated resize |
| Tab transitions | `src/components/TabTransition.tsx`: `framer-motion` `AnimatePresence`/`motion.div` crossfade+scale (0.28s, `ease: [0.2, 0, 0, 1]`) for in-page tab/view switches that do not go through the router (query-param tabs on the instructor/admin dashboards). Gated behind `useReducedMotion()` |
| Button press | Global `.btn:active:not(:disabled):not(.disabled) { transform: scale(0.97); }` in `src/index.scss`, applying to every `.btn` in the app. The same `.btn` rule **must** also declare `color`, `background-color`, `border-color`, and `box-shadow` at `0.15s ease-in-out` alongside `transform 120ms ease-out` |
| Card hover lift | `.card-interactive`: `translateY(-2px)` + shadow growth on hover (gated `@media (hover: hover) and (pointer: fine)`), `scale(0.99)` on press (unconditional) |
| Ghost/tertiary hover | `.btn-link:not(.p-0):hover` gets a `--color-surface-warm` fill at `--bs-border-radius`; `.navbar .btn-link` / `.offcanvas .btn-link` instead get an `rgba(255, 255, 255, .12)` wash; `.bg-dark .nav-link:not(.active):hover` gets an `rgba(255, 255, 255, 0.08)` wash with `color: #fff !important` |
| Hover-revealed affordances | `.calendar-add-btn` is `opacity: 0` until its `.calendar-day-cell` is hovered, but unconditionally visible under `@media (hover: none)` and on `:focus-visible` |
| Dropdown / Tooltip popovers | Both animate in/out (opacity + `scale(0.95→1)`/`scale(0.97→1)`, ~125–160ms `cubic-bezier(0.23, 1, 0.32, 1)`) instead of a hard mount/unmount, staying mounted briefly past close. `Dropdown`'s `transform-origin` derives from its `placement` prop; `Tooltip` adds a ~350ms show-delay |
| Reduced motion | Under `prefers-reduced-motion: reduce`, `.badge-pulse`/`.skeleton-pulse`/`.ambient-blob` animations stop and the `.btn`/`.card-interactive`/`.modal-anim-*`/`.dropdown-anim-popover`/`.progress-anim-fill`/`.calendar-add-btn` transitions and transforms are dropped; button colour easing is kept |

Rationale: [DESIGN-RATIONALE.md#motion--ambient-background](DESIGN-RATIONALE.md#motion--ambient-background).

## PWA & Offline Support

DevSched is a true installable PWA (`vite-plugin-pwa`, Workbox `generateSW` strategy).

- **Service worker registration** (`src/components/UpdateToast.tsx`): `registerType: 'prompt'` — the SW never swaps itself in without the user's consent. Registered via `useRegisterSW` from `virtual:pwa-register/react`; this import-based registration means `vite-plugin-pwa` does **not** emit a standalone `dist/registerSW.js` — only `manifest.webmanifest` and `sw.js` are the expected build artifacts. `onRegisteredSW` polls `registration.update()` hourly.
- **Update-available toast** (`UpdateToast.tsx`): sonner toast with a "Reload" action calling `updateServiceWorker(true)`; stays open (`duration: Infinity`) until the user acts or dismisses. A separate one-shot "ready to work offline" success toast fires the first time precaching completes.
- **Install prompt** (`src/components/InstallPrompt.tsx`) and **push opt-in banner** (`src/components/NotificationPermissionPrompt.tsx`): both are plain in-flow `Card`s inside a single shared `.pwa-banner-stack` container (`src/index.scss`, `column-reverse` flex stack so the notification banner always sits above the install banner) rendered by `App.tsx`'s `ChromeOverlays` wrapper — never mounted on `/auth*` or `/offline`. The stack is `fixed`, safe-area-aware, and on mobile (`<768px`) sits above `BottomNav`'s height so it never overlaps the dock. Install intercepts `beforeinstallprompt` on Chrome/Edge/Android and replays it from the in-brand Install button; iOS Safari never fires that event, so a UA sniff shows a static "Tap Share, then Add to Home Screen" instruction instead. Suppressed entirely in standalone/installed mode; dismissal persists via `localStorage['devsched-install-dismissed']` and is also set permanently on `appinstalled`.
- **Offline indicator** (`src/components/OfflineIndicator.tsx`, `src/hooks/useOnlineStatus.ts`): `useSyncExternalStore` hook tracking `navigator.onLine` plus `online`/`offline` window events. Renders a persistent pill (amber, `WifiOff` icon) for the entire duration the browser is offline, plus a one-shot sonner toast on each online↔offline transition. Standalone component (not wired into `Layout.tsx`) so it renders identically across every role shell.
- **Offline fallback route** (`src/pages/Offline.tsx` at `/offline`): rendered outside `Layout`/`ProtectedRoute` — no sidebar, offcanvas panel, or navbar. Workbox `navigateFallback: '/index.html'` with `navigateFallbackDenylist: [/^\/api/]` serves the precached SPA shell for any offline navigation the SW cannot resolve from cache. `CatchAllRedirect` (`src/App.tsx`) routes any unmatched path to `/offline` (instead of `/auth`) whenever `navigator.onLine` is false. Pages already visited stay reachable via runtime-cached routes.
- **Manifest** (`vite.config.ts`): `theme_color: '#ff5734'` (coral), `background_color: '#f7f7f5'` (canvas), `id: '/'`, `categories: ['education', 'productivity']`. Icons include a dedicated 512×512 `maskable` entry alongside the existing `any`-purpose set. `shortcuts` (My Tasks → `/tasks`, Calendar → `/calendar`, Notifications → `/notifications`) and `screenshots` (desktop `1280x800` wide, mobile `390x844` narrow) populate the native install UI.
- **iOS meta tags & splash screens** (`index.html`): `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style: black-translucent`, `apple-mobile-web-app-title`, plus dynamic `theme-color` split by `prefers-color-scheme`. Six `apple-touch-startup-image` links cover the common iPhone SE/standard/Pro/Pro Max and iPad 11"/12.9" portrait dimensions.
- **Precaching** (`vite.config.ts` Workbox `globPatterns`): extended to `woff,woff2` so the self-hosted Kodchasan font files are precached alongside JS/CSS/HTML/images.

Rationale: [DESIGN-RATIONALE.md#pwa--offline-support](DESIGN-RATIONALE.md#pwa--offline-support).

## Error & Offline States

### Error boundaries

`Suspense` catches *loading*. It does not catch *throwing*. Without a boundary a single render-time exception blanks the whole app — materially worse in an installed PWA, where `display: standalone` gives the user no visible reload affordance to recover with.

`RouteErrorBoundary` (`src/components/RouteErrorBoundary.tsx`) is the **single intentional class component** in the codebase. React exposes `getDerivedStateFromError` / `componentDidCatch` only to classes; there is no hook equivalent, so this is not a style violation.

| Aspect | Contract |
| --- | --- |
| Placement | Inside `Layout`, wrapping the route element — the sidebar, top bar and bottom nav all survive so the user can navigate away |
| Composition | Wraps `Suspense`, does not replace it. Loading and throwing are different states |
| Reset | Keyed on `pathname`. Strictly necessary, not cosmetic: sibling routes reuse the same React instance, so `hasError` otherwise survives navigation and the panel stays stuck |
| Copy | `Something went wrong loading {surface}` plus one plain-English line. The raw error and stack are **never** shown to the user |
| Actions | Primary **Try again** (resets state, remounts subtree) · secondary **Back to Dashboard** |
| A11y | `role="alert"` + `aria-live="assertive"` — a silently swapped page is invisible to a screen reader |
| Reporting | `console.error` only. **No** external service, no Supabase write — thesis scope forbids third-party integrations |
| Styling | The dashed-panel convention: `border border-dashed rounded-3 p-4 text-center`, `var(--color-border-warm)` |

Not wrapped, deliberately: the index redirect (renders no UI, has no meaningful surface label) and `/offline` (it is itself the last-resort fallback).

### Offline as a component state

`/offline` is the navigation fallback for a route that was never cached. It is **not** the whole offline story — a surface that is already open when connectivity drops must degrade in place:

| Signal | Contract |
| --- | --- |
| Detection | `navigator.onLine` plus `online`/`offline` window listeners |
| Read surfaces | Keep rendering cached data. Never blank a populated view |
| Mutating controls | Disabled while offline, with the reason stated — not silently failing on submit |
| Recovery | Re-enable on `online` without requiring a manual reload |
| Queued writes | **Out of scope.** DevSched does not implement background sync; do not imply that edits made offline will be sent later |

## Push Notifications

DevSched supports true Web Push (VAPID-based), delivered even when the app/tab is fully closed — not just an in-app inbox. This is a named thesis requirement (Personalized Task Management Module: "receive timely push and email notifications"; Objective 3: "automated notifications"); only the push channel is implemented so far — **email is not yet built** and must not be claimed as complete until a follow-up adds it.

- **Opt-in UX**: a dismissible `Card` banner (`src/components/NotificationPermissionPrompt.tsx`, mirroring `InstallPrompt.tsx`'s structural pattern) prompts once per browser, suppressed once permission is `granted`/`denied`, unsupported, or previously dismissed. A permanent "Push notifications" master toggle plus a per-type preference grid live in `/preferences` (`src/pages/Preferences.tsx`), sourced from `src/lib/notificationTypeMeta.ts`'s `NOTIFICATION_TYPE_META` (shared with `Notifications.tsx`/`RecentAlertsCard.tsx`).
- **Subscribe flow** (`src/hooks/usePushNotifications.ts`): `Notification.requestPermission()` → `registration.pushManager.subscribe()` with the VAPID public key (`VITE_VAPID_PUBLIC_KEY`) → writes the subscription to `push_subscriptions` (RLS: owner-only select/insert/delete) and sets `notification_settings.push_enabled = true`. Gracefully no-ops on unsupported browsers (e.g. iOS Safari outside a home-screen install) instead of throwing.
- **Delivery pipeline**: any `notifications` row insert fires a tracked `pg_net` trigger (`private.notify_push_webhook`) that POSTs to the `send-push` Edge Function with a Vault-stored shared secret header. The function resolves target user(s), gates each on `notification_settings.push_enabled` and the per-type preference, then sends via `npm:web-push`.
- **Service worker** (`public/push-sw.js`): added via Workbox's `workbox.importScripts` (not a strategy switch to `injectManifest`). `push` → `self.registration.showNotification()`; `notificationclick` → focuses an existing tab at the notification's URL or opens a new one.
- **Due-date reminders** (`private.check_due_date_reminders()`): deterministic (time-window, not predictive) — fires `task_due_soon` notifications 24h and 1h before a task's `due_date`, deduped per task+stage. Scheduled via `pg_cron` every 15 minutes.
- **Security**: `notification_settings` is its own owner-only-RLS table, not columns on `profiles`. All secrets live in Supabase Vault, never hardcoded or client-bundled (only the VAPID *public* key ships to the client).

Rationale: [DESIGN-RATIONALE.md#push-notifications](DESIGN-RATIONALE.md#push-notifications).

## Route Designs

Rationale for the scope decisions in this section: [DESIGN-RATIONALE.md#route-designs](DESIGN-RATIONALE.md#route-designs).

### <a id="route-auth"></a>`/auth`

The auth page is a split editorial landing surface on large screens and a centered form on smaller screens, built on the Bootstrap-based base primitives (`Button`, `InputBase`, `Card`, `Pill`, `SegmentedControl`).

- Background: warm coral grid (`.auth-bg`, 3% lines at 48px spacing plus a faint radial glow) layered under the site-wide ambient background
- Desktop hero (`lg:` and up): Kodchasan bold headline "Plan smarter. Deliver on time." over the plain auth-bg canvas — no photograph; the ambient blobs are the sole background motion; hidden below `lg` (`d-none d-lg-flex`)
- Form width: max `400px`, panel radius `rounded-4` (28px, hero-panel tier), `shadow-lg`
- Form entry animation: a plain CSS `@keyframes` fade/translate-up (`.auth-form-card`, 0.4s), defined inline in the page rather than framer-motion
- Mode control: `SegmentedControl` (Bootstrap's `.btn-group`/`.btn-check` radio pattern) two-way Sign In / Register switch, full width; the whole card (including this control) flips as one unit
- 3D flip transition: `framer-motion`'s `AnimatePresence` rotates the card ±90° on `rotateY` (`perspective: 1200`) keyed on `mode`, direction set by which control was pressed (signup → +90°, signin → −90°); falls back to a plain opacity crossfade under `useReducedMotion()`
- Demo cards: `Card` tinted `variant="coral"` (or an inline emerald override for admin, since `Card` has no built-in emerald variant), each `interactive` with a `Pill` role label and a "Click to autofill" hover hint
- Form fields: `InputBase` with a leading `lucide-react` icon; password field keeps a manually positioned show/hide toggle inside the field
- "Forgot password?" and the mode-switch footer links use `Button color="link-color"` (coral text, no chrome)
- Social login: `Button color="secondary"` with the inline multi-color Google mark, under a centered "or continue with" divider
- CTA: full-width `Button color="primary"` (coral) with a trailing arrow icon and a built-in loading spinner
- Post-signup onboarding (Student ID collection step) reuses the same `rounded-4 border shadow-lg` card shell as a non-flipping panel

### <a id="route-forgot-password"></a>`/auth/forgot-password`

Standalone public route (not behind `ProtectedRoute`, `src/pages/ForgotPassword.tsx`) that reuses the `/auth` portal's hero/card shell and owns the full email → `resetPasswordForEmail` → confirmation flow.

- Same split hero / centered-form layout, `auth-bg`, and `.auth-form-card` entry animation as `/auth`
- Static (non-flipping) `rounded-4` panel — no mode switch, just a `Button color="link-color"` "Back to Sign In" link, headline, and a single `InputBase` email field
- Submit: full-width `Button color="primary"` with a mail icon and loading state
- Confirmation state swaps the form for a centered emerald icon badge, "Check your inbox" message with the submitted email echoed back, and a "Back to Sign In" action

### <a id="route-offline"></a>`/offline`

Branded PWA fallback page (`src/pages/Offline.tsx`) rendered outside `Layout`/`ProtectedRoute` — no sidebar, offcanvas panel, or top navbar. Served by Workbox for any navigation the service worker cannot resolve while offline.

- Centered single-column layout on the canvas background: DevSched icon mark, then a `Card` panel
- `Card` contains an amber `WifiOff` icon roundel, "You're offline" heading, and calm copy noting already-visited pages stay available
- Full-width `Button color="primary"` "Try Again" reloads the page

### <a id="route-dashboard"></a>Student `/dashboard`

Dashboard is a dense academic overview.

- Greeting header with date and `New Task` button
- Four stat cards in a responsive grid (2-up mobile, 4-up desktop)
- Middle row: Today's Tasks and compact month calendar
- Bottom row: schedule timeline, real group project progress, recent alerts
- Group Project Progress lists the student's actual project memberships, task completion, and links to the native Project Workspace
- Recent Alerts card surfaces institutional announcements and deadline warnings

### <a id="route-tasks"></a>Student `/tasks`

Tasks is a kanban board for personal, course, and project work assigned to the signed-in user.

- Header row: `Input` search field, a `SegmentedControl` context filter (All + each distinct task context), and a primary `Button` (`Add Task`) opening the composer modal
- Composer modal: `Input` (title), `Textarea` (description), `Select`/`SelectItem` (status, priority), and a native `<input type="date">` (due date)
- Board renders four drag-and-drop columns (To Do/In Progress/Under Review/Completed) as `Card`s; each card shows title, description, a priority `Pill`, relative due date, and a context badge (course/project/personal)
- Cards assigned by an instructor (not owned by the signed-in user) render non-draggable with a "view only" hint
- Empty columns use dashed-border panels with calm copy ("No tasks here")

### <a id="route-calendar"></a>Student `/calendar`

Calendar is the shared `AcademicCalendar` frontend (`src/components/AcademicCalendar.tsx`), rendered standalone (`embedded={false}`) for the student role; the same component powers the Instructor and Admin calendar tabs.

- Header: `SegmentedControl` (Day/Week/Month) view switch plus a primary `Button` (`Add Event`, `Add Class` for instructors) opening the event composer modal
- Month/Week/Day views render date chips per event/task, color-coded by type (class/exam/deadline/thesis/institutional), with drag-to-reschedule for the user's own tasks
- Sidebar `Card` shows an Event Legend (color dot + label per event type)
- Add Event modal: `Input` (title/location), `Textarea` (description), `Select` (event type), native `<input type="date">`/`<input type="time">` fields
- Day cells double as drop targets and quick-add triggers for personal tasks

### <a id="route-projects"></a>Student `/projects`

Projects is the collaborative project catalog — the list view that links into the native Project Workspace.

- Header: role-accent icon roundel + title/subtitle, a `SegmentedControl` (Active/Archived) view switch, and a primary `Button` (`New Project`)
- Project `Card`s show name/description, a status `Pill` (`success`/`warning`/`error` dot for On Track/At Risk/Delayed), type/course/archived `Pill`s (`purple` Individual vs `coral` Group), a `ProgressBar`, task/member stat tiles, an `AvatarStack` of members, next-due-date label, and an `Open Workspace` link to `/projects/:projectId`
- Empty state (per view): dashed-border panel with calm copy ("No active/archived projects")
- New Project modal: `Input` (name), `Select`/`SelectItem` (course section, project type), Cancel (secondary) / Create Project (primary) `Button`s

### <a id="route-project-workspace"></a>`/projects/:projectId`

Project Workspace is the native Monday-inspired collaboration surface.

- Header starts with `Back to projects`, `Native Project Workspace`, title, owner, due date, and status pill
- Stat strip shows progress percentage, task count, and member count
- Main board uses four kanban columns: Backlog, Doing, Review, Done
- Task cards show title, priority pill, description, due date (native `<input type="date">` when editable), assignee, and status select for allowed users
- Instructor/Group Leader actions: `Add Task`, `Invite`, and Group Leader or Member role selection
- Student actions: move assigned/group tasks and `Post Comment`
- Right-side/secondary panels show Project Comments, Team Workload, and Activity Feed
- Empty columns use terse `No cards` copy inside dashed panels

### <a id="route-courses"></a>Student `/courses`

Courses is a simple academic card catalog.

- Summary header: course count, total credits, semester
- Course cards show code, enrolled count, section title, instructor, and `Open Workspace`
- Layout uses repeating bordered panels with compact metadata rows

### <a id="route-course-workspace"></a>`/courses/:courseId`

Course Workspace is the native Classroom-inspired academic workspace, built on the shared base primitives (`Card`, `Pill`, `Button`, `Input`, `Textarea`, `Select`, `Checkbox`, `Avatar`, `ProgressBar`).

- Header `Card` starts with `Back to courses`, a coral `Pill` course code, title, and neutral `Pill`s for year/section/instructor (plus a coral Class Code `Pill`, instructor/admin only), with a compact 3-up assignments/materials/students count strip
- Course Stream `Card` uses bordered post articles with author, timestamp, and an uppercase type `Pill` (`info` for announcements, `purple` for discussions); instructor composer uses `Input` (title) + `Textarea` (body) + `Button` (`Publish Post`)
- Assignments `Card` composer uses `Input` (title), `Select`/`SelectItem` (priority), and a native `<input type="date">` (due date); each assignment article shows a neutral due-date `Pill`, a semantic priority `Pill` (success/warning/error), and a submission-count `Pill`
- Student view shows a semantic submission-status `Pill` (info/warning/success for submitted/returned/graded), grade/feedback when available, and a `Textarea` + `Button` (`Submit Assignment`) when ungraded
- Instructor review row uses `Input` (grade), `Input` (feedback), and a `Button` (`Review`) per submission
- Priority Matrix `Card` (instructor/admin only) lists urgent assignments and projects as linked rows with an urgency `Pill`
- Student Progress `Card` (instructor/admin only) lists per-student assignment/project stats with a status `Pill` and a `ProgressBar` for average project completion
- Materials `Card` composer uses `Input` (title/link) + `Textarea` (note) + `Button` (`Add Material`); materials render as simple title/link/description rows instead of a separate resource library metaphor
- Roster `Card` shows enrolled students as `Avatar` (initials) + name/email rows
- Course Projects `Card` composer uses `Input`, `Select`/`SelectItem` (project type, group leader), a native `<input type="date">`, and `Checkbox` rows for group member selection; each project renders a `ProgressBar` and task/member stats, linking to its `/projects/:projectId` workspace
- Footer `Card` labels it as a native Classroom module, not an external API integration

### <a id="route-progress"></a>Student `/progress`

Progress is a task-completion dashboard that degrades to a calm empty state when the student has no tasks yet.

- Header: "Track your task completion and workload progress"
- Empty state (zero tasks): dashed-border `Card` with a muted chart icon, "No tasks yet" title, and copy pointing to the next action — create a task from My Tasks, a course assignment, or a project
- With data: four stat `Card` metrics (Completion Rate, In Progress, Pending, Events), a Task Status Overview card with a segmented completion bar plus `Pill` legend, and a Workload Breakdown card listing each task context (Personal/Course/Project) with a `ProgressBar`
- Uses the same shell/card spacing as dashboard routes

### <a id="route-priority-matrix"></a>Student `/priority-matrix`

Priority Matrix is an Eisenhower board.

- Intro formula panel explains scoring weights: deadline 40%, grade weight 35%, effort 25%
- Course filter chips sit above the quadrants
- Four quadrant panels: Do First, Schedule, Delegate, Eliminate
- Axes labels communicate urgency/importance instead of decorative numbering
- Supporting legend and scoring formula panels use compact explanatory cards

### <a id="route-resources"></a>Student `/resources`

Resources is a private file-upload surface backed directly by Supabase Storage — it does not include a task-linking area or a curated tools/documentation library.

- Dashed-border `Card` upload dropzone with a coral-tinted icon roundel, drag-free click-to-browse button, and privacy note ("stored privately in your own space")
- Uploaded Files section header carries a neutral `Pill` file-count badge
- Loading state uses `ListSkeleton`; empty state is a dashed-border `Card` with calm copy ("No files uploaded yet")
- Each uploaded file renders as an interactive `Card` (open/delete icon actions) tagged with a data-driven category `Pill` (Document/Image/Archive/Data/File) derived from the file's stored MIME type, plus formatted size

### <a id="route-notifications"></a>Student `/notifications`

Notifications is a tabbed inbox.

- Header shows a coral `Pill` unread-count badge next to the title, plus a `Button` (`color="tertiary"`) "Mark All Read" action when unread items exist
- Filter tabs use the `SegmentedControl` primitive: All, Deadlines, Collaborative, System, Institutional, Read
- Each notification is an interactive `Card` (clickable only while unread, marks read on click) with a type-colored icon roundel and a matching decorative/semantic `Pill` naming the notification type
- Empty/loading state is a dashed-border `Card` with calm, filter-aware copy (e.g. "No notifications in Deadlines")

### <a id="route-profile"></a>Student `/profile`

Profile is a settings form plus account summary, built on the shared base component layer.

- Amber incomplete-profile warning banner lists exactly which required fields are missing; gates on the same `emptyFields`/`isIncomplete` logic as before.
- Profile card (`Card` primitive) shows a coral gradient banner behind a circular `Avatar` (initials fallback, `size="2xl"`) filled with the signed-in user's `ROLE_ACCENT` solid color and a white ring border, so the same page renders correctly for all three roles.
- Role badge is a `Pill` (`coral` for student, `gold` for instructor, `success`/emerald for admin, uppercase) next to the account email.
- Personal Information card uses `Input` (leading icon, label, hint) for Full Name/Email (disabled)/Department/Student ID, and `Select`/`SelectItem` for Year Level and the admin-managed (disabled) Section field.
- Academic Summary renders read-only role/course/year/section/member-since/status tiles inside a `Card`.
- Change Password and Account Settings (Preferences/Help quick links) keep their original Supabase `auth.updateUser` flow and copy, on `Card` + `Input` + `Button` (`color="secondary"`).
- Danger Zone keeps its own rose-tinted panel (Bootstrap `border-danger-subtle bg-danger-subtle`, not a `Card` variant) with a `Button color="secondary-destructive"` Delete Account action.

### <a id="route-preferences"></a>Student `/preferences`

Preferences is a compact settings list, built on the shared base `Toggle` component.

- Rows combine an accent-tinted icon chip, title, explanatory text, and the base `Toggle` (`src/components/base/toggle/toggle.tsx`, Bootstrap `.form-check.form-switch`).
- `loadSettings`/`persistSettings` (`preferencesStorage.ts`) and the dark-mode side effect are untouched in shape, but the side effect sets Bootstrap's `data-bs-theme` attribute (`document.documentElement.setAttribute('data-bs-theme', isDark ? 'dark' : 'light')`) instead of toggling a `.dark` class.
- Copy is plain and direct: currently just Dark Mode, following the same `Setting[]` shape so more rows drop in without markup changes.

### <a id="route-help"></a>Student `/help`

Help is an FAQ and shortcut reference, built on the shared `Accordion` component.

- FAQ list uses `Accordion`/`Accordion.Item` (`src/components/base/accordion/accordion.tsx`) instead of the old hand-rolled `openIndex` state + `▼` glyph — each row is Bootstrap's `.accordion-item`/`.accordion-button`/`.accordion-collapse` markup, but expand/collapse state is tracked with a plain `useState` per item rather than Bootstrap's own JS collapse plugin.
- Keyboard shortcuts render as compact bordered rows (`rounded-2 border`) with the key combo in a `Pill` (`color="neutral"`, monospace) instead of a bare `<kbd>` tag.
- Uses calm documentation tone rather than marketing copy.

## Instructor Frontends

The instructor role keeps the same shell but swaps the sidebar identity and route set. Instructor-specific chrome (stat-card accent numbers, icon roundels, status highlights) uses the dedicated gold decorative color (`.text-gold`/`.bg-gold` / `var(--color-gold)`) instead of the student coral; primary action buttons stay the universal coral per [#button](#button). The desktop sidebar carries no persistent role badge next to the logo — role identity surfaces via the navbar's `ProfileMenu` (name + uppercase role subtitle) and, on mobile, the offcanvas panel's header badge and footer profile button.

| `/instructor-dashboard?tab=` | Surface |
| --- | --- |
| `dashboard` | `DashboardTab.tsx` — greeting header (`Good morning/afternoon/evening, {name}` + date) with `View Calendar` / `Export Report` / `Open Courses` actions, four gold-accented stat `Card`s (Total Students/Active Tasks/Institutional Events/Sections), a rose-tinted deadline-bottleneck banner when one is detected, then a 3-up row of `WorkloadHeatmap`, `GroupProjectsOverview`, and `RecentAlertsCard`, followed by `StudentTableOverview` |
| `students` | `StudentsTab.tsx` — roster search/filter surface: an `Input` search field plus a dynamic `SegmentedControl` filter row (`All Sections` + each section the instructor handles), three stat `Card`s (Total Students — coral icon roundel; Needs Attention — amber; Handled Sections — gold), and a single `Card`-wrapped, sortable `@tanstack/react-table`-driven roster table (Student/Email/Section/Status columns) with `Pill` status badges (`success` Active / `warning` N overdue) and an Export CSV action in the card header |
| `calendar` | `CalendarTab.tsx` — a thin wrapper reusing the shared Academic Calendar frontend, unchanged |
| `schedule` | `ScheduleTab.tsx` — header row: tertiary `Button` (`This Week`, refresh) + gold `Pill` week label (`Week · Mon–Fri`), plus a primary coral `Button` (`Add Schedule`) linking to `/calendar`. Below: a two-column grid — a `Card`-wrapped `Weekly Class Schedule` panel (Mon–Fri sections, gold uppercase day labels, each class row showing time/room/section with a gold `Pill`) spans 2 columns; a sidebar stacks an `Upcoming Deadlines` `Card` (amber date labels, warning `Pill` count badge, `View` links to `/calendar`) and a `Quick Actions` `Card` (tertiary `Button` list: Schedule Make-up Class, View Full Calendar, Export Schedule/.ics). Empty per-day/per-panel states use dashed-border panels with calm copy (`No classes scheduled`, `No upcoming deadlines`) |
| `assignments` / `projects` | No separate tab. Both render the same `CourseScopedWorkNotice` (inline in `InstructorDashboard.tsx`) — a single gold-accented `Card` explaining that coursework and group projects now live inside each course's native Workspace, with a coral `Button` linking to `/courses` (the same course catalog students use) |

- `WorkloadHeatmap` is a `Card`-wrapped month grid; cell intensity escalates gold → amber → coral with density, rose is reserved for detected same-day bottlenecks.
- `GroupProjectsOverview` is a `Card`-wrapped list of the 5 most recent group projects (no filter tabs — this compact dashboard panel is not the full project catalog); each row shows a status `Pill` (success/warning/error for On Track/At Risk/Delayed) and a `ProgressBar`.
- Courses uses the same course card catalog and opens the native Course Workspace.
- The instructor calendar route reuses the main Academic Calendar frontend, unchanged.

## Admin Frontends

The admin role uses the same shell, with emerald as the identity accent (active-route pill, tab-title icon, identity accents throughout). Admin tabs are managed through `admin-dashboard?tab=...`; the tab-title row in `AdminDashboard.tsx` shows the current tab's icon (emerald) and label.

| `?tab=` | Surface | Contract |
| --- | --- | --- |
| `calendar` | Institutional Calendar | Reuses the shared `AcademicCalendar` frontend inside the admin shell (`admin/CalendarTab.tsx` is a thin wrapper, unchanged). Page context changes to "Admin Panel" and "BISU Calape Campus" · Day view event cards expose visible delete buttons for admins · Month view keeps compact event chips and calendar-first scanning |
| `schedule` | Class Schedules | Bulk upload workflow (`admin/ScheduleTab.tsx`), built on `Card`/`Button`/`Pill`. Bulk Schedule Upload `Card` with a dashed-border dropzone, coral upload icon roundel, `Pill` format chip (CSV), `Button` (primary) for "Choose CSV File to Upload", "Download Template" as a tertiary `Button` · Import result banner shows imported/skipped counts with emerald/amber icon per outcome · Recently Added Events `Card` lists imported events with a dashed empty state |
| `announcements` | Announcements | Broadcast workflow (`admin/AnnouncementsTab.tsx`), built on `Card`/`Button`/`Pill`/`Input`/`Textarea`/`Select`. Header: "Push notifications, alerts, and holiday announcements to users" + "New Announcement" primary `Button` · Quick-compose row: 4 interactive `Card`s (Emergency Alert/Holiday Notice/Schedule Change/General Notice), each tinted to its semantic `Pill` color (error/success/warning/info) and opening the composer pre-set to that type · Broadcast History `Card`: rows show an icon roundel, title + type `Pill`, message preview, audience + timestamp + a "Sent" success `Pill`; dashed empty state when no broadcasts exist yet · New Announcement modal: type selector grid, `Input` (Title), `Textarea` (Message), `Select` (Audience: All Users/Students Only/Instructors Only), Cancel (tertiary) / Send Now (primary) `Button`s · Confirm-broadcast modal echoes the recipient count and flags emergency alerts with a rose warning line before the final Send Broadcast action |
| `courses` | Course Oversight | Administrative visibility into course workspace health (`admin/CoursesOversightTab.tsx`), built on `Card`/`Pill`/`Input`/`Select`/`Button`. Four stat `Card`s: Courses, Enrollments, Assignments, Submissions · "Add Official Course Section" `Card` form: `Input`/`Select` fields, primary `Button` submit · Course `Card`s show title, meta `Pill`s (code/year/section/source/class-code/instructor), inline edit form (`Input`/`Select` fields + "Save Official Details" `Button`), mini stat tiles (students/assignments/posts/materials), a summary line (open assignments/graded ratio/next due date), and a Roster sub-panel with a `Select`-driven enroll flow and a removable student list · Each card includes `Open Workspace` to inspect the actual course stream, materials, assignments, submissions, and roster · Empty state is a dashed `Card`: "No courses found." |
| `projects` | Project Oversight | Administrative visibility into collaborative project health (`admin/ProjectsOversightTab.tsx`), built on `Card`/`Pill`/`ProgressBar`. Four stat `Card`s: Projects, Members, Tasks, Done · Project `Card`s show owner/status, meta `Pill`s (course/type/year/section — type `Pill` distinguishes Individual=purple vs Group=coral), description, a `ProgressBar` (completion % + "Next due" label), and mini stat tiles (members/tasks/comments/updates) · Each card includes `Open Workspace` to inspect the real project board, workload, comments, and activity · Progress bars use the coral brand accent, matching dashboard completion indicators elsewhere |
| `overview` | Overview | Institutional metrics dashboard (`admin/OverviewTab.tsx`), built on `Card`. Four stat `Card`s: Registered Users, Events Published, Tasks Created, Active Students — the latter three are `interactive` and jump to their related tab (Events→Calendar, Tasks→Schedule, Active Students→Courses) via the `switchTab` prop · Quick Actions: 3 interactive `Card`s (Add Calendar Event/Send Announcement/Upload Schedule) with a gradient icon roundel, each calling `switchTab` · System Status `Card` with labeled status rows (PWA Service Worker/Database/Notification Queue) — a status dot (emerald when healthy, muted otherwise) plus the live value; the PWA Service Worker check reads real `navigator.serviceWorker` state (legitimately shows "Not detected" outside a production build) |
| `users` | Users | User directory table (`admin/UsersTab.tsx`), built on `Card`/`Input`/`Button`; the table uses `@tanstack/react-table` + the shared `Table` primitive. Stat `Card`s summarize Total Users, Students, Instructors, Admins · User Directory `Card`: `Input` search (leading search icon), "Export CSV" tertiary `Button`, sortable `Table` (Name/Email/Role/Department), role values as `Pill`s · Pagination footer with Prev/Next icon buttons and a page-count label |
| `audit` | Audit Log | Security/event monitoring surface (`admin/AuditLogsTab.tsx`), built on `Card`/`Input`/`SegmentedControl`. Filter row: `SegmentedControl` (pill variant — All Events/Login/Logout/Failed Login/Suspicious Login) + `Input` search (by email) · Stat `Card`s: Total Events, Logins, Logouts, Alerts · Most Recent 100 Events `Card`: skeleton loading rows, dashed empty state, sortable `Table` (Event/User/Details/Time) with a Prev/Next pagination footer matching Users |

## Responsive Behavior

Captured mobile width: 390px.

- Sidebar becomes an offcanvas drawer controlled by a hamburger button.
- Main content becomes single-column.
- Auth page hides the desktop hero and centers the 400px form within mobile padding.
- Dense boards and tables remain vertically stacked; kanban columns scroll horizontally where needed.
- Stat card grids collapse from a 4-up grid to 2-up.

## Deep Links Observed

| Route | `?tab=` values |
| --- | --- |
| `/instructor-dashboard` | `dashboard` · `students` · `assignments` · `projects` · `schedule` |
| `/admin-dashboard` | `calendar` · `schedule` · `announcements` · `courses` · `projects` · `overview` · `users` · `audit` |
