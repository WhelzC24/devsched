# DevSched Design System

Target design specification for the running Vite app. Supersedes the v3 "CampusKit" (BISU institutional) system.

Captured surfaces: `/auth`, student routes, native course/project workspaces, instructor dashboard tabs, admin dashboard tabs, admin oversight tabs, and a 390px mobile viewport.

> **Migration status**: the foundation (tokens, typography, base components, app shell/navigation, PWA hardening) is rebuilt. Individual route sections below are being rewritten screen-by-screen as each one migrates off the old CampusKit component markup onto the new base primitives; a route not yet migrated still automatically inherits the new colors/type/radius via shared tokens, but its layout/component structure reflects its most recent rebuild pass.

## Visual Identity

DevSched uses a **Learnify**-inspired interface, adapted from Ronas IT's "Education Website Courses" concept (Dribbble): a warm, playful, high-energy system built for an approachable academic scheduling product rather than a formal institutional portal. An off-white canvas, a near-black icon rail, and a coral/purple/yellow brand trio replace the previous maroon-and-gold CampusKit identity; heavily rounded cards, pills, and avatar clusters replace CampusKit's crisp bordered panels.

The signature look is the combination of a warm off-white canvas (`#f7f7f5`), coral (`#ff5734`) as the primary action color, purple (`#be94f5`) and yellow (`#fccc42`) as secondary/tertiary decorative accents, a single rounded geometric sans (Kodchasan) for both display and body copy, and heavily rounded geometry throughout (20–28px card radii, fully pill-shaped chips/avatars/buttons).

### Component sourcing

Per project policy, new UI is sourced from prebuilt libraries before hand-coding:

1. **Untitled UI** (`src/components/{base,application,foundations,shared-assets}`, installed via `npx untitledui@latest add <component>`) — the sole component library. Sidebar/nav, forms (Input/Textarea/Select/date-picker), tables (driven by `@tanstack/react-table`'s headless row model), badges/pills, avatars, empty states, buttons, tabs, accordion. Free-tier components only unless a PRO license is added. **MUI (Material UI + MUI X) has been removed entirely** — its Material Design chrome could not be reskinned to the new heavily-rounded, playful geometry without fighting the library; `DataGrid` and `DatePicker` usages were migrated to TanStack Table and Untitled UI's own date-picker respectively.
2. **Hand-coded** — only where no library component fits: academic calendar drag-to-reschedule (`@dnd-kit/core`), kanban board, priority matrix quadrants, and the Learnify-specific card/button/badge utility classes below (`glass-card`, `stat-card`, `.btn-*`, `.tag-pill`) that are the connective tissue between Untitled UI and Tailwind.

Untitled UI's `--color-brand-*` scale in `src/styles/theme.css` is remapped to the coral brand color so its components match this palette without per-component overrides. `--color-primary`/`--color-secondary` (DevSched's own shadcn-compat tokens in `src/index.css`, unused by any hand-authored page) are tuned to neutral surface/text values rather than brand colors specifically because dozens of Untitled UI's copy-pasted files consume the bare `bg-primary`/`text-secondary` Tailwind utilities expecting a neutral white surface and a legible mid-gray text tone — not the brand accent color a shadcn convention would normally assign there. Do not repurpose these two tokens for brand-color use without re-auditing that collision.

## Core Tokens

### Light Palette

| Token | Hex | Use |
| --- | --- | --- |
| Canvas | `#f7f7f5` | App background |
| Surface | `#ffffff` | Cards, sidebar off-canvas panel, modal panels |
| Surface warm | `#efeee9` | Tabs, hover fills, muted controls |
| Ink (invariant) | `#151313` | Icon rail / sidebar background in BOTH light and dark theme — always dark, never flips |
| Border cream | `#e9e4da` | Primary dividers and panel borders |
| Border warm | `#d8cfbd` | Stronger input/table borders |
| Deep 50 | `#151313` | Headings, strong labels |
| Deep 100 | `#221f1a` | Emphasized body text |
| Deep 200 | `#362f28` | Primary body text |
| Deep 300 | `#5c554b` | Secondary text, nav links |
| Deep 400 | `#766c5f` | Muted text, section labels |
| Accent (Coral) | `#ff5734` | Primary actions, nav highlights, focus rings |
| Accent light | `#ff8f73` | Soft icon tint, hover |
| Accent dark | `#c23417` | Readable text-on-light, pressed/active state |
| Purple | `#be94f5` | Secondary accent — decorative category color, icon tints |
| Purple dark | `#7c3fd9` | Purple text on light surfaces |
| Gold (tertiary yellow) | `#fccc42` | Tertiary accent — highlights, callouts, decorative category color |
| Gold dark | `#8a6608` | Gold text on light surfaces |
| Navy (decorative plum) | `#6b4fa0` | Third ambient-background tint only |
| Rose | `#e5484d` | Errors, critical alerts, destructive actions, failed/withdrawn |
| Rose dark | `#c22a3e` | Error text on light surfaces |
| Amber | `#e8920a` | Warnings, deadline approaching |
| Amber dark | `#96590a` | Warning/deadline text on light surfaces |
| Emerald | `#1f9d55` | Success, pass, enrollment confirmed, published/live states |
| Emerald dark | `#15803d` | Success text on light surfaces |
| Cyan (Info) | `#3b7cf6` | Announcements, updates, informational links |

### Dark Palette

Dark mode exists through `.dark` overrides — "Ink Night". The icon rail's `--color-ink` background stays fixed at `#151313` in both modes (it's already the darkest tone), while the rest of the app shifts from off-white to a dark, warm-neutral scheme.

| Token | Hex | Use |
| --- | --- | --- |
| Canvas | `#151313` | Dark page background |
| Surface | `#221f1a` | Dark cards/off-canvas panel |
| Surface warm | `#2a2724` | Dark controls and hover fills |
| Border | `#2a2724` / `#3a352e` | Dark primary/stronger borders |
| Foreground | `#cbc2b3` | Dark body text |
| Accent | `#ff7a5c` | Dark primary action (lightened coral for contrast) |
| Purple | `#cdb0f8` | Dark purple accent |
| Gold | `#fdd873` | Dark tertiary accent |
| Rose | `#ff8992` | Dark error/critical labels |
| Amber | `#ffc94d` | Dark warning/deadline labels |
| Emerald | `#5ee08a` | Dark success/live labels |

## Typography

