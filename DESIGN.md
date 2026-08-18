# DevSched Design System

Target design specification for the running Vite app. Supersedes the v3 "CampusKit" (BISU institutional) system.

Captured surfaces: `/auth`, student routes, native course/project workspaces, instructor dashboard tabs, admin dashboard tabs, admin oversight tabs, and a 390px mobile viewport.

> **Migration status**: the foundation (tokens, typography, base components, app shell/navigation, PWA hardening) is rebuilt. The entire frontend was subsequently rebuilt a second time from Tailwind CSS v4 + react-aria-components + a vendored Untitled UI component library onto **plain Bootstrap 5** — hand-built wrapper components on Bootstrap CSS classes and Sass variable overrides, no `react-bootstrap`. This was a deliberate, author-requested simplification: the BSCS thesis curriculum never covered Tailwind or react-aria, and every technology used in the implementation must be defensible in the thesis defense. Individual route sections below are being rewritten screen-by-screen as each one migrates onto the new base primitives; a route not yet migrated still automatically inherits the new colors/type/radius via shared CSS custom properties, but its layout/component structure reflects its most recent rebuild pass.

## Visual Identity

DevSched uses a **Learnify**-inspired interface, adapted from Ronas IT's "Education Website Courses" concept (Dribbble): a warm, playful, high-energy system built for an approachable academic scheduling product rather than a formal institutional portal. An off-white canvas, a near-black sidebar, and a coral/purple/yellow brand trio replace the previous maroon-and-gold CampusKit identity; heavily rounded cards, pills, and avatar clusters replace CampusKit's crisp bordered panels.

The signature look is the combination of a warm off-white canvas (`#f7f7f5`), coral (`#ff5734`) as the primary action color, purple (`#be94f5`) and yellow (`#fccc42`) as secondary/tertiary decorative accents, a single rounded geometric sans (Kodchasan) for both display and body copy, and heavily rounded geometry throughout (20–28px card radii, fully pill-shaped chips/avatars/buttons).

### Component sourcing

Per project policy (revised for the Bootstrap rebuild), UI is **hand-built directly on Bootstrap 5 CSS classes** — no prebuilt component library:

1. **Bootstrap 5** (`bootstrap` npm package, `^5.3.8`) — the CSS/utility foundation for every surface: `.btn-*`, `.form-control`/`.form-select`/`.form-check`, `.card`, `.badge`, `.table`, `.accordion`, `.offcanvas`, `.navbar`, `.btn-group`/`.btn-check`, grid utilities (`d-flex`, `row`/`col-*`, `g-*`), and the full `rounded-0`–`rounded-5`/`rounded-pill` radius scale. Bootstrap's own JS bundle (`bootstrap.bundle.js`, Popper-backed) is **not** used for interactive behavior — every stateful widget (dropdown, accordion, tooltip, mobile offcanvas) is a small hand-written React component that renders Bootstrap's markup/classes but manages open/expanded state itself. `@popperjs/core` ships as a Bootstrap peer dependency but nothing in this codebase imports it directly.
2. **Hand-coded wrapper components** (`src/components/{base,application}`) — thin, typed React wrappers around native form elements and Bootstrap markup: `Button`, `Input`/`InputBase`, `Textarea`, `Select`/`SelectItem` (native `<select>`), `Checkbox`, `Toggle`, `Card`, `Pill`, `Avatar`/`AvatarStack`, `ProgressBar`, `Accordion`, `Dropdown`, `Tooltip`, `Table`, `Pagination`, `SegmentedControl`, `Modal`. These exist so call sites get a typed, consistent API (variant/size props, label/hint wiring, ids) instead of hand-assembling raw Bootstrap class strings everywhere — they are not a swappable design-system package, just this app's own component layer. The layer is kept honest by deletion: any wrapper, sub-component, or prop that reaches zero call sites is removed rather than left as speculative surface area.
3. **Hand-coded, no Bootstrap equivalent** — academic calendar drag-to-reschedule (`@dnd-kit/core`), kanban board (`ProjectBoard.tsx`/`Tasks.tsx`), priority matrix quadrants, the ambient background blobs, and native `<input type="date">`/`<input type="time">` in place of any custom date/time picker (the old `InputDate`/`DatePicker`/`Calendar` components were deleted outright — no exceptions, every due-date/event-date field in the app is a plain native date/time input styled with `.form-control`).

Untitled UI and MUI (Material UI + MUI X) are both **fully gone** — no trace of either in `package.json`, `node_modules`, or any import. `DataGrid` usages were long since migrated to `@tanstack/react-table`'s headless row model driving the hand-built `Table` wrapper; there is no visual-library "reskinning" step anymore since Bootstrap's own theme variables are overridden directly.

Bootstrap's Sass variables (`$primary`, `$danger`, `$info`, `$success`, `$warning`, `$border-radius-*`, `$body-bg`, `$border-color`, fonts, etc.) are overridden in `src/styles/_bootstrap-overrides.scss`, imported **before** `bootstrap/scss/bootstrap` in `src/index.scss` — so every Bootstrap-generated utility and component class (`.btn-primary`, `.text-success`, `.rounded-3`, `.form-control:focus`, …) already carries the brand palette instead of Bootstrap's stock blue/gray defaults. Two decorative brand colors (purple, gold) have no slot in Bootstrap's 8 default theme colors, so they get small hand-written utility classes (`.text-gold`/`.bg-gold`/`.text-purple`/`.bg-purple`) in `src/index.scss` instead of a full auto-generated `.btn-gold`/`.text-bg-gold` family.

## Core Tokens

### Light Palette

| Token | Hex | Use |
| --- | --- | --- |
| Canvas | `#f7f7f5` | App background |
| Surface | `#ffffff` | Cards, offcanvas panel, modal panels |
| Surface warm | `#efeee9` | Tabs, hover fills, muted controls |
| Ink (invariant) | `#151313` | Navbar / sidebar / offcanvas background in BOTH light and dark theme — always dark, never flips |
| Border cream | `#e9e4da` | Primary dividers and panel borders |
| Border warm | `#d8cfbd` | Stronger input/table borders |
| Deep 50 | `#151313` | Headings, strong labels |
| Deep 100 | `#221f1a` | Emphasized body text |
| Deep 200 | `#362f28` | Primary body text |
| Deep 300 | `#5c554b` | Secondary text, nav links |
| Deep 400 | `#766c5f` | Muted text, section labels |
| Accent (Coral) | `#ff5734` | Primary actions, nav highlights, focus rings — Bootstrap's `$primary` |
| Accent light | `#ff8f73` | Soft icon tint, hover |
| Accent dark | `#c23417` | Readable text-on-light, pressed/active state |
| Purple | `#be94f5` | Secondary accent — decorative category color, icon tints |
| Purple dark | `#7c3fd9` | Purple text on light surfaces |
| Gold (tertiary yellow) | `#fccc42` | Tertiary accent — highlights, callouts, decorative category color |
| Gold dark | `#8a6608` | Gold text on light surfaces |
| Rose | `#e5484d` | Errors, critical alerts, destructive actions, failed/withdrawn — Bootstrap's `$danger` |
| Rose dark | `#c22a3e` | Error text on light surfaces |
| Amber | `#e8920a` | Warnings, deadline approaching — Bootstrap's `$warning` |
| Amber dark | `#96590a` | Warning/deadline text on light surfaces |
| Emerald | `#1f9d55` | Success, pass, enrollment confirmed, published/live states — Bootstrap's `$success` |
| Emerald dark | `#15803d` | Success text on light surfaces |
| Cyan (Info) | `#3b7cf6` | Announcements, updates, informational links — Bootstrap's `$info` |

### Dark Palette