| Role | Typeface | Treatment |
| --- | --- | --- |
| Display | `"Kodchasan", ui-sans-serif, system-ui, -apple-system, sans-serif` | Auth headlines, page titles, editorial emphasis — rounded geometric sans, bold weight |
| Body | `"Kodchasan", ui-sans-serif, system-ui, -apple-system, sans-serif` | Shell, tables, forms, cards — same face as Display, regular/medium weight |
| Mono | `"Source Code Pro", ui-monospace, "JetBrains Mono", Menlo, monospace` | Course codes, IDs, demo credentials, technical values |

Kodchasan is self-hosted via `@fontsource/kodchasan` (weights 400/500/600/700 imported in `src/main.tsx`, immediately after `./index.css`) rather than loaded from the Google Fonts CDN — a live external font request breaks the app-shell-first / offline-first PWA guarantee, and Workbox precaches the woff2 files alongside the app shell so cached PWA access keeps the typeface offline. Use at most two weights per screen (regular + semibold), Kodchasan bold for display text.

Typography is compact and functional. Most app surfaces use `text-xs` and `text-sm`, with larger numbers in stat cards. Section labels are uppercase with generous tracking: `text-[11px] font-semibold uppercase tracking-[0.12em]`.

## Layout

| Region | Dimensions / Style |
| --- | --- |
| Top bar (desktop) | `fixed inset-x-0 top-0 z-40`, `h-14`, `hidden md:flex`, invariant `bg-ink`; logo+wordmark (left), notification bell + profile avatar/dropdown (right) — spans the full viewport width above both the icon rail and the content |
| Icon rail (desktop) | `fixed left-0 top-14 bottom-0`, hover-expands `48px → 208px` (matches Supabase dashboard's measured sidebar exactly), invariant `bg-ink` (`#151313`) in both light and dark theme, icon-only with hover/focus tooltips while collapsed |
| Off-canvas panel (mobile only) | `280px` full-screen drawer, `left-0` when open, `bg-ink`, closed state fully clears the viewport via `-translate-x-full`; triggered by the header hamburger or the bottom nav's "More" button |
| Bottom nav (mobile only) | Fixed bottom bar, `md:hidden`, 4 primary role-scoped destinations (icon+label+badge) plus a "More" button opening the off-canvas panel for the remaining destinations — no dedicated notifications tab, since the header's notification bell is already always visible on mobile |
| Per-page header (mobile) | `px-4 py-3`, `bg-canvas/90`, backdrop blur; hamburger + page title render at every breakpoint, but the notification bell and profile avatar are wrapped `md:hidden` — desktop gets both exclusively from the top bar instead, so neither is ever duplicated on screen |
| Main content | `px-4 py-5 md:px-8 md:py-6`, vertical scroll, `md:ml-12 md:mt-14` reserves space for the fixed rail and top bar, `pb-24` on mobile to clear the fixed bottom nav |
| Footer | Small bordered panel, centered thesis/campus line |

Desktop composition:

```text
┌──────────────────────────────────────────────────────────────────┐
│ Top bar: logo · · · · · · · · · · · · · · · · bell + avatar       │
├────┬─────────────────────────────────────────────────────────────┤
│icon│ Route content: cards, boards, tables                         │
│rail│ (hover-expands 48px → 208px, overlays content, doesn't        │
│48px│  reflow it)                                                  │
└────┴─────────────────────────────────────────────────────────────┘
```

Mobile composition:

```text
┌──────────────────────────┐
│ Top bar + hamburger      │
├──────────────────────────┤
│ Single-column content    │
│ (drawer overlays on open)│
├──────────────────────────┤
│ Bottom nav (4 + More)    │
└──────────────────────────┘
```

## Shared Components

### Cards

`Card` (`src/components/base/card/card.tsx`) is the dominant panel primitive, replacing the old `glass-card` class as the primary pattern for new work (`glass-card` itself is kept, restyled to the new radius/color scale, for markup that hasn't migrated yet).

- Background: `bg-surface` (white / dark-surface), or a tinted variant (`bg-accent/8`, `bg-purple/8`, `bg-gold/8` with matching border) for category/course-color cards matching the reference's colored course cards
- Border: `border-border-cream`
- Radius: `rounded-lg` (20px)
- `interactive` prop adds hover lift/shadow and, when paired with `onClick`, becomes a real keyboard target (role=button, focus-visible ring, Enter/Space triggers)

`stat-card` is used for dashboard metrics — padding `16px 20px`, hover lift, `text-2xl font-bold` number in `text-deep-50`, small muted label with optional sublabel.

### Elevation

- Cards rest with a flat `1px` border and a soft shadow; hover promotes to a stronger shadow
- Active/selected surfaces use a coral or role-accent (gold for instructor, emerald for admin) rounded pill/indicator, not a left-border accent bar
- Primary buttons emit a coral glow on hover (`hover:shadow-[...var(--color-bg-brand-solid)]`)
- Modals use a strong shadow with backdrop blur
- Focus rings: coral ring at low opacity around interactive elements

### Border Radius

Heavily rounded, playful geometry — never mix tiers:

- `8px` (`radius-sm`): inline code, small badges, tags
- `12px` (`radius-md`): buttons, inputs, selects, dropdowns, small controls
- `20px` (`radius-lg`): cards, panels, kanban columns
- `28px` (`radius-xl`): modals, feature panels, hero cards
- `9999px` (`radius-pill`/`radius-full`): avatars, chips, pills, progress bars, toggles, status badges — used far more liberally than the old CampusKit scale; err toward more rounded

## Buttons

- Base: inline-flex, radius `12px` (`rounded-md`), `font-semibold`, active `scale(0.97)`
- Primary: coral fill (`bg-accent`) with `text-primary-foreground` (invariant `#151313` ink — verified ≥5.3:1 contrast against coral/gold/emerald in both themes, beats plain white which fails as low as 1.68:1); hover adds a coral glow shadow
- Secondary: white/dark-surface fill, coral text, coral border
- Ghost/tertiary: transparent fill, coral text; hover fills `bg-accent/8`
- Role accent pills (nav active-state, badges) follow `ROLE_ACCENT` in `src/components/navConfig.ts`: student=coral, instructor=gold, admin=emerald, all paired with the same invariant `text-primary-foreground` ink text

### Inputs

- Background: `bg-surface` in light mode, dark surface in dark mode (Untitled UI `Input`/`Textarea`/`Select` in `src/components/base/{input,textarea,select}`)
- Border: `border-border-warm` default, coral border + ring on focus (`border-accent`, `ring-accent/30`)
- Radius: `12px` (`rounded-md`)
- Error: rose border with rose-tinted fill

### Tags, Badges, Pills

- Pill shape (fully rounded), uppercase labels for status chips, sentence case for decorative tags
- `Pill` (`src/components/base/badges/pill.tsx`): decorative coral/purple/gold category variants plus semantic success/warning/error/info variants, optional leading dot indicator, optional dismissible chip
- Role badges use accent/gold/emerald translucent backgrounds matching `ROLE_ACCENT`
- Status chips follow: Enrolled (emerald), Pending (amber), Dropped (rose), Waitlisted (cyan)

### Tables

- Dense admin/instructor grids (audit log, user directory, roster overviews) use `@tanstack/react-table`'s headless row model (sorting, pagination) driving the restyled Untitled UI `src/components/application/table/table.tsx` markup — MUI X `DataGrid` has been fully removed
- Header cells: uppercase, muted, sortable via chevron indicator
- Body cells: secondary text, `bg-surface` rows
- Loading state: skeleton bars; empty state: dashed-border panel with calm, specific copy (e.g. "No students found")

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

### Top Bar (desktop)

`fixed inset-x-0 top-0 z-40`, `hidden md:flex`, `h-14`, invariant `bg-ink`. Spans the full viewport width, sitting above both the icon rail and the main content — stays constant regardless of the rail's collapsed/expanded state (matching the reference: Supabase's own dashboard keeps one persistent top bar while its left rail collapses/expands independently beneath it). Contains the "DevSched" logo + wordmark (left, navigates home) and, on the right, the Notifications bell (`NotificationsButton` with a `dark` variant) plus the profile avatar/dropdown (`ProfileMenu` with a `dark` variant) — mirroring Supabase's own top-right cluster. Desktop-only; mobile keeps its existing per-page header with light-themed instances of both (`NotificationsButton`/`ProfileMenu` without the `dark` variant), so neither is ever duplicated on screen at any one breakpoint.

### Icon Rail (desktop)

The icon rail is the most persistent brand anchor, replacing the old wide labeled sidebar. It expands in place on hover rather than opening a separate flyout.

- `fixed left-0`, spanning from below the top bar (`top-14`) to the bottom of the viewport, invariant `bg-ink` (`#151313`) in both light and dark theme — it does not flip with the app's own light/dark toggle. Positioned outside normal document flow so its hover-expand overlays the page instead of reflowing it; the main content area reserves a permanent `md:ml-12 md:mt-14` regardless of hover state (offset for both the rail's collapsed width and the top bar's height).
- Collapsed: `48px` (`w-12`) wide, icon-only, grouped by section (e.g. student: Main/Academic) with hairline dividers between groups. Each icon has an `aria-label` plus a CSS group-hover/group-focus-visible tooltip (no extra dependency). Row buttons are `32px` (`h-8 w-8`) with `20px` (`h-5 w-5`) icons — measured to match Supabase dashboard's own collapsed sidebar exactly (`w-12` shell, `32×32` buttons, `20×20` icons), which runs noticeably narrower than this rail's original `76px`/`44px` sizing.
- Spacing: rail shell `py-2` (8px top/bottom), row list `px-2` (8px each side, matching Supabase's 8px inset around the same 32px buttons) with no extra vertical padding of its own; rows are spaced with a `gap-1` (4px) flex gap, and a group-boundary divider adds `my-1` (4px top/bottom margin) on top of that gap for a ~17px total break between groups — all measured off Supabase's own row/divider spacing rather than guessed. Previously the rail carried a much heavier `py-4` shell inset plus its own `py-1` row-list padding (~24px before the first icon vs. Supabase's ~8px equivalent), which read as visibly over-padded next to the reference. Expanded-state rows use `gap-0.5` (2px) between the fixed 32px icon column and the label — because the icon column is wider than the icon glyph itself (centered 20px icon in a 32px box, a deliberate leftover from the fixed-width-clipped-by-ancestor animation technique below), a naive `gap-3` (12px) stacked on top of that box slop produced an 18px visual gap between icon and label vs. Supabase's measured 8px; `gap-0.5` cancels the box slop back down to the same 8px.
- **Hover-to-expand** (`src/components/Layout.tsx`, `handleRailHoverEnter`/`handleRailHoverLeave`): hovering anywhere on the rail widens it to `208px` (`w-52`) immediately, revealing each icon's label and the section title text above each group — also matched to Supabase's measured hover-expanded width (`--sidebar-width: 13rem`). Leaving the rail schedules a collapse after a 250ms grace period (cancelled if the cursor re-enters in time), so briefly crossing a gap or moving within the rail never causes a flicker. No dedicated click trigger — hover is the only way to expand it on desktop; mobile is unaffected (uses the separate hamburger/BottomNav "More" triggers into the off-canvas drawer below).
- **Active route ("bookmark" style)**: no solid filled pill. A `3px` accent-colored bar (role accent — coral/gold/emerald) sits flush against the rail's true left edge (positioned via a `left:-8px` offset that cancels the row list's own `px-2` inset, landing exactly at the rail's border edge — verified it lands inside the row list's `overflow-x-hidden` boundary, not clipped), vertically inset (`top-1.5 bottom-1.5`) for a rounded nub/tab look. The row itself gets a subtle accent-tinted wash (`accent.softBg`, e.g. `bg-accent/12`) and the icon/label switch to full-opacity white — same treatment collapsed or expanded, so the active tab is visible even icon-only.
- No logo mark and no Sign Out control inside the rail itself — the logo lives solely in the top bar above it, and Sign Out lives solely in the `ProfileMenu` dropdown (also in the top bar); duplicating either in the rail was removed as part of a nav-wide de-dup pass.
- **Animation technique**: only the rail's own `width` is transitioned (`transition-[width] duration-200`) — every row inside (`RailLink`) is a fixed `w-52` (208px, matching the expanded rail width exactly) regardless of collapsed/expanded state, with the icon pinned in a static 32px-wide leading column; the rail's `overflow-hidden` is what visually reveals/hides the label as the rail's width animates. This avoids animating width on ~15-20 individual nav rows in sync with the rail (each recomputing its own internal flex layout every frame), which was visibly less smooth than a single-element width transition composited against static-size, clipped content — matching how Supabase's own dashboard sidebar animates (verified live). Each label's opacity is gated by `expanded` with no transition of its own, so the collapsed state never leaks a sliver of text past the icon column.

### Off-Canvas Panel (mobile only)

One `<aside id="nav-panel">` (`src/components/Layout.tsx`), `md:hidden` — full-screen drawer triggered by the header hamburger button or `BottomNav`'s "More" button. Full labeled nav + user card + Sign Out, dimmed backdrop, closes on backdrop click or Escape. No longer used by desktop, which expands the rail itself in place instead (see above).

### Profile Menu

`ProfileMenu` (`src/components/Layout.tsx`) — an avatar chip that opens a `Dropdown` (`src/components/base/dropdown/dropdown.tsx`, React Aria `MenuTrigger`/`Popover`/`Menu`) anchored bottom-right: a header block with the user's name and email, then Profile / Preferences / Help (each with an icon), a divider, then Sign Out. Rendered twice — once in the desktop top bar (`dark` variant, white text/transparent hover matching the ink bar) and once in the mobile-only per-page header (light variant, unchanged from before) — same shared component, never duplicated at any one breakpoint. Replaces the old direct-navigate-on-click behavior and the off-canvas panel's user profile card, which was removed from the desktop rail's expanded state to keep it a lean nav-only surface — the user card still exists in the mobile drawer.

### Bottom Nav (mobile)

`src/components/BottomNav.tsx`, `md:hidden`, fixed to the bottom of the viewport. 4 primary role-scoped destinations (icon + label + badge where applicable) chosen as the most-used per role, plus a trailing "More" button opening the off-canvas panel for the remaining destinations. Deliberately excludes a notifications tab: the per-page header's notification bell (`NotificationsButton`) is a permanent, always-visible fixture on every mobile screen, so a duplicate `/notifications` destination in the dock would be redundant — removed along with the now-dead `unreadCount` badge plumbing it required.

### Role-Specific Nav

Student sections:

- Main: Dashboard, My Tasks, Calendar, Projects
- Academic: My Courses, Progress, Priority Matrix, Resources

Instructor sections:

- Instructor: Dashboard, Courses, My Students, Assignments, Group Projects, Calendar, Course Schedule

Admin sections:

- Admin: Institutional Calendar, Class Schedules, Announcements, Course Oversight, Project Oversight, Overview, Users, Audit Log

## Motion & Ambient Background

- **Ambient background** (`src/components/AmbientBackground.tsx`, `.ambient-bg`/`.ambient-blob*` in `index.css`): three softly blurred gradient blobs (coral / gold / plum, recolored from the old maroon/gold/navy trio), mounted once at the app root (`App.tsx`, outside `<Routes>`) so they persist across navigation instead of restarting. Each blob drifts on its own independent `translate`+`scale` keyframe loop for ambient idle motion. Fixed, `z-index: -1`, `pointer-events: none`. Frozen under `prefers-reduced-motion: reduce`.
- **Route transitions**: none — `<Outlet />` renders directly inside `Layout.tsx` with no crossfade or height-tween wrapper. Route swaps used to run through a `framer-motion` `AnimatePresence` scale/opacity crossfade (0.28s) plus a `ResizeObserver`-driven height tween (`AnimateHeight.tsx`, now deleted) so the page didn't "snap" between differently-sized routes; in practice this made every navigation visibly grow/shrink and settle instead of feeling instant, unlike Supabase's dashboard (the explicit reference for this app's nav chrome), where pages swap immediately with no animated resize. Removed both in favor of a plain instant DOM swap — the browser's own reflow is faster and reads as "instant load," matching the reference.
- **Tab transitions** (`src/components/TabTransition.tsx`): same crossfade treatment for in-page tab/view switches that don't go through the router.

## PWA & Offline Support

DevSched is a true installable PWA (`vite-plugin-pwa`, Workbox `generateSW` strategy), rebuilt in Phase 4 to replace the prior silent-autoUpdate/no-offline-UX setup with explicit, brand-consistent install/update/offline surfaces.

- **Service worker registration** (`src/components/UpdateToast.tsx`): `registerType: 'prompt'` (was `autoUpdate`) — the SW never swaps itself in without the user's consent. Registered via the React-idiomatic `useRegisterSW` from `virtual:pwa-register/react`; this import-based registration means `vite-plugin-pwa` does **not** emit a standalone `dist/registerSW.js` (confirmed in plugin source) — only `manifest.webmanifest` and `sw.js` are the expected build artifacts. `onRegisteredSW` polls `registration.update()` hourly so long-lived tabs still learn about new deploys.
- **Update-available toast** (`UpdateToast.tsx`): sonner toast with a "Reload" action calling `updateServiceWorker(true)`; stays open (`duration: Infinity`) until the user acts or dismisses. A separate one-shot "ready to work offline" success toast fires the first time precaching completes.
- **Install prompt** (`src/components/InstallPrompt.tsx`): custom `Card`-based "Add to Home Screen" banner, fixed bottom (`bottom-24` mobile to clear `BottomNav`, `bottom-6 right-6` desktop). Intercepts `beforeinstallprompt` on Chrome/Edge/Android and replays it from the in-brand `Install` button so the OS mini-infobar never appears unprompted. iOS Safari never fires that event, so `isIos()` (UA sniff) shows a static "Tap Share, then Add to Home Screen" instruction instead. Suppressed entirely in standalone/installed mode (`display-mode: standalone` or `navigator.standalone`); dismissal persists via `localStorage['devsched-install-dismissed']` and is also set permanently on `appinstalled`.
- **Offline indicator** (`src/components/OfflineIndicator.tsx`, `src/hooks/useOnlineStatus.ts`): `useSyncExternalStore` hook tracking `navigator.onLine` plus `online`/`offline` window events. Renders a persistent pill (`top-3` centered, amber, `WifiOff` icon) for the entire duration the browser is offline, plus a one-shot sonner toast on each online↔offline transition. Standalone component (not wired into `Layout.tsx`) so it renders identically across every role shell.
- **Offline fallback route** (`src/pages/Offline.tsx` at `/offline`): Workbox `navigateFallback: '/index.html'` (with `navigateFallbackDenylist: [/^\/api/]` so Supabase calls never get swallowed) serves the precached SPA shell for any offline navigation the SW can't resolve from cache — Workbox's `createHandlerBoundToURL` requires an exact precache key, and `/offline` itself is only a client-side route, not a literal cached file, so the fallback target must be the real precached `index.html`. `CatchAllRedirect` (`src/App.tsx`) then routes any unmatched path to `/offline` (instead of `/auth`) whenever `navigator.onLine` is false, restoring the friendly branded page for genuinely uncached destinations. Pages already visited stay reachable via the Supabase `NetworkFirst` runtime cache and static precache regardless.
- **Manifest** (`vite.config.ts`): `theme_color: '#ff5734'` (coral), `background_color: '#f7f7f5'` (canvas), `id: '/'`, `categories: ['education', 'productivity']`. Icons include a dedicated 512×512 `maskable` entry (`public/DevSchedIcon-maskable.png` — `DevSchedIcon.png` centered at 55% scale on a white safe-zone background) alongside the existing `any`-purpose set. `shortcuts` (My Tasks → `/tasks`, Calendar → `/calendar`, Notifications → `/notifications`) and `screenshots` (desktop `1280x800` wide, mobile `390x844` narrow) populate the native install UI.
- **iOS meta tags & splash screens** (`index.html`): `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style: black-translucent`, `apple-mobile-web-app-title`, plus dynamic `theme-color` split by `prefers-color-scheme`. Six `apple-touch-startup-image` links (`public/splash/*.png`, generated from `DevSchedIcon.png` centered on the canvas color) cover the common iPhone SE/standard/Pro/Pro Max and iPad 11"/12.9" portrait dimensions via precise `device-width`/`device-height`/`-webkit-device-pixel-ratio` media queries.
- **Precaching** (`vite.config.ts` Workbox `globPatterns`): extended to `woff,woff2` so the self-hosted Kodchasan font files (`@fontsource/kodchasan`) are precached alongside JS/CSS/HTML/images — text stays in-brand even on the first offline load, not swapped to a fallback system font.

## Push Notifications

DevSched supports true Web Push (VAPID-based), delivered even when the app/tab is fully closed — not just an in-app inbox. This is a named thesis requirement (Personalized Task Management Module: "receive timely push and email notifications"; Objective 3: "automated notifications"); only the push channel is implemented so far — **email is not yet built** and should not be claimed as complete until a follow-up adds it.

- **Opt-in UX**: a dismissible `Card` banner (`src/components/NotificationPermissionPrompt.tsx`, mirrors `InstallPrompt.tsx`'s exact structural pattern) prompts once per browser, suppressed once permission is `granted`/`denied`, unsupported, or previously dismissed (`localStorage['devsched-notif-prompt-dismissed']`, UI-chrome dismissal only — separate from the real subscription state). A permanent "Push notifications" master toggle plus a per-type preference grid live in `/preferences` (`src/pages/Preferences.tsx`), sourced from `src/lib/notificationTypeMeta.ts`'s `NOTIFICATION_TYPE_META` (shared with `Notifications.tsx`/`RecentAlertsCard.tsx`, deduped from two previously-drifted local copies).
- **Subscribe flow** (`src/hooks/usePushNotifications.ts`): `Notification.requestPermission()` → `registration.pushManager.subscribe()` with the VAPID public key (`VITE_VAPID_PUBLIC_KEY`) → writes the subscription to `push_subscriptions` (RLS: owner-only select/insert/delete — no update policy, so re-subscribing is a check-then-insert, not a literal upsert) and sets `notification_settings.push_enabled = true`. Gracefully no-ops on unsupported browsers (e.g. iOS Safari outside a home-screen install) instead of throwing.
- **Delivery pipeline**: any `notifications` row insert (existing Postgres triggers, admin broadcasts, or the due-date reminder job below) fires a tracked `pg_net` trigger (`private.notify_push_webhook`, `supabase/migrations/20260810_004_push_webhook.sql`) that POSTs to the `send-push` Edge Function (`supabase/functions/send-push`) with a Vault-stored shared secret header (constant-time compared, `verify_jwt: false` since this function authenticates via that header, not a JWT — the standard pattern for webhook-triggered functions). The function resolves target user(s) (direct `user_id`, or broadcast `audience` matched against `profiles.role`), gates each on `notification_settings.push_enabled` and the per-type `prefs[type]`, then sends via `npm:web-push` using VAPID keys read from Vault through a locked-down `service_role`-only RPC (`public.get_push_vault_secret`, since `vault`/`private` schemas aren't PostgREST-exposed). Expired subscriptions (404/410 from the push service) are pruned automatically.
- **Service worker** (`public/push-sw.js`): added via Workbox's `workbox.importScripts` (NOT a strategy switch to `injectManifest` — that would have required hand-reimplementing the already-verified precaching/offline-fallback/runtime-caching routing for a two-listener addition; `importScripts` is Workbox's own documented mechanism for exactly this case). `push` → `self.registration.showNotification()`; `notificationclick` → focuses an existing tab at the notification's URL or opens a new one.
- **Due-date reminders** (`private.check_due_date_reminders()`, `supabase/migrations/20260810_003_due_date_reminders.sql`): deterministic (time-window, not predictive) — fires `task_due_soon` notifications 24h and 1h before a task's `due_date`, deduped per task+stage via `private.task_reminder_log` so each fires at most once. Scheduled via `pg_cron` every 15 minutes. This was a real gap: `task_due_soon` existed as a `NotificationType` since the original notifications migration but nothing had ever created one until this feature.
- **Security**: `notification_settings` (per-type prefs, push-enabled flag) is its own table with owner-only RLS, not columns on `profiles` — `profiles`' SELECT policy is `to authenticated using (true)`, so anything added there would have been readable by every signed-in user, not just its owner. All secrets (VAPID key pair, webhook shared secret) live in Supabase Vault, never hardcoded or client-bundled (only the VAPID *public* key ships to the client, via `VITE_VAPID_PUBLIC_KEY`).

## Route Designs

### `/auth`

The auth page is a split editorial landing surface on large screens and a centered form on smaller screens, rebuilt on the shared Learnify base primitives (`Button`, `InputBase`, `Card`, `Pill`, `SegmentedControl`).

- Background: warm coral grid (`.auth-bg`, 3% lines at 48px spacing plus a faint radial glow) layered under the site-wide ambient background
- Desktop hero (`lg:` and up): Kodchasan bold headline "Plan smarter. Deliver on time." over the plain auth-bg canvas — no photograph; the ambient blobs are the sole background motion; hidden below `lg`
- Form width: max `400px`, panel radius bumped to `rounded-xl` (28px, hero-panel tier)
- Form entry animation: 0.4s fade/translate up (`.auth-form-card`)
- Mode control: `SegmentedControl` (pill variant) two-way Sign In / Register switch, full width — replaces the old ad-hoc tab buttons; the whole card (including this control) flips as one unit
- 3D flip transition (unchanged mechanic): `framer-motion` `AnimatePresence` rotates the card ±90° on `rotateY` keyed on `mode`, direction set by which control was pressed; falls back to a plain opacity crossfade under `useReducedMotion()`
- Demo cards: `Card` tinted variants keyed to `ROLE_ACCENT` — student=coral (`variant="coral"`), instructor=gold (`variant="gold"`), admin=emerald (`bg-emerald/8` override — Card has no built-in emerald variant), each `interactive` with a `Pill` role label and a "Click to autofill" hover hint
- Form fields: `InputBase` with a leading lucide icon; password field keeps a manually positioned show/hide toggle inside the field
- "Forgot password?" and the mode-switch footer links use `Button color="link-color"` (coral text, no chrome)
- Social login: `Button color="secondary"` with the inline multi-color Google mark, under a centered "or continue with" divider
- CTA: full-width `Button color="primary"` (coral) with a trailing arrow icon and a built-in loading spinner

### `/auth/forgot-password`

Standalone public route (not behind `ProtectedRoute`) that reuses the `/auth` portal's hero/card shell and owns the full email → `resetPasswordForEmail` → confirmation flow.

- Same split hero / centered-form layout, `auth-bg`, and `.auth-form-card` entry animation as `/auth`
- Static (non-flipping) `rounded-xl` panel — no mode switch, just a `Button color="link-color"` "Back to Sign In" link, headline, and a single `InputBase` email field
- Submit: full-width `Button color="primary"` with a mail icon and loading state
- Confirmation state swaps the form for a centered emerald icon badge, "Check your inbox" message with the submitted email echoed back, and a `Button color="ghost"` "Back to Sign In" action

### `/offline`

Branded PWA fallback page (`src/pages/Offline.tsx`) rendered outside `Layout`/`ProtectedRoute` — no icon rail, off-canvas panel, or top bar. Served by Workbox's `navigateFallback: '/offline'` for any navigation the service worker can't resolve while offline.

- Centered single-column layout on the plain canvas background: DevSched icon mark, then a `Card` panel
- `Card` contains an amber `WifiOff` icon roundel, "You're offline" heading, and calm copy noting already-visited pages stay available
- Full-width `Button color="primary"` "Try Again" reloads the page

### Student `/dashboard`

Dashboard is a dense academic overview.

- Greeting header with date and `New Task` button
- Four stat cards in `grid-cols-2 lg:grid-cols-4`
- Middle row: Today's Tasks and compact month calendar
- Bottom row: schedule timeline, real group project progress, recent alerts
- Group Project Progress lists the student's actual project memberships, task completion, and links to the native Project Workspace
- Recent Alerts card surfaces institutional announcements and deadline warnings

### Student `/tasks`

Tasks is a kanban board for personal, course, and project work assigned to the signed-in user.

- Header row: `Input` search field, a `SegmentedControl` context filter (All + each distinct task context), and a primary `Button` (`Add Task`) opening the composer modal
- Composer modal: `Input` (title), `Textarea` (description), `Select`/`SelectItem` (status, priority), and the shared `DatePicker` (due date)
- Board renders four drag-and-drop columns (To Do/In Progress/Under Review/Completed) as `Card`s; each card shows title, description, a priority `Pill`, relative due date, and a context badge (course/project/personal)
- Cards assigned by an instructor (not owned by the signed-in user) render non-draggable with a "view only" hint
- Empty columns use dashed-border panels with calm copy ("No tasks here")

### Student `/calendar`

Calendar is the shared `AcademicCalendar` frontend (`src/components/AcademicCalendar.tsx`), rendered standalone (`embedded={false}`) for the student role; the same component powers the Instructor and Admin calendar tabs.

- Header: `SegmentedControl` (Day/Week/Month) view switch plus a primary `Button` (`Add Event`, `Add Class` for instructors) opening the event composer modal
- Month/Week/Day views render date chips per event/task, color-coded by type (class/exam/deadline/thesis/institutional), with drag-to-reschedule for the user's own tasks
- Sidebar `Card` shows an Event Legend (color dot + label per event type)
- Add Event modal: `Input` (title/location), `Textarea` (description), `Select` (event type), date/time fields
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
- Task cards show title, priority pill, description, due date, assignee, and status select for allowed users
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

Course Workspace is the native Classroom-inspired academic workspace, rebuilt on the shared Learnify base primitives (`Card`, `Pill`, `Button`, `Input`, `Textarea`, `Select`, `Checkbox`, `Avatar`, `ProgressBar`).

- Header `Card` starts with `Back to courses`, a coral `Pill` course code, title, and neutral `Pill`s for year/section/instructor (plus a coral Class Code `Pill`, instructor/admin only), with a compact 3-up assignments/materials/students count strip
- Course Stream `Card` uses bordered post articles with author, timestamp, and an uppercase type `Pill` (`info` for announcements, `purple` for discussions); instructor composer uses `Input` (title) + `Textarea` (body) + `Button` (`Publish Post`)
- Assignments `Card` composer uses `Input` (title), `Select`/`SelectItem` (priority), and the existing `DatePicker` (due date); each assignment article shows a neutral due-date `Pill`, a semantic priority `Pill` (`priorityPillColor`: success/warning/error), and a submission-count `Pill`
- Student view shows a semantic submission-status `Pill` (`submissionPillColor`: info/warning/success for submitted/returned/graded), grade/feedback when available, and a `Textarea` + `Button` (`Submit Assignment`) when ungraded
- Instructor review row uses `Input` (grade), `Input` (feedback), and a `Button` (`Review`) per submission
- Priority Matrix `Card` (instructor/admin only) lists urgent assignments and projects as linked rows with an urgency `Pill`
- Student Progress `Card` (instructor/admin only) lists per-student assignment/project stats with a status `Pill` and a `ProgressBar` for average project completion
- Materials `Card` composer uses `Input` (title/link) + `Textarea` (note) + `Button` (`Add Material`); materials render as simple title/link/description rows instead of a separate resource library metaphor
- Roster `Card` shows enrolled students as `Avatar` (initials) + name/email rows
- Course Projects `Card` composer uses `Input`, `Select`/`SelectItem` (project type, group leader), the existing `DatePicker`, and `Checkbox` rows for group member selection; each project renders a `ProgressBar` and task/member stats, linking to its `/projects/:projectId` workspace
- Footer `Card` labels it as a native Classroom module, not an external API integration

### Student `/progress`

Progress is a task-completion dashboard that degrades to a calm empty state when the student has no tasks yet.

- Header: "Track your task completion and workload progress"
- Empty state (zero tasks): dashed-border `Card` with a muted chart icon, "No tasks yet" title, and copy pointing to the next action — create a task from My Tasks, a course assignment, or a project
- With data: four `stat-card` metrics (Completion Rate, In Progress, Pending, Events), a Task Status Overview card with a segmented completion bar plus `Pill` legend (dot variant, warning/coral/success), and a Workload Breakdown card listing each task context (Personal/Course/Project) with a `ProgressBar`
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
- Filter tabs use the `SegmentedControl` primitive (`pill` variant): All, Deadlines, Collaborative, System, Institutional, Read
- Each notification is an interactive `Card` (clickable only while unread, marks read on click) with a type-colored icon roundel and a matching decorative/semantic `Pill` naming the notification type
- Empty/loading state is a dashed-border `Card` with calm, filter-aware copy (e.g. "No notifications in Deadlines")

### Student `/profile`

Profile is a settings form plus account summary, rebuilt on the Learnify base component library.

- Amber incomplete-profile warning banner (`rounded-lg`, `bg-amber/8`) lists exactly which required fields are missing; still gates on the same `emptyFields`/`isIncomplete` logic as before, unchanged.
- Profile card (`Card` primitive) shows a coral gradient banner behind a circular `Avatar` (initials fallback, `size="2xl"`) filled with the signed-in user's `ROLE_ACCENT` solid color (coral/gold/emerald for student/instructor/admin) and a white `ring-4 ring-surface` border, so the same page renders correctly for all three roles.
- Role badge is a `Pill` (`coral` for student, `gold` for instructor, `success`/emerald for admin, uppercase) next to the account email.
- Personal Information card uses `Input` (leading icon, label, hint) for Full Name/Email(disabled)/Department/Student ID, and `Select`/`SelectItem` for Year Level and the admin-managed (disabled) Section field — replacing the old raw `<input>`/`<select>` + `input-field` markup.
- Academic Summary renders the same read-only role/course/year/section/member-since/status tiles inside a `Card`, now on `rounded-md` tiles.
- Change Password and Account Settings (Preferences/Help quick links) keep their original Supabase `auth.updateUser` flow and copy, restyled onto `Card` + `Input` + `Button` (`color="secondary"`).
- Danger Zone keeps its own rose-tinted panel (not a `Card` variant — no destructive tint exists in the shared variant set) with a `Button color="secondary-destructive"` Delete Account action.

### Student `/preferences`

Preferences is a compact settings list, rebuilt on the shared base `Toggle` component.

- Rows combine an accent-tinted icon chip, title, explanatory text, and the base `Toggle` (`@/components/base/toggle/toggle`) in place of the old hand-rolled `.toggle-switch` markup — same coral track/thumb (`bg-brand-solid`, remapped to coral) either way, now sourced from the shared component library instead of a page-local duplicate.
- `loadSettings`/`persistSettings`/`isDarkModeEnabled` (`preferencesStorage.ts`) and the dark-mode `document.documentElement.classList.toggle('dark', …)` side effect are untouched.
- Copy is plain and direct: currently just Dark Mode, following the same `Setting[]` shape so more rows drop in without markup changes.

### Student `/help`

Help is an FAQ and shortcut reference, rebuilt on the shared `Accordion` component.

- FAQ list uses `Accordion`/`Accordion.Item` (`@/components/base/accordion/accordion`, React Aria disclosure group) instead of the old hand-rolled `openIndex` state + `▼` glyph — each row expands/collapses independently with the shared chevron-rotate affordance.
- Keyboard shortcuts render as compact bordered rows (`rounded-md border border-border-cream`) with the key combo in a `Pill` (`color="neutral"`, monospace) instead of a bare `<kbd>` tag.
- Uses calm documentation tone rather than marketing copy.

## Instructor Frontends

The instructor role keeps the same shell but swaps the sidebar identity and route set. The user card displays `Instructor User` and subtitle `DCIT 26 · Instructor`. The sidebar logo includes an `INSTRUCTOR` role badge. Instructor-specific chrome (stat-card accent numbers, icon roundels, status highlights) uses `ROLE_ACCENT.instructor` (gold) instead of the student coral; primary action buttons stay the universal coral per the shared Buttons spec.

`/instructor-dashboard?tab=…` tabs (`src/pages/InstructorDashboard.tsx`):

- `dashboard` — `DashboardTab.tsx`
- `students` — `StudentsTab.tsx`
- `calendar` — `CalendarTab.tsx`, a thin wrapper reusing the shared Academic Calendar frontend, unchanged
- `schedule` — `ScheduleTab.tsx`

There is no separate `assignments` or `projects` tab. Both `tab=assignments` and `tab=projects` render the same `CourseScopedWorkNotice` (defined inline in `InstructorDashboard.tsx`) — a single gold-accented `Card` explaining that coursework and group projects now live inside each course's native Workspace, with a coral `Button` linking to `/courses` (the same rebuilt course catalog students use). The formerly separate "Assignments" tab and the "Group Projects has filter tabs (All Projects/On Track/At Risk/Delayed)…" standalone-page description below are obsolete and consolidated into this single notice.

Observed design notes:

- Dashboard (`DashboardTab.tsx`) opens with a greeting header (`Good morning/afternoon/evening, {name}` + date) and `View Calendar` / `Export Report` / `Open Courses` actions, four gold-accented stat `Card`s (Total Students/Active Tasks/Institutional Events/Sections), a rose-tinted deadline-bottleneck banner when one is detected, then a 3-up row of `WorkloadHeatmap`, `GroupProjectsOverview`, and `RecentAlertsCard`, followed by `StudentTableOverview`.
- `WorkloadHeatmap` is a `Card`-wrapped month grid; cell intensity escalates gold → amber → coral with density, rose is reserved for detected same-day bottlenecks.
- `GroupProjectsOverview` is a `Card`-wrapped list of the 5 most recent group projects (no filter tabs — this compact dashboard panel is not the full project catalog); each row shows a status `Pill` (success/warning/error for On Track/At Risk/Delayed) and a `ProgressBar`.
- My Students (`StudentsTab.tsx`) is a roster search/filter surface: an `Input` search field plus a dynamic `SegmentedControl` filter row (`All Sections` + each section the instructor handles), three stat `Card`s (Total Students — coral icon roundel; Needs Attention — amber; Handled Sections — gold, matching `ROLE_ACCENT.instructor`), and a single `Card`-wrapped, sortable `@tanstack/react-table`-driven roster table (Student/Email/Section/Status columns) with `Pill` status badges (`success` Active / `warning` N overdue) and an Export CSV action in the card header.
- Courses uses the same course card catalog and opens the native Course Workspace.
- Course Schedule (`ScheduleTab.tsx`) header row: tertiary `Button` (`This Week`, refresh) + gold `Pill` week label (`Week · Mon–Fri`), plus a primary coral `Button` (`Add Schedule`) linking to `/calendar`. Below: a two-column grid — a `Card`-wrapped `Weekly Class Schedule` panel (Mon–Fri sections, gold uppercase day labels, each class row showing time/room/section with a gold `Pill`) spans 2 columns; a sidebar stacks an `Upcoming Deadlines` `Card` (amber date labels, warning `Pill` count badge, `View` links to `/calendar`) and a `Quick Actions` `Card` (tertiary `Button` list: Schedule Make-up Class, View Full Calendar, Export Schedule/.ics). Empty per-day/per-panel states use dashed-border panels with calm copy (`No classes scheduled`, `No upcoming deadlines.`).
- Instructor calendar route reuses the main Academic Calendar frontend, unchanged.

## Admin Frontends

The admin role uses the same icon-rail shell, with emerald as `ROLE_ACCENT.admin` (active-route pill, tab-title icon, identity accents throughout). Admin tabs are managed through `admin-dashboard?tab=...`; the tab-title row in `AdminDashboard.tsx` shows the current tab's icon (emerald) and label.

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

Bulk upload workflow (`admin/ScheduleTab.tsx`), rebuilt onto `Card`/`Button`/`Pill`.

- Bulk Schedule Upload `Card` with a dashed-border dropzone, coral upload icon roundel, `Pill` format chip (CSV), `Button` (primary) for "Choose CSV File to Upload", "Download Template" as a tertiary `Button`
- Import result banner shows imported/skipped counts with emerald/amber icon per outcome
- Recently Added Events `Card` lists imported events with a dashed empty state

### Admin Announcements

Broadcast workflow (`admin/AnnouncementsTab.tsx`), rebuilt onto `Card`/`Button`/`Pill`/`Input`/`Textarea`/`Select`.

- Header: "Push notifications, alerts, and holiday announcements to users" + "New Announcement" primary `Button`
- Quick-compose row: 4 interactive `Card`s (Emergency Alert/Holiday Notice/Schedule Change/General Notice), each tinted to its semantic `Pill` color (error/success/warning/info) and opening the composer pre-set to that type
- Broadcast History `Card`: rows show an icon roundel, title + type `Pill`, message preview, audience + timestamp + a "Sent" success `Pill`; dashed empty state when no broadcasts exist yet
- New Announcement modal: type selector grid, `Input` (Title), `Textarea` (Message), `Select` (Audience: All Users/Students Only/Instructors Only), Cancel (tertiary) / Send Now (primary) `Button`s
- Confirm-broadcast modal echoes the recipient count and flags emergency alerts with a rose warning line before the final Send Broadcast action

### Admin Course Oversight

Administrative visibility into course workspace health (`admin/CoursesOversightTab.tsx`), rebuilt onto `Card`/`Pill`/`Input`/`Select`/`Button`.

- Four stat `Card`s: Courses, Enrollments, Assignments, Submissions
- "Add Official Course Section" `Card` form: `Input`/`Select` fields, primary `Button` submit
- Course `Card`s show title, meta `Pill`s (code/year/section/source/class-code/instructor), inline edit form (`Input`/`Select` fields + "Save Official Details" `Button`), mini stat tiles (students/assignments/posts/materials), a summary line (open assignments/graded ratio/next due date), and a Roster sub-panel with a `Select`-driven enroll flow and a removable student list
- Each card includes `Open Workspace` to inspect the actual course stream, materials, assignments, submissions, and roster
- Empty state is a dashed `Card`: "No courses found."

### Admin Project Oversight

Administrative visibility into collaborative project health (`admin/ProjectsOversightTab.tsx`), rebuilt onto `Card`/`Pill`/`ProgressBar`.

- Four stat `Card`s: Projects, Members, Tasks, Done
- Project `Card`s show owner/status, meta `Pill`s (course/type/year/section — type `Pill` distinguishes Individual=purple vs Group=coral), description, a `ProgressBar` (completion % + "Next due" label), and mini stat tiles (members/tasks/comments/updates)
- Each card includes `Open Workspace` to inspect the real project board, workload, comments, and activity
- Progress bars use the coral brand accent, matching dashboard completion indicators elsewhere

### Admin Overview

Institutional metrics dashboard (`admin/OverviewTab.tsx`), rebuilt onto `Card`.

- Four stat `Card`s: Registered Users, Events Published, Tasks Created, Active Students — the latter three are `interactive` and jump to their related tab (Events→Calendar, Tasks→Schedule, Active Students→Courses) via the `switchTab` prop
- Quick Actions: 3 interactive `Card`s (Add Calendar Event/Send Announcement/Upload Schedule) with a gradient icon roundel, each calling `switchTab`
- System Status `Card` with labeled status rows (PWA Service Worker/Database/Notification Queue) — a status dot (emerald when healthy, muted otherwise) plus the live value; the PWA Service Worker check reads real `navigator.serviceWorker` state (legitimately shows "Not detected" outside a production build)

### Admin Users

User directory table (`admin/UsersTab.tsx`), rebuilt onto `Card`/`Input`/`Button`; table itself already used `@tanstack/react-table` + the shared `Table` primitive since Phase 0.

- Stat `Card`s summarize Total Users, Students, Instructors, Admins
- User Directory `Card`: `Input` search (leading search icon), "Export CSV" tertiary `Button`, sortable `Table` (Name/Email/Role/Department), role values as `Pill`s
- Pagination footer with Prev/Next icon buttons and a page-count label

### Admin Audit Log

Security/event monitoring surface (`admin/AuditLogsTab.tsx`), rebuilt onto `Card`/`Input`/`SegmentedControl`.

- Filter row: `SegmentedControl` (pill variant — All Events/Login/Logout/Failed Login/Suspicious Login) + `Input` search (by email)
- Stat `Card`s: Total Events, Logins, Logouts, Alerts
- Most Recent 100 Events `Card`: skeleton loading rows, dashed empty state, sortable `Table` (Event/User/Details/Time) with a Prev/Next pagination footer matching Users

## Responsive Behavior

Captured mobile width: 390px.

- Sidebar becomes an off-canvas drawer controlled by a hamburger button.
- Main content becomes single-column.
- Auth page hides the desktop hero and centers the 400px form within mobile padding.
- Dense boards and tables remain vertically stacked; kanban columns scroll horizontally where needed.
- Stat card grids collapse from `grid-cols-4` to `grid-cols-2`.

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