Dark mode is driven by Bootstrap's own `data-bs-theme="dark"` attribute on `<html>` (set/removed by `src/pages/Preferences.tsx`'s dark-mode toggle via `document.documentElement.setAttribute('data-bs-theme', …)`) — not a `.dark` class. The navbar/sidebar/offcanvas `--color-ink` background stays fixed at `#151313` in both modes (it's already the darkest tone), while the rest of the app shifts from off-white to a dark, warm-neutral scheme via `[data-bs-theme="dark"]` custom-property overrides in `src/index.scss` layered on top of Bootstrap's own dark-mode variable swap.

| Token | Hex | Use |
| --- | --- | --- |
| Canvas | `#151313` | Dark page background |
| Surface | `#221f1a` | Dark cards/offcanvas panel |
| Surface warm | `#2a2724` | Dark controls and hover fills |
| Border | `#2a2724` / `#3a352e` | Dark primary/stronger borders |
| Deep 300 (body text) | `#cbc2b3` | Dark body text |
| Accent | `#ff7a5c` | Dark primary action (lightened coral for contrast) |
| Purple | `#cdb0f8` | Dark purple accent |
| Gold | `#fdd873` | Dark tertiary accent |
| Rose | `#ff8992` | Dark error/critical labels |
| Amber | `#ffc94d` | Dark warning/deadline labels |
| Emerald | `#5ee08a` | Dark success/live labels |

## Typography

| Role | Typeface | Treatment |
| --- | --- | --- |
| Display | `"Kodchasan", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif` | Auth headlines, page titles, editorial emphasis — rounded geometric sans, bold weight |
| Body | `"Kodchasan", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif` | Shell, tables, forms, cards — same face as Display, regular/medium weight |
| Mono | `"Source Code Pro", ui-monospace, "JetBrains Mono", Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace` | Course codes, IDs, demo credentials, technical values |

Kodchasan is self-hosted via `@fontsource/kodchasan` (weights 400/500/600/700 imported in `src/main.tsx`) rather than loaded from the Google Fonts CDN — a live external font request breaks the app-shell-first / offline-first PWA guarantee, and Workbox precaches the woff2 files alongside the app shell so cached PWA access keeps the typeface offline. Both `$font-family-sans-serif` and `$font-family-monospace` are set in `src/styles/_bootstrap-overrides.scss`, so Bootstrap's own `$headings-font-family` (and every element that inherits body font) already renders in Kodchasan without per-component overrides. Use at most two weights per screen (regular + semibold), Kodchasan bold for display text.

Typography is compact and functional — this is a dense productivity app, not an editorial page, so the scale is deliberately tight and every step is a real, distinguishable size.

**Heading scale** (`src/styles/_bootstrap-overrides.scss`): `$h1: 1.75rem` · `$h2: 1.375rem` · `$h3: 1.125rem` · `$h4: 1rem` · `$h5: 0.9375rem` · `$h6: 0.875rem`, with `$headings-line-height: 1.25` (tight, so headings read as one block) against `$line-height-base: 1.55` (loose, so body copy stays readable at small sizes). `$small-font-size: 0.8125rem`.

**Sub-`small` sizes** are tokens, not magic numbers. Bootstrap ships no micro-size utility, so use these inline rather than inventing a new rem value per component:

| Token | Size | Use |
| --- | --- | --- |
| `--text-2xs` | `0.6875rem` (11px) | Dense table meta, timestamps, column headers |
| `--text-xs` | `0.75rem` (12px) | Secondary labels, hints, card sub-labels |
| `--text-sm` | `0.8125rem` (13px) | Matches `$small-font-size` |

**Tracking** is likewise tokenised: `--tracking-display: -0.02em` tightens large display text (which optically over-spaces at size), and `--tracking-label: 0.06em` opens up uppercase micro-labels (which optically crowd). Section labels are uppercase + `--tracking-label`.

The three font stacks are exposed as `--font-display`, `--font-body`, and `--font-mono` so components can reference them without repeating the stack. Display and body are the same face (Kodchasan) differentiated by weight, not family.

## Layout

| Region | Dimensions / Style |
| --- | --- |
| Top navbar (all breakpoints) | `<nav className="navbar navbar-dark bg-dark fixed-top px-3">`, fixed `height: 56px`, `z-index: 1040`, invariant ink background (Bootstrap's `bg-dark`, overridden to `--color-ink`); mobile hamburger (`d-md-none`) + logo/wordmark on the left, notification bell + profile avatar/dropdown on the right — spans the full viewport width above both the sidebar and the content, and is the **only** place the bell and profile menu render (no duplicate mobile-only instances) |
| Desktop sidebar | `<aside className="d-none d-md-flex flex-column bg-dark overflow-y-auto flex-shrink-0 p-2" style={{ width: 240 }}>` — a **fixed 240px width, always showing icon + label together**. There is no collapsed/expanded state and no hover-to-expand animation; that entire mechanic (and its `48px → 208px` hover-rail behavior) was deleted in the Bootstrap rebuild in favor of a simpler always-expanded sidebar |
| Mobile offcanvas panel | `.offcanvas.offcanvas-start.show`, `280px` wide, `bg-dark`, rendered/removed by a manual `sidebarOpen` React boolean (not Bootstrap's own JS offcanvas plugin) alongside a hand-rendered `.offcanvas-backdrop.show`; opened by the navbar hamburger or `BottomNav`'s "More" button, closed by backdrop click, its own close button, or automatically on route change (`queueMicrotask(() => setSidebarOpen(false))` in a `pathname`/`search`-keyed effect) |
| Bottom nav (mobile only) | `<nav className="d-md-none fixed-bottom d-flex bg-body border-top px-1 pt-1">`, 4 primary role-scoped destinations (icon+label+badge) plus a "More" button opening the same offcanvas panel — no dedicated notifications tab, since the navbar's notification bell is already always visible |
| Per-page header | `<header className="border-bottom bg-body px-3 px-md-4 py-3">` inside the main content column — renders the current route's title/subtitle at **every** breakpoint (not mobile-only); it never duplicates the bell/avatar, which live solely in the top navbar |
| Main content | `<main className="flex-grow-1 px-3 px-md-4 py-4" style={{ paddingBottom: '5rem' }}>`, vertical scroll inside a flex column that fills the space below the fixed 56px navbar (`marginTop: 56` on the row wrapper); bottom padding clears the fixed mobile bottom nav |
| Footer | `<footer className="mt-5 border rounded-3 bg-body-tertiary px-3 py-3">`, centered thesis/campus line |

Desktop composition:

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

Mobile composition:

```text
┌──────────────────────────┐
│ Top navbar + hamburger   │
├──────────────────────────┤
│ Page header (title)      │
│ Single-column content    │
│ (offcanvas overlays on   │
│  open)                   │
├──────────────────────────┤
│ Bottom nav (4 + More)    │
└──────────────────────────┘
```

## Shared Components

### Cards

`Card` (`src/components/base/card/card.tsx`) is the dominant panel primitive across the app.

- `variant` prop: `default` (neutral white/dark-surface panel, `bg-surface`/`border-border-warm`), or a tinted `coral`/`purple`/`gold` variant for category/course-color cards matching the reference's colored course cards.
- Radius: Bootstrap's `rounded-3` utility class — which, per this app's radius-scale override (see Border Radius below), resolves to 20px.
- `interactive` prop adds a hover lift/shadow affordance and, when also paired with an `onClick` handler, makes the card a real keyboard target (`role="button"`, `tabIndex={0}`, focus-visible outline, Enter/Space triggers the click) — `interactive` alone with no `onClick` is just the hover styling, not a focusable control.
- `noPadding` removes the component's built-in padding for cards that manage their own internal layout (tables/lists).
- The dashboard-metric `stat-card` pattern used throughout (padding, hover lift, large bold number, small muted label) is composed ad hoc from `Card` plus page-local markup rather than a separate named component.

### Elevation

Elevation is a **surface** property, applied by one class rather than composed at each call site.

`Card` sets no shadow inline at all; it wears `.card-surface`:

```scss
.card-surface { box-shadow: var(--edge-highlight), var(--card-elevation, var(--bs-box-shadow)); }
@media (hover: hover) and (pointer: fine) {
  .card-interactive:hover { --card-elevation: var(--bs-box-shadow-lg); }
}
```

The `var(--card-elevation, …)` fallback is load-bearing. It supplies the resting elevation *without* any inline declaration, which is precisely what lets the hover rule escalate by swapping the variable. Setting either the shadow **or** the variable inline would lose to the hover rule and silently kill the lift — an inline custom property beats a class-rule custom property by the same specificity mechanism as the property itself. Every shadow value therefore lives in CSS; components only opt in with a class.

Each elevation is composed of two parts:

- `--edge-highlight` — a 1px inset top highlight that reads as a machined edge catching light. Strong white on light surfaces; deliberately much weaker under `[data-bs-theme="dark"]`, where a bright inset line reads as a seam rather than a highlight.
- A **warm-tinted, 2–3 layer** drop shadow (`$box-shadow-sm` / `$box-shadow` / `$box-shadow-lg`), built on `rgba(21, 19, 19, …)` — the app's ink — never pure black. Pure-black shadows go grey against a warm canvas and make the whole surface look cheap; tinting them toward the ink keeps the palette coherent. Multiple low-opacity layers (a tight contact shadow plus a wider ambient one) read as real depth where a single large blur reads as a smudge.

Other elevation-adjacent rules:

- Active/selected nav links use a solid `bg-primary` (coral) fill with white text — Bootstrap's native `.nav-link.active` idiom — not a left-border accent bar or a soft-tint "bookmark" edge tab.
- Role-accent chrome (stat numbers, icon roundels) uses `ROLE_ACCENT` from `src/components/navConfig.ts`: student → Bootstrap `bg-primary`/`text-primary` (coral), instructor → Bootstrap `bg-warning`/`text-warning` (amber) for the shared bottom-nav/avatar-ring helper, admin → Bootstrap `bg-success`/`text-success` (emerald). Instructor-identity chrome elsewhere in the app (page icons, Pills, stat cards) more often uses the dedicated `.text-gold`/`.bg-gold` decorative classes directly rather than the amber-based `ROLE_ACCENT` helper — the two are visually close but not literally the same color token, since Bootstrap's `$warning` was tuned to the app's Amber semantic color, not its Gold brand color.
- Focus rings: the app's global `:focus-visible` rule plus Bootstrap's own `.form-control:focus`/`.btn:focus-visible` styling, tinted to the coral brand color via the `$primary` override.

### Borders

Borders are hairlines, and they must remain **visible in both themes** — a border token that blends into its surface is a bug, not a subtle style.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--color-border-cream` | `#e9e4da` | `#332f28` | Default hairline: card edges, table row dividers, nested surfaces |
| `--color-border-warm` | `#d8cfbd` | `#443e35` | Stronger edge: emphasis panels, kanban columns |

On light surfaces borders step **darker** than the surface; on dark surfaces they must step **lighter**. Dark mode previously set `--color-border-cream` to `#2a2724` — byte-identical to `--color-surface-warm` and only ~8/255 away from `--color-surface` (`#221f1a`) — so every hairline silently vanished and nested cards dissolved into their parent. Because a nested panel and its parent card legitimately share the same background token, that hairline is the *only* thing separating them; it has to carry real contrast.

### Border Radius

Heavily rounded, playful geometry, driven by Bootstrap's own radius Sass variables (overridden in `src/styles/_bootstrap-overrides.scss`) and consumed via Bootstrap's generated `.rounded-0`–`.rounded-5`/`.rounded-pill` utility classes — never mix tiers:

| Sass variable | Value | Bootstrap utility class | Use |
| --- | --- | --- | --- |
| `$border-radius-sm` | 8px | `.rounded-1` | inline code, small badges, tags |
| `$border-radius` (default) | 12px | `.rounded-2` (or bare `.rounded`) | buttons, inputs, selects, small controls |
| `$border-radius-lg` | 20px | `.rounded-3` | cards, panels, kanban columns |
| `$border-radius-xl` / `$border-radius-xxl` | 28px | `.rounded-4` / `.rounded-5` | modals, feature panels, hero cards — `xxl` is deliberately kept equal to `xl` since the app never needed a 5th tier |
| `$border-radius-pill` | 9999px | `.rounded-pill` | avatars, chips, pills, progress bars, toggles, status badges — used far more liberally than the old CampusKit scale; err toward more rounded |

**Concentricity.** A nested element must always use a *smaller* radius than its parent, never equal or larger — a 20px chip inside a 20px card makes the corner read as a mistake. In practice that means `.rounded-3` cards hold `.rounded-2` controls, which hold `.rounded-1` chips. The one exception is `.rounded-pill`, which is scale-free and reads correctly at any nesting depth.

This is also why radius drift matters across roles: the instructor surface previously used `.rounded-1` for elements the student and admin surfaces rendered as `.rounded-3`, so the same component role looked like a different product depending on who logged in. Same role → same tier, on every portal.

### Buttons

`Button` (`src/components/base/buttons/button.tsx`) renders a native `<button>`, or — when an `href` prop is passed — a react-router `Link` (internal paths) or plain `<a>` (external/absolute URLs), always styled through Bootstrap's `.btn` classes so the two are visually interchangeable. Its `color`/`size` prop names deliberately mirror the pre-migration Untitled-UI naming so call sites didn't need renaming during the rebuild, but every value now maps straight onto a Bootstrap class:

| `color` prop | Bootstrap class |
| --- | --- |
| `primary` | `btn-primary` (coral fill) |
| `secondary` | `btn-outline-secondary` |
| `tertiary` / `ghost` | `btn-link text-decoration-none text-body-secondary` (aliases of each other) |
| `link-color` | `btn-link p-0 align-baseline` (coral text, no chrome) |
| `link-gray` | `btn-link p-0 align-baseline text-body-secondary` |
| `primary-destructive` | `btn-danger` |
| `secondary-destructive` | `btn-outline-danger` |
| `tertiary-destructive` / `link-destructive` | `btn-link` variants tinted `text-danger` |

`size` accepts `xs`/`sm`/`md`/`lg`/`xl`; Bootstrap only ships `sm`/default/`lg`, so `xs` collapses onto `btn-sm` and `xl` collapses onto `btn-lg`. `isLoading`/`isDisabled`/`iconLeading`/`iconTrailing` are the component's own props layered on top for a consistent loading-spinner/disabled/icon API across the app.

### Inputs

- `Input`/`InputBase` (`src/components/base/input/input.tsx`): Bootstrap `.form-control` (`.form-control-sm` for the compact size), with an optional leading `lucide-react` icon absolutely positioned inside the field and `AlertCircle` shown on `isInvalid`. `Input` adds a wired label (`Label` sub-component) and hint/error text (`HintText`) above/below the bare field.
- `Textarea` (`src/components/base/textarea/textarea.tsx`) mirrors the same pattern on Bootstrap's `.form-control` applied to a `<textarea>`.
- `Select`/`SelectItem` (`src/components/base/select/select.tsx`): a **native** `<select>` styled with Bootstrap's `.form-select`/`.form-select-sm` — no custom listbox, popover, or keyboard-nav layer. `SelectItem` renders a plain `<option>`; its `icon`/`supportingText` props exist only for prior-API compatibility and are silently ignored (not renderable inside a native `<option>`).
- Radius/border/focus styling all comes from Bootstrap's own `.form-control`/`.form-select` rules, which inherit the coral `$primary` focus ring and the brand radius scale from the Sass overrides — no bespoke `border-accent`/`ring-accent` classes exist anymore.
- Error state: `isInvalid` adds Bootstrap's `.is-invalid` class, which drives the red border/focus-ring and the leading `AlertCircle` icon.

### Checkboxes and Toggles

Both (`src/components/base/{checkbox,toggle}`) are labeled wrappers around Bootstrap's native form-check pattern: `Checkbox` renders `.form-check` + `.form-check-input`/`.form-check-label`; `Toggle` renders the same with `.form-switch` and `role="switch"` for the on/off track+thumb look. Each also exports a bare, unlabeled `*Base` variant (`CheckboxBase`/`ToggleBase`, `readOnly`+`tabIndex={-1}`+`aria-hidden`) for decorative/preview contexts that don't need a real interactive control — neither uses Bootstrap's own JS.

There is deliberately no `RadioButton` wrapper. The app has no radio-group UI: mutually-exclusive choices are expressed with `SegmentedControl` (which renders `.btn-check` radios under the hood) or a native `<select>`, so an unused radio wrapper was removed rather than maintained speculatively.

### Tags, Badges, Pills

- `Pill` (`src/components/base/badges/pill.tsx`): Bootstrap `.badge.rounded-pill`, colored via `text-bg-*` utilities for the semantic variants (`success`/`warning`/`error`/`info` → `text-bg-success`/`text-bg-warning`/`text-bg-danger`/`text-bg-info`) and `coral` (→ `text-bg-primary`) for the brand accent. `purple`/`gold` — outside Bootstrap's default theme colors — use the hand-written `.bg-purple`/`.bg-gold` utility classes with `text-dark`. `neutral` falls back to `text-bg-light`.
- `uppercase` prop for status-chip labels vs. normal case for decorative/category tags.
- `dot` prop swaps the tinted-pill-body look for a neutral `text-bg-light` pill with a small solid-color leading dot instead (so the pill body itself stays neutral while a colored dot still communicates the category/status).
- `onRemove` turns the pill into a dismissible chip with a trailing close (×) button.
- Status chips follow: Enrolled (`success`), Pending (`warning`), Dropped (`error`), Waitlisted (`info`).

### Modal

`Modal` (`src/components/base/modal/modal.tsx`) is the shared dialog shell — replaces 6 previously-duplicated hand-rolled backdrop+panel implementations (`AcademicCalendar.tsx` ×2, `Projects.tsx`, `Tasks.tsx`, `AnnouncementsTab.tsx`, `DashboardTab.tsx`'s reschedule dialog). Owns only the backdrop/panel/dismissal machinery — callers render their own header (title + close button) and body as children.

- Full-viewport blurred backdrop (`rgba(0,0,0,0.6)`, `blur(4px)`) + centered panel (`rounded-4 border shadow-lg`, default `maxWidth: 420`).
- `role="dialog" aria-modal="true"` plus caller-supplied `ariaLabel` or `ariaLabelledBy` (pointing at the caller's own header id).
- Escape-to-close and backdrop-click-to-close, both wired internally — callers never re-implement either.
- Entrance/exit animation: opacity 0→1 + `scale(0.96)→scale(1)`, `transform-origin: center` (modals are the one exception to trigger-anchored origin), ~200ms `cubic-bezier(0.23,1,0.32,1)`; stays mounted ~200ms after `isOpen` flips false so the exit transition has a "from" state, then unmounts. Reduced-motion-safe via the shared `.modal-anim-backdrop`/`.modal-anim-panel` classes in `src/index.scss`.

### Tables

`Table` (`src/components/application/table/table.tsx`) is a set of Bootstrap `.table` wrappers around `@tanstack/react-table`'s headless row model — the component only renders the markup it's handed; sort state is owned by each consuming page (`useState` + `.localeCompare()`/numeric comparators, driven by clicking a `Table.Head`'s sort button), not a shared `SortDescriptor` API. Instructor tables share `SortableHead` (`src/pages/instructor/sortableColumnHeader.tsx`) with the toggle semantics in `src/pages/instructor/sorting.ts`, so re-picking a column flips direction and picking a new one starts ascending, identically everywhere.

- **Header cells (`Table.Head`) are the single source of truth for column-header typography** — uppercase, `--text-2xs`, `--tracking-label`, weight 600, `text-secondary`. No page defines its own header treatment; that is what let the instructor and admin tables drift apart previously.
- Sortable headers render a real `<button>` inside the `<th>`, with `aria-sort` on the `<th>` (the element screen readers actually consult). Bootstrap's `.btn` hard-sets `text-transform: none` and its own font-size, so a global `thead th .btn { font: inherit; text-transform: inherit; letter-spacing: inherit; color: inherit; }` rule makes those buttons inherit the header treatment instead of overriding it. Without it, sortable columns rendered title-case at 13px directly beside plain SMALL-CAPS columns at 11px *in the same table head*. Sort buttons therefore style only their own concern: the active/inactive colour shift.
- Body cells: secondary text, `bg-surface` rows.
- Loading state: skeleton bars (`Skeleton.tsx`); empty state: dashed-border panel with calm, specific copy (e.g. "No students found").
- Pagination is the shared `Pagination` component (`src/components/application/pagination/pagination.tsx`): a semantic `<nav aria-label="Pagination">` of real buttons, disabled at the bounds, with `aria-current="page"` on the active page.

### Empty States

Empty states use dashed borders, bordered panels, and calm explanatory copy.

Examples:

- "No tasks due today"
- "No tasks here"
- "No upcoming events"
- "No team members yet"

### UX Language

Labels should describe the academic action, not the database shape.

- Use `Group Leader`, `Instructor`, `Student`, `Assignment`, `Submission`, `Roster`, and `Workspace` in user-facing UI.
- Avoid exposing implementation terms such as `manager`, `member_id`, foreign keys, or raw table names.
- Primary actions should state the result: `Publish Post`, `Create Assignment`, `Add Material`, `Submit Assignment`, `Review`, `Invite`, `Open Workspace`.
- Empty and loading states should point to the next useful action rather than only reporting absence.

## Navigation

### Top Navbar (all breakpoints)

`<nav className="navbar navbar-dark bg-dark fixed-top px-3">` (`src/components/Layout.tsx`), fixed `height: 56px`, `z-index: 1040`, invariant ink background. Renders at every breakpoint (not desktop-only): a mobile-only hamburger button (`d-md-none`, opens the offcanvas panel) on the far left, the "DevSched" logo + wordmark next to it (navigates home), and on the right a `NotificationsButton` (bell icon + pulsing unread badge) plus `ProfileMenu` (avatar chip + name/role, `d-none d-sm-flex` on the text portion). This is the single, only place either control renders — there is no separate mobile-only per-page header instance of the bell/avatar anymore, eliminating the old duplicate-rendering concern entirely rather than gating it with responsive classes.

### Desktop Sidebar

`<aside data-role={role} className="d-none d-md-flex flex-column bg-dark overflow-y-auto flex-shrink-0 p-2" style={{ width: 240 }}>` (`src/components/Layout.tsx`), visible from the `md` breakpoint up.

- **Fixed width, always expanded** — 240px, icon + label shown together at all times. The old hover-to-expand rail (48px collapsed → 208px on hover, with a 250ms leave-grace-period and a "bookmark"-style left accent tab for the active route) was removed entirely as part of the Bootstrap rebuild; the coordinator's stated rationale was that a fixed always-expanded sidebar is simpler to build and defend than a hover-driven animated rail, "per the ground-up Bootstrap rebuild."
- Composed from `SidebarSection` (an uppercase, letter-spaced group title plus its `SidebarLink` rows) — the direct replacement for the old `RailGroup`/`RailLink` pair. Each `SidebarLink` renders inside `NavLink`, resolving its query-string-aware destination via `resolveNavTo()`/`getCurrentTab()` (`src/components/navConfig.ts`).
- **Active route styling**: `nav-link d-flex align-items-center gap-2 px-3 py-2 rounded-2 mb-1`, and when active, `active bg-primary text-white` — a solid coral pill fill matching Bootstrap's own `.nav-link.active` convention, not the old soft-tint "bookmark" edge-tab treatment.
- Each row shows a leading `lucide-react` icon (`size={18}`), the label (`text-truncate`), and — for the `/tasks` link only — a task-count badge (`badge rounded-pill bg-white bg-opacity-25`).
- No logo mark and no Sign Out control inside the sidebar itself — the logo lives solely in the top navbar above it, and Sign Out lives solely in the `ProfileMenu` dropdown (also in the top navbar).
- No collapsed state exists to animate, so there is no width transition, no clipped-label leak-guard, and no per-row layout-thrash concern to manage — the entire animation-performance mechanic documented for the old hover-rail no longer applies.

### Mobile Offcanvas Panel

`.offcanvas.offcanvas-start.show` + a hand-rendered `.offcanvas-backdrop.show` (`src/components/Layout.tsx`), `280px` wide, `bg-dark text-white`, `md:hidden`. Rendered conditionally from a plain `sidebarOpen` React boolean — **not** Bootstrap's own JS offcanvas plugin — triggered by the navbar hamburger or `BottomNav`'s "More" button.

- Header: DevSched icon + wordmark, a role badge (`badge bg-white bg-opacity-25`, e.g. "Instructor"), and a close button (`.btn-close.btn-close-white`).
- Body: the same `SidebarSection`/`SidebarLink` nav rows as the desktop sidebar (rendered via the shared `navSections()` closure so the two never drift), followed by a bottom "profile" button showing the user's avatar-initials circle, display name, role subtitle, and — for students only — their enrolled course/year/section.
- Closes on backdrop click, the panel's own close button, or automatically on route change (`queueMicrotask(() => setSidebarOpen(false))` inside a `useEffect` keyed on `location.pathname`/`location.search`).

### Profile Menu

`ProfileMenu` (defined inline in `src/components/Layout.tsx`) — an avatar-chip trigger that opens `Dropdown` (`src/components/base/dropdown/dropdown.tsx`), a **hand-built compound component** (`Dropdown.Root`/`.Trigger`/`.Popover`/`.Menu`/`.Item`/`.Separator`/`.DotsButton`) that manages its own open state, outside-pointerdown-to-close, and Escape-to-close via plain `useState`/`useEffect` — it is neither React Aria's `MenuTrigger`/`Popover`/`Menu` (fully removed) nor Bootstrap's own JS dropdown plugin (deliberately simpler to reason about than coordinating `data-bs-*` attributes across a multi-piece React tree, per the component's own doc comment). The popover shows a header block with the user's name and email, then Profile / Preferences / Help (each with a `lucide-react` icon) via `Dropdown.Item`, a `Dropdown.Separator`, then Sign Out. Rendered exactly once, in the top navbar, for every breakpoint — no separate desktop/mobile variant.

### Bottom Nav (mobile)

`src/components/BottomNav.tsx`, `d-md-none fixed-bottom`, `z-index: 1040`. 4 primary role-scoped destinations (icon + label + badge where applicable, e.g. task count) chosen as the most-used per role, plus a trailing "More" button that opens the same offcanvas panel as the navbar hamburger for the remaining destinations. Active-state styling uses the `ROLE_ACCENT` helper's `softBg`/`softFg` classes (Bootstrap `bg-*`/`text-*` pairs). Deliberately excludes a notifications tab: the navbar's notification bell is a permanent, always-visible fixture at every breakpoint, so a duplicate `/notifications` destination in the dock would be redundant.

### Role-Specific Nav

Student sections:

- Main: Dashboard, My Tasks, Calendar, Projects
- Academic: My Courses, Progress, Priority Matrix, Resources

Instructor sections:

- Instructor: Dashboard, Courses, My Students, Calendar, Course Schedule

Admin sections:

- Admin: Institutional Calendar, Class Schedules, Announcements, Course Oversight, Project Oversight, Overview, Users, Audit Log

## Motion & Ambient Background

- **Ambient background** (`src/components/AmbientBackground.tsx`, `.ambient-bg`/`.ambient-blob*` in `src/index.scss`): three softly blurred gradient blobs (coral / gold / plum), mounted once at the app root (`App.tsx`, outside `<Routes>`) so they persist across navigation instead of restarting. Each blob drifts on its own independent `translate`+`scale` keyframe loop for ambient idle motion. Fixed, `z-index: -1`, `pointer-events: none`. Pure CSS animation (no framer-motion) — cheap, and frozen under `prefers-reduced-motion: reduce`. Ported 1:1 across the Bootstrap rebuild; unchanged in mechanism and markup from the pre-migration version.
- **Route transitions**: none — `<Outlet />` renders directly inside `Layout.tsx` with no crossfade or height-tween wrapper. Pages swap immediately with no animated resize, matching the reference (Supabase's dashboard) this app's nav chrome was originally benchmarked against — this was already true before the Bootstrap rebuild and remains true.
- **Tab transitions** (`src/components/TabTransition.tsx`): `framer-motion`'s `AnimatePresence`/`motion.div` crossfade+scale (0.28s, `ease: [0.2, 0, 0, 1]`) for in-page tab/view switches that don't go through the router (query-param tabs on the instructor/admin dashboards). Gated behind `useReducedMotion()`. `framer-motion` is a JS animation library orthogonal to the CSS-framework swap, so this component was untouched by the Bootstrap migration.
- **Button press feedback** (`src/index.scss`): global `.btn:active:not(:disabled):not(.disabled) { transform: scale(0.97); }` — every Bootstrap-classed button in the app (the shared `Button` component and every hand-rolled `.btn`) gets the same press affordance for free, no per-component change needed. Reduced-motion-safe.
  - **Caveat worth preserving:** this rule must declare the colour legs too — `color`, `background-color`, `border-color`, and `box-shadow` at `0.15s ease-in-out` — alongside the transform. `transition` is a shorthand, and the app rule sits *after* the Bootstrap import at equal specificity, so a bare `transition: transform …` silently replaces Bootstrap's own `$btn-transition` and makes every button in the app hard-snap its hover colour. Under `prefers-reduced-motion` the colour easing is kept and only the press scale is dropped.
- **Interaction states are defined globally, not per component.** One rule is felt everywhere and cannot drift: `.btn-link:not(.p-0):hover` gets a warm surface fill; `.navbar .btn-link` / `.offcanvas .btn-link` instead get an `rgba(255,255,255,.12)` wash, because the warm cream fill painted behind white-on-ink chrome controls made the hamburger, bell, and profile chip invisible on hover; `.bg-dark .nav-link:not(.active):hover` gives sidebar rows a hover state they previously did not have at all (their `text-white-50` is emitted with `!important`, which killed Bootstrap's own `.nav-link:hover`).
- **Hover-revealed affordances** must stay reachable without a pointer. `.calendar-add-btn` (the per-day "add task" control) is `opacity: 0` until its `.calendar-day-cell` is hovered, but is unconditionally visible under `@media (hover: none)` and on `:focus-visible` — otherwise it would be permanently invisible to touch and keyboard users, while cluttering all 35–42 month cells if left always-on for everyone.
- **Card hover lift** (`.card-interactive` in `src/index.scss`): `translateY(-2px)` + shadow growth on hover, `scale(0.99)` on press. The hover half is gated behind `@media (hover: hover) and (pointer: fine)` so a tap on touch devices never leaves a card visually "stuck" lifted — the press half stays unconditional since touch presses should still feel responsive.
- **Dropdown/Tooltip popovers**: both animate in/out (opacity + `scale(0.95→1)`/`scale(0.97→1)`, ~125-160ms `cubic-bezier(0.23,1,0.32,1)`) instead of a hard mount/unmount, staying mounted briefly past close so the exit transition has a "from" state. `Dropdown`'s `transform-origin` is derived from its `placement` prop (scales from its trigger, not center); `Tooltip` adds a ~350ms show-delay so rapid cursor pass-throughs across a row of icon buttons don't strobe.

## PWA & Offline Support

DevSched is a true installable PWA (`vite-plugin-pwa`, Workbox `generateSW` strategy). This infrastructure layer is CSS-framework-independent and was not materially affected by the Bootstrap rebuild — surfaces that render UI (banners, toasts) were re-skinned onto the new `Card`/`Button` wrappers but keep the same behavior.

- **Service worker registration** (`src/components/UpdateToast.tsx`): `registerType: 'prompt'` — the SW never swaps itself in without the user's consent. Registered via the React-idiomatic `useRegisterSW` from `virtual:pwa-register/react`; this import-based registration means `vite-plugin-pwa` does **not** emit a standalone `dist/registerSW.js` — only `manifest.webmanifest` and `sw.js` are the expected build artifacts. `onRegisteredSW` polls `registration.update()` hourly so long-lived tabs still learn about new deploys.
- **Update-available toast** (`UpdateToast.tsx`): sonner toast with a "Reload" action calling `updateServiceWorker(true)`; stays open (`duration: Infinity`) until the user acts or dismisses. A separate one-shot "ready to work offline" success toast fires the first time precaching completes.
- **Install prompt** (`src/components/InstallPrompt.tsx`) and **push opt-in banner** (`src/components/NotificationPermissionPrompt.tsx`): both are plain in-flow `Card`s inside a single shared `.pwa-banner-stack` container (`src/index.scss`, `column-reverse` flex stack so the notification banner always sits above the install banner) rendered by `App.tsx`'s `ChromeOverlays` wrapper — never mounted on `/auth*` or `/offline` (both are unauthenticated/no-chrome routes where a PWA-install or push-opt-in prompt would be premature and, on `/auth`, could otherwise cover the sign-in form's own controls at short viewport heights). The stack is `fixed`, safe-area-aware, and on mobile (`<768px`) sits above `BottomNav`'s height so it never overlaps the dock. Install intercepts `beforeinstallprompt` on Chrome/Edge/Android and replays it from the in-brand Install button so the OS mini-infobar never appears unprompted; iOS Safari never fires that event, so a UA sniff shows a static "Tap Share, then Add to Home Screen" instruction instead. Suppressed entirely in standalone/installed mode; dismissal persists via `localStorage['devsched-install-dismissed']` and is also set permanently on `appinstalled`.
- **Offline indicator** (`src/components/OfflineIndicator.tsx`, `src/hooks/useOnlineStatus.ts`): `useSyncExternalStore` hook tracking `navigator.onLine` plus `online`/`offline` window events. Renders a persistent pill (amber, `WifiOff` icon) for the entire duration the browser is offline, plus a one-shot sonner toast on each online↔offline transition. Standalone component (not wired into `Layout.tsx`) so it renders identically across every role shell.
- **Offline fallback route** (`src/pages/Offline.tsx` at `/offline`): rendered outside `Layout`/`ProtectedRoute` — no sidebar, offcanvas panel, or navbar. Workbox `navigateFallback: '/index.html'` (with `navigateFallbackDenylist: [/^\/api/]` so Supabase calls never get swallowed) serves the precached SPA shell for any offline navigation the SW can't resolve from cache. `CatchAllRedirect` (`src/App.tsx`) routes any unmatched path to `/offline` (instead of `/auth`) whenever `navigator.onLine` is false. Pages already visited stay reachable via runtime-cached routes.
- **Manifest** (`vite.config.ts`): `theme_color: '#ff5734'` (coral), `background_color: '#f7f7f5'` (canvas), `id: '/'`, `categories: ['education', 'productivity']`. Icons include a dedicated 512×512 `maskable` entry alongside the existing `any`-purpose set. `shortcuts` (My Tasks → `/tasks`, Calendar → `/calendar`, Notifications → `/notifications`) and `screenshots` (desktop `1280x800` wide, mobile `390x844` narrow) populate the native install UI.
- **iOS meta tags & splash screens** (`index.html`): `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style: black-translucent`, `apple-mobile-web-app-title`, plus dynamic `theme-color` split by `prefers-color-scheme`. Six `apple-touch-startup-image` links cover the common iPhone SE/standard/Pro/Pro Max and iPad 11"/12.9" portrait dimensions.
- **Precaching** (`vite.config.ts` Workbox `globPatterns`): extended to `woff,woff2` so the self-hosted Kodchasan font files are precached alongside JS/CSS/HTML/images — text stays in-brand even on the first offline load, not swapped to a fallback system font.

## Push Notifications

DevSched supports true Web Push (VAPID-based), delivered even when the app/tab is fully closed — not just an in-app inbox. This is a named thesis requirement (Personalized Task Management Module: "receive timely push and email notifications"; Objective 3: "automated notifications"); only the push channel is implemented so far — **email is not yet built** and should not be claimed as complete until a follow-up adds it. This is a Supabase/Edge-Function/Postgres feature area and is unaffected by the frontend CSS-framework migration.

- **Opt-in UX**: a dismissible `Card` banner (`src/components/NotificationPermissionPrompt.tsx`, mirrors `InstallPrompt.tsx`'s exact structural pattern) prompts once per browser, suppressed once permission is `granted`/`denied`, unsupported, or previously dismissed. A permanent "Push notifications" master toggle plus a per-type preference grid live in `/preferences` (`src/pages/Preferences.tsx`), sourced from `src/lib/notificationTypeMeta.ts`'s `NOTIFICATION_TYPE_META` (shared with `Notifications.tsx`/`RecentAlertsCard.tsx`).
- **Subscribe flow** (`src/hooks/usePushNotifications.ts`): `Notification.requestPermission()` → `registration.pushManager.subscribe()` with the VAPID public key (`VITE_VAPID_PUBLIC_KEY`) → writes the subscription to `push_subscriptions` (RLS: owner-only select/insert/delete) and sets `notification_settings.push_enabled = true`. Gracefully no-ops on unsupported browsers (e.g. iOS Safari outside a home-screen install) instead of throwing.
- **Delivery pipeline**: any `notifications` row insert fires a tracked `pg_net` trigger (`private.notify_push_webhook`) that POSTs to the `send-push` Edge Function with a Vault-stored shared secret header. The function resolves target user(s), gates each on `notification_settings.push_enabled` and the per-type preference, then sends via `npm:web-push`.
- **Service worker** (`public/push-sw.js`): added via Workbox's `workbox.importScripts` (not a strategy switch to `injectManifest`). `push` → `self.registration.showNotification()`; `notificationclick` → focuses an existing tab at the notification's URL or opens a new one.
- **Due-date reminders** (`private.check_due_date_reminders()`): deterministic (time-window, not predictive) — fires `task_due_soon` notifications 24h and 1h before a task's `due_date`, deduped per task+stage. Scheduled via `pg_cron` every 15 minutes.
- **Security**: `notification_settings` is its own owner-only-RLS table, not columns on `profiles` (`profiles`' SELECT policy is readable by every signed-in user). All secrets live in Supabase Vault, never hardcoded or client-bundled (only the VAPID *public* key ships to the client).

## Route Designs

### `/auth`

The auth page is a split editorial landing surface on large screens and a centered form on smaller screens, built on the Bootstrap-based base primitives (`Button`, `InputBase`, `Card`, `Pill`, `SegmentedControl`).

- Background: warm coral grid (`.auth-bg`, 3% lines at 48px spacing plus a faint radial glow) layered under the site-wide ambient background
- Desktop hero (`lg:` and up): Kodchasan bold headline "Plan smarter. Deliver on time." over the plain auth-bg canvas — no photograph; the ambient blobs are the sole background motion; hidden below `lg` (`d-none d-lg-flex`)
- Form width: max `400px`, panel radius `rounded-4` (28px, hero-panel tier), `shadow-lg`
- Form entry animation: a plain CSS `@keyframes` fade/translate-up (`.auth-form-card`, 0.4s), defined inline in the page rather than framer-motion
- Mode control: `SegmentedControl` (Bootstrap's `.btn-group`/`.btn-check` radio pattern) two-way Sign In / Register switch, full width; the whole card (including this control) flips as one unit
- 3D flip transition (unchanged mechanic): `framer-motion`'s `AnimatePresence` rotates the card ±90° on `rotateY` (`perspective: 1200`) keyed on `mode`, direction set by which control was pressed (signup → +90°, signin → −90°); falls back to a plain opacity crossfade under `useReducedMotion()`
- Demo cards: `Card` tinted `variant="coral"` (or an inline emerald override for admin, since `Card` has no built-in emerald variant), each `interactive` with a `Pill` role label and a "Click to autofill" hover hint
- Form fields: `InputBase` with a leading `lucide-react` icon; password field keeps a manually positioned show/hide toggle inside the field
- "Forgot password?" and the mode-switch footer links use `Button color="link-color"` (coral text, no chrome)
- Social login: `Button color="secondary"` with the inline multi-color Google mark, under a centered "or continue with" divider
- CTA: full-width `Button color="primary"` (coral) with a trailing arrow icon and a built-in loading spinner
- Post-signup onboarding (Student ID collection step) reuses the same `rounded-4 border shadow-lg` card shell as a non-flipping panel

### `/auth/forgot-password`

Standalone public route (not behind `ProtectedRoute`, `src/pages/ForgotPassword.tsx`) that reuses the `/auth` portal's hero/card shell and owns the full email → `resetPasswordForEmail` → confirmation flow.

- Same split hero / centered-form layout, `auth-bg`, and `.auth-form-card` entry animation as `/auth`
- Static (non-flipping) `rounded-4` panel — no mode switch, just a `Button color="link-color"` "Back to Sign In" link, headline, and a single `InputBase` email field
- Submit: full-width `Button color="primary"` with a mail icon and loading state
- Confirmation state swaps the form for a centered emerald icon badge, "Check your inbox" message with the submitted email echoed back, and a "Back to Sign In" action

### `/offline`

Branded PWA fallback page (`src/pages/Offline.tsx`) rendered outside `Layout`/`ProtectedRoute` — no sidebar, offcanvas panel, or top navbar. Served by Workbox for any navigation the service worker can't resolve while offline.

- Centered single-column layout on the canvas background: DevSched icon mark, then a `Card` panel
- `Card` contains an amber `WifiOff` icon roundel, "You're offline" heading, and calm copy noting already-visited pages stay available
- Full-width `Button color="primary"` "Try Again" reloads the page

### Student `/dashboard`

Dashboard is a dense academic overview.

- Greeting header with date and `New Task` button
- Four stat cards in a responsive grid (2-up mobile, 4-up desktop)
- Middle row: Today's Tasks and compact month calendar
- Bottom row: schedule timeline, real group project progress, recent alerts
- Group Project Progress lists the student's actual project memberships, task completion, and links to the native Project Workspace
- Recent Alerts card surfaces institutional announcements and deadline warnings

### Student `/tasks`

Tasks is a kanban board for personal, course, and project work assigned to the signed-in user.

- Header row: `Input` search field, a `SegmentedControl` context filter (All + each distinct task context), and a primary `Button` (`Add Task`) opening the composer modal
- Composer modal: `Input` (title), `Textarea` (description), `Select`/`SelectItem` (status, priority), and a native `<input type="date">` (due date)
- Board renders four drag-and-drop columns (To Do/In Progress/Under Review/Completed) as `Card`s; each card shows title, description, a priority `Pill`, relative due date, and a context badge (course/project/personal)
- Cards assigned by an instructor (not owned by the signed-in user) render non-draggable with a "view only" hint
- Empty columns use dashed-border panels with calm copy ("No tasks here")

### Student `/calendar`

Calendar is the shared `AcademicCalendar` frontend (`src/components/AcademicCalendar.tsx`), rendered standalone (`embedded={false}`) for the student role; the same component powers the Instructor and Admin calendar tabs.

- Header: `SegmentedControl` (Day/Week/Month) view switch plus a primary `Button` (`Add Event`, `Add Class` for instructors) opening the event composer modal
- Month/Week/Day views render date chips per event/task, color-coded by type (class/exam/deadline/thesis/institutional), with drag-to-reschedule for the user's own tasks
- Sidebar `Card` shows an Event Legend (color dot + label per event type)
- Add Event modal: `Input` (title/location), `Textarea` (description), `Select` (event type), native `<input type="date">`/`<input type="time">` fields
- Day cells double as drop targets and quick-add triggers for personal tasks

### Student `/projects`

Projects is the collaborative project catalog — the list view that links into the native Project Workspace.

- Header: role-accent icon roundel + title/subtitle, a `SegmentedControl` (Active/Archived) view switch, and a primary `Button` (`New Project`)
- Project `Card`s show name/description, a status `Pill` (`success`/`warning`/`error` dot for On Track/At Risk/Delayed), type/course/archived `Pill`s (`purple` Individual vs `coral` Group), a `ProgressBar`, task/member stat tiles, an `AvatarStack` of members, next-due-date label, and an `Open Workspace` link to `/projects/:projectId`
- Empty state (per view): dashed-border panel with calm copy ("No active/archived projects")
- New Project modal: `Input` (name), `Select`/`SelectItem` (course section, project type), Cancel (secondary) / Create Project (primary) `Button`s

### `/projects/:projectId`

Project Workspace is the native Monday-inspired collaboration surface.

- Header starts with `Back to projects`, `Native Project Workspace`, title, owner, due date, and status pill
- Stat strip shows progress percentage, task count, and member count
- Main board uses four kanban columns: Backlog, Doing, Review, Done
- Task cards show title, priority pill, description, due date (native `<input type="date">` when editable), assignee, and status select for allowed users
- Instructor/Group Leader actions: `Add Task`, `Invite`, and Group Leader or Member role selection
- Student actions: move assigned/group tasks and `Post Comment`
- Right-side/secondary panels show Project Comments, Team Workload, and Activity Feed
- Empty columns use terse `No cards` copy inside dashed panels

### Student `/courses`

Courses is a simple academic card catalog.

- Summary header: course count, total credits, semester
- Course cards show code, enrolled count, section title, instructor, and `Open Workspace`
- Layout uses repeating bordered panels with compact metadata rows

### `/courses/:courseId`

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

### Student `/progress`

Progress is a task-completion dashboard that degrades to a calm empty state when the student has no tasks yet.

- Header: "Track your task completion and workload progress"
- Empty state (zero tasks): dashed-border `Card` with a muted chart icon, "No tasks yet" title, and copy pointing to the next action — create a task from My Tasks, a course assignment, or a project
- With data: four stat `Card` metrics (Completion Rate, In Progress, Pending, Events), a Task Status Overview card with a segmented completion bar plus `Pill` legend, and a Workload Breakdown card listing each task context (Personal/Course/Project) with a `ProgressBar`
- Uses the same shell/card spacing as dashboard routes

### Student `/priority-matrix`

Priority Matrix is an Eisenhower board.

- Intro formula panel explains scoring weights: deadline 40%, grade weight 35%, effort 25%
- Course filter chips sit above the quadrants
- Four quadrant panels: Do First, Schedule, Delegate, Eliminate
- Axes labels communicate urgency/importance instead of decorative numbering
- Supporting legend and scoring formula panels use compact explanatory cards

### Student `/resources`

Resources is a private file-upload surface backed directly by Supabase Storage — it does not include a task-linking area or a curated tools/documentation library; those are out of scope for the current data model.

- Dashed-border `Card` upload dropzone with a coral-tinted icon roundel, drag-free click-to-browse button, and privacy note ("stored privately in your own space")
- Uploaded Files section header carries a neutral `Pill` file-count badge
- Loading state uses `ListSkeleton`; empty state is a dashed-border `Card` with calm copy ("No files uploaded yet")
- Each uploaded file renders as an interactive `Card` (open/delete icon actions) tagged with a data-driven category `Pill` (Document/Image/Archive/Data/File) derived from the file's stored MIME type, plus formatted size

### Student `/notifications`

Notifications is a tabbed inbox.

- Header shows a coral `Pill` unread-count badge next to the title, plus a `Button` (`color="tertiary"`) "Mark All Read" action when unread items exist
- Filter tabs use the `SegmentedControl` primitive: All, Deadlines, Collaborative, System, Institutional, Read
- Each notification is an interactive `Card` (clickable only while unread, marks read on click) with a type-colored icon roundel and a matching decorative/semantic `Pill` naming the notification type
- Empty/loading state is a dashed-border `Card` with calm, filter-aware copy (e.g. "No notifications in Deadlines")

### Student `/profile`

Profile is a settings form plus account summary, built on the shared base component layer.

- Amber incomplete-profile warning banner lists exactly which required fields are missing; still gates on the same `emptyFields`/`isIncomplete` logic as before, unchanged.
- Profile card (`Card` primitive) shows a coral gradient banner behind a circular `Avatar` (initials fallback, `size="2xl"`) filled with the signed-in user's `ROLE_ACCENT` solid color and a white ring border, so the same page renders correctly for all three roles.
- Role badge is a `Pill` (`coral` for student, `gold` for instructor, `success`/emerald for admin, uppercase) next to the account email.
- Personal Information card uses `Input` (leading icon, label, hint) for Full Name/Email(disabled)/Department/Student ID, and `Select`/`SelectItem` for Year Level and the admin-managed (disabled) Section field.
- Academic Summary renders the same read-only role/course/year/section/member-since/status tiles inside a `Card`.
- Change Password and Account Settings (Preferences/Help quick links) keep their original Supabase `auth.updateUser` flow and copy, on `Card` + `Input` + `Button` (`color="secondary"`).
- Danger Zone keeps its own rose-tinted panel (Bootstrap `border-danger-subtle bg-danger-subtle`, not a `Card` variant — no destructive tint exists in the shared variant set) with a `Button color="secondary-destructive"` Delete Account action.

### Student `/preferences`

Preferences is a compact settings list, built on the shared base `Toggle` component.

- Rows combine an accent-tinted icon chip, title, explanatory text, and the base `Toggle` (`src/components/base/toggle/toggle.tsx`, Bootstrap `.form-check.form-switch`).
- `loadSettings`/`persistSettings` (`preferencesStorage.ts`) and the dark-mode side effect are untouched in shape, but the side effect itself now sets Bootstrap's `data-bs-theme` attribute (`document.documentElement.setAttribute('data-bs-theme', isDark ? 'dark' : 'light')`) instead of toggling a `.dark` class.
- Copy is plain and direct: currently just Dark Mode, following the same `Setting[]` shape so more rows drop in without markup changes.

### Student `/help`

Help is an FAQ and shortcut reference, built on the shared `Accordion` component.

- FAQ list uses `Accordion`/`Accordion.Item` (`src/components/base/accordion/accordion.tsx`) instead of the old hand-rolled `openIndex` state + `▼` glyph — each row is Bootstrap's `.accordion-item`/`.accordion-button`/`.accordion-collapse` markup, but expand/collapse state is tracked with a plain `useState` per item rather than Bootstrap's own JS collapse plugin (simpler to reason about for a handful of independent rows).
- Keyboard shortcuts render as compact bordered rows (`rounded-2 border`) with the key combo in a `Pill` (`color="neutral"`, monospace) instead of a bare `<kbd>` tag.
- Uses calm documentation tone rather than marketing copy.

## Instructor Frontends

The instructor role keeps the same shell but swaps the sidebar identity and route set. Instructor-specific chrome (stat-card accent numbers, icon roundels, status highlights) uses the dedicated gold decorative color (`.text-gold`/`.bg-gold` / `var(--color-gold)`) instead of the student coral; primary action buttons stay the universal coral per the shared Buttons spec. Unlike the pre-Bootstrap rail, the desktop sidebar carries no persistent role badge next to the logo — role identity now surfaces via the navbar's `ProfileMenu` (name + uppercase role subtitle) and, on mobile, the offcanvas panel's header badge and footer profile button.

`/instructor-dashboard?tab=…` tabs (`src/pages/InstructorDashboard.tsx`):

- `dashboard` — `DashboardTab.tsx`
- `students` — `StudentsTab.tsx`
- `calendar` — `CalendarTab.tsx`, a thin wrapper reusing the shared Academic Calendar frontend, unchanged
- `schedule` — `ScheduleTab.tsx`

There is no separate `assignments` or `projects` tab. Both `tab=assignments` and `tab=projects` render the same `CourseScopedWorkNotice` (defined inline in `InstructorDashboard.tsx`) — a single gold-accented `Card` explaining that coursework and group projects now live inside each course's native Workspace, with a coral `Button` linking to `/courses` (the same course catalog students use).

Observed design notes:

- Dashboard (`DashboardTab.tsx`) opens with a greeting header (`Good morning/afternoon/evening, {name}` + date) and `View Calendar` / `Export Report` / `Open Courses` actions, four gold-accented stat `Card`s (Total Students/Active Tasks/Institutional Events/Sections), a rose-tinted deadline-bottleneck banner when one is detected, then a 3-up row of `WorkloadHeatmap`, `GroupProjectsOverview`, and `RecentAlertsCard`, followed by `StudentTableOverview`.
- `WorkloadHeatmap` is a `Card`-wrapped month grid; cell intensity escalates gold → amber → coral with density, rose is reserved for detected same-day bottlenecks.
- `GroupProjectsOverview` is a `Card`-wrapped list of the 5 most recent group projects (no filter tabs — this compact dashboard panel is not the full project catalog); each row shows a status `Pill` (success/warning/error for On Track/At Risk/Delayed) and a `ProgressBar`.
- My Students (`StudentsTab.tsx`) is a roster search/filter surface: an `Input` search field plus a dynamic `SegmentedControl` filter row (`All Sections` + each section the instructor handles), three stat `Card`s (Total Students — coral icon roundel; Needs Attention — amber; Handled Sections — gold), and a single `Card`-wrapped, sortable `@tanstack/react-table`-driven roster table (Student/Email/Section/Status columns) with `Pill` status badges (`success` Active / `warning` N overdue) and an Export CSV action in the card header.
- Courses uses the same course card catalog and opens the native Course Workspace.
- Course Schedule (`ScheduleTab.tsx`) header row: tertiary `Button` (`This Week`, refresh) + gold `Pill` week label (`Week · Mon–Fri`), plus a primary coral `Button` (`Add Schedule`) linking to `/calendar`. Below: a two-column grid — a `Card`-wrapped `Weekly Class Schedule` panel (Mon–Fri sections, gold uppercase day labels, each class row showing time/room/section with a gold `Pill`) spans 2 columns; a sidebar stacks an `Upcoming Deadlines` `Card` (amber date labels, warning `Pill` count badge, `View` links to `/calendar`) and a `Quick Actions` `Card` (tertiary `Button` list: Schedule Make-up Class, View Full Calendar, Export Schedule/.ics). Empty per-day/per-panel states use dashed-border panels with calm copy (`No classes scheduled`, `No upcoming deadlines`).
- Instructor calendar route reuses the main Academic Calendar frontend, unchanged.

## Admin Frontends

The admin role uses the same shell, with emerald as the identity accent (active-route pill, tab-title icon, identity accents throughout). Admin tabs are managed through `admin-dashboard?tab=...`; the tab-title row in `AdminDashboard.tsx` shows the current tab's icon (emerald) and label.

Observed admin tabs:

- Institutional Calendar (`calendar`)
- Class Schedules (`schedule`)
- Announcements (`announcements`)
- Course Oversight (`courses`)
- Project Oversight (`projects`)
- Overview (`overview`)
- Users (`users`)
- Audit Log (`audit`)

### Admin Calendar

Reuses the shared `AcademicCalendar` frontend inside the admin shell (`admin/CalendarTab.tsx` is a thin wrapper, unchanged). The page context changes to "Admin Panel" and "BISU Calape Campus".

- Day view event cards expose visible delete buttons for admins.
- Month view keeps compact event chips and calendar-first scanning.

### Admin Class Schedules

Bulk upload workflow (`admin/ScheduleTab.tsx`), built on `Card`/`Button`/`Pill`.

- Bulk Schedule Upload `Card` with a dashed-border dropzone, coral upload icon roundel, `Pill` format chip (CSV), `Button` (primary) for "Choose CSV File to Upload", "Download Template" as a tertiary `Button`
- Import result banner shows imported/skipped counts with emerald/amber icon per outcome
- Recently Added Events `Card` lists imported events with a dashed empty state

### Admin Announcements

Broadcast workflow (`admin/AnnouncementsTab.tsx`), built on `Card`/`Button`/`Pill`/`Input`/`Textarea`/`Select`.

- Header: "Push notifications, alerts, and holiday announcements to users" + "New Announcement" primary `Button`
- Quick-compose row: 4 interactive `Card`s (Emergency Alert/Holiday Notice/Schedule Change/General Notice), each tinted to its semantic `Pill` color (error/success/warning/info) and opening the composer pre-set to that type
- Broadcast History `Card`: rows show an icon roundel, title + type `Pill`, message preview, audience + timestamp + a "Sent" success `Pill`; dashed empty state when no broadcasts exist yet
- New Announcement modal: type selector grid, `Input` (Title), `Textarea` (Message), `Select` (Audience: All Users/Students Only/Instructors Only), Cancel (tertiary) / Send Now (primary) `Button`s
- Confirm-broadcast modal echoes the recipient count and flags emergency alerts with a rose warning line before the final Send Broadcast action

### Admin Course Oversight

Administrative visibility into course workspace health (`admin/CoursesOversightTab.tsx`), built on `Card`/`Pill`/`Input`/`Select`/`Button`.

- Four stat `Card`s: Courses, Enrollments, Assignments, Submissions
- "Add Official Course Section" `Card` form: `Input`/`Select` fields, primary `Button` submit
- Course `Card`s show title, meta `Pill`s (code/year/section/source/class-code/instructor), inline edit form (`Input`/`Select` fields + "Save Official Details" `Button`), mini stat tiles (students/assignments/posts/materials), a summary line (open assignments/graded ratio/next due date), and a Roster sub-panel with a `Select`-driven enroll flow and a removable student list
- Each card includes `Open Workspace` to inspect the actual course stream, materials, assignments, submissions, and roster
- Empty state is a dashed `Card`: "No courses found."

### Admin Project Oversight

Administrative visibility into collaborative project health (`admin/ProjectsOversightTab.tsx`), built on `Card`/`Pill`/`ProgressBar`.

- Four stat `Card`s: Projects, Members, Tasks, Done
- Project `Card`s show owner/status, meta `Pill`s (course/type/year/section — type `Pill` distinguishes Individual=purple vs Group=coral), description, a `ProgressBar` (completion % + "Next due" label), and mini stat tiles (members/tasks/comments/updates)
- Each card includes `Open Workspace` to inspect the real project board, workload, comments, and activity
- Progress bars use the coral brand accent, matching dashboard completion indicators elsewhere

### Admin Overview

Institutional metrics dashboard (`admin/OverviewTab.tsx`), built on `Card`.

- Four stat `Card`s: Registered Users, Events Published, Tasks Created, Active Students — the latter three are `interactive` and jump to their related tab (Events→Calendar, Tasks→Schedule, Active Students→Courses) via the `switchTab` prop
- Quick Actions: 3 interactive `Card`s (Add Calendar Event/Send Announcement/Upload Schedule) with a gradient icon roundel, each calling `switchTab`
- System Status `Card` with labeled status rows (PWA Service Worker/Database/Notification Queue) — a status dot (emerald when healthy, muted otherwise) plus the live value; the PWA Service Worker check reads real `navigator.serviceWorker` state (legitimately shows "Not detected" outside a production build)

### Admin Users

User directory table (`admin/UsersTab.tsx`), built on `Card`/`Input`/`Button`; table itself uses `@tanstack/react-table` + the shared `Table` primitive.

- Stat `Card`s summarize Total Users, Students, Instructors, Admins
- User Directory `Card`: `Input` search (leading search icon), "Export CSV" tertiary `Button`, sortable `Table` (Name/Email/Role/Department), role values as `Pill`s
- Pagination footer with Prev/Next icon buttons and a page-count label

### Admin Audit Log

Security/event monitoring surface (`admin/AuditLogsTab.tsx`), built on `Card`/`Input`/`SegmentedControl`.

- Filter row: `SegmentedControl` (pill variant — All Events/Login/Logout/Failed Login/Suspicious Login) + `Input` search (by email)
- Stat `Card`s: Total Events, Logins, Logouts, Alerts
- Most Recent 100 Events `Card`: skeleton loading rows, dashed empty state, sortable `Table` (Event/User/Details/Time) with a Prev/Next pagination footer matching Users

## Responsive Behavior

Captured mobile width: 390px.

- Sidebar becomes an offcanvas drawer controlled by a hamburger button.
- Main content becomes single-column.
- Auth page hides the desktop hero and centers the 400px form within mobile padding.
- Dense boards and tables remain vertically stacked; kanban columns scroll horizontally where needed.
- Stat card grids collapse from a 4-up grid to 2-up.

## Deep Links Observed

- `/instructor-dashboard?tab=dashboard`
- `/instructor-dashboard?tab=students`
- `/instructor-dashboard?tab=assignments`
- `/instructor-dashboard?tab=projects`
- `/instructor-dashboard?tab=schedule`
- `/admin-dashboard?tab=calendar`
- `/admin-dashboard?tab=schedule`
- `/admin-dashboard?tab=announcements`
- `/admin-dashboard?tab=courses`
- `/admin-dashboard?tab=projects`
- `/admin-dashboard?tab=overview`
- `/admin-dashboard?tab=users`
- `/admin-dashboard?tab=audit`
