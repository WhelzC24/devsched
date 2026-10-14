# PWA experience and guided tour design

**Date:** 2026-10-01

## Intent

DevSched should feel like a dependable academic PWA: quick to understand, calm while students work, and reliable on desktop and mobile. This pass introduces first-use orientation, an optional guided tour, smoother global navigation, coordinated feedback surfaces, and responsive visual-quality fixes. It preserves the existing Registrar visual system: compact, institutional, high-contrast, and task-focused.

This work comes before the unfinished project-task and project-comment offline queues and their conflict-resolution controls. Announcement publishing remains online-only and is never queued.

## Scope and acceptance criteria

The experience must:

- welcome a first-time signed-in account once per device without blocking required account onboarding;
- let a user replay the guided tour from Help whenever they choose;
- give Student, Instructor, and Administrator users role-specific orientation;
- use a hover-expanded global navigation drawer on desktop and a modal drawer on mobile;
- keep each page's own tool sidebar in normal page layout rather than turning it into a second drawer;
- make PWA prompts, offline status, toasts, dialogs, and mobile navigation coexist without overlap;
- honor reduced-motion preferences, keyboard use, narrow viewports, dark mode, and safe areas;
- pass focused tests, Playwright/Helium visual QA, the project gate, and uncommitted-code review before this pass is reported ready.

## First-use welcome

### Entry and persistence

`WelcomeGate` runs after authentication and the existing required profile onboarding have completed. It uses the account-scoped browser key `devsched.welcome.v1.<account-id>`. The key contains only a completion marker; it stores no profile text or application data.

When the marker is absent, a protected route redirects to a dedicated full-screen welcome page. The original protected destination is retained only when it is an internal, allowed DevSched route. Selecting **Open my workspace** or **Skip for now** writes the marker and returns to that destination, falling back to the role's dashboard.

The marker is local to the browser profile on that device. Another account gets its own welcome; signing out does not reveal or alter another account's marker. If browser storage is unavailable, DevSched still works and suppresses repeat presentation for the current authenticated session.

### Presentation

The welcome page is a calm single screen, not a carousel or blocking tutorial. It uses the existing DevSched type, surfaces, colors, and icons. It has:

- a concise role-aware heading;
- three plain-language capability summaries;
- **Open my workspace** as the primary action;
- **Take a quick tour** as an optional secondary action;
- **Skip for now** as a clear non-punitive exit.

Student copy covers tasks, courses, and project work. Instructor copy covers course workspaces, project monitoring, and announcements. Administrator copy covers oversight, courses and users, and announcements.

The welcome route owns keyboard focus and has no dashboard behind it. Install, update, notification-permission, and offline-sync prompts do not appear while it is visible.

## Optional guided tour

The tour is separate from the once-only welcome. The welcome can start it, and Help provides a persistent **Start product tour** action. Help starts a replay and returns to Help when the tour closes; replaying never changes the welcome completion marker.

`GuidedTour` receives the current role, the starting return location, and the viewport mode. It selects a short role-specific sequence and moves only between safe read-only application views. It never creates, edits, submits, assigns, or deletes data.

| Role | Tour focus |
| --- | --- |
| Student | Global navigation, task board, courses and project workspaces, notifications |
| Instructor | Dashboard, course workspaces, project monitoring and comments, course/project announcements |
| Administrator | Oversight dashboard, course and user administration, project oversight, announcements |

On desktop, each step navigates to its relevant view and presents a small anchored callout for a stable `data-tour` target. The target remains visible while its label and callout fade in. If a target cannot be rendered, the step falls back to a centered explanation rather than leaving an empty spotlight.

On mobile, the same step appears as a bottom sheet above the mobile navigation. It names the current view and feature instead of attempting narrow, clipped callouts. Every presentation has progress, Back where available, Next, and Skip. Keyboard focus stays in the tour controls until it is completed or skipped. Escape closes the tour and returns to its saved location.

## Global and page navigation

### Desktop global drawer

Desktop retains the compact 68 px global icon rail. Pointer entry or keyboard focus expands it into a 256 px drawer over the page; pointer exit collapses it after a 120 ms grace period. The expanded drawer uses a 220 ms transform and opacity transition. It has a fixed width rather than `max-content`.

The desktop drawer is non-modal so the page remains usable after moving the pointer away. It does not push or reflow page content. Labels, section names, and task badges remain structurally present and transition through opacity, visibility, and transform; they do not jump through `display` changes. Escape collapses the drawer when focus is inside it.

### Mobile global drawer

The top-navigation menu button opens the same global navigation as a 280 px modal drawer. It uses a 240 ms panel transition, a 180 ms backdrop transition, focus containment, Escape-to-close, and a backdrop close action. The main page is not keyboard-reachable while this mobile drawer is open.

### Page-local sidebars

Page-local tools such as Task Tools remain in the page grid. On desktop they use a stable in-flow column beside main content. On mobile they appear before the content as compact filters or an expandable in-flow tools section. They never become an overlay or drawer, and they cannot obscure task boards, course workspaces, or project workspaces.

## Motion system

Motion communicates state and does not decorate otherwise static work.

| Use | Duration | Behavior |
| --- | ---: | --- |
| Press, hover, focus feedback | 120-140 ms | Color, border, and shallow elevation only |
| Drawer and panel movement | 220-240 ms | Transform and opacity, with a standard ease-out curve |
| Backdrop | 180 ms | Opacity only |
| Major route content | 160 ms | One small opacity and vertical transition per route |
| Pointer-leave drawer grace | 120 ms | Prevents accidental close while moving between links |

Cards, task rows, data tables, and routine refreshes do not replay entrance animations. Infinite glow effects are removed from ordinary status UI. Loading skeletons may pulse quietly while data is unavailable.

With `prefers-reduced-motion`, DevSched retains visible state changes but removes translation, stagger, glow, and nonessential animation. Motion tokens are centralized so the App Shell, dialogs, status surfaces, and feature views do not drift apart.

## PWA feedback and visual quality

### Status surfaces

`StatusSurfaceStack` becomes the only bottom-end fixed surface for install, connection, offline-sync, and update status. Its children remain in normal stack flow inside the owning container. The currently independently fixed offline-sync panel is moved into that stack.

Toasts use a separate top-end lane below the fixed header. On phones, the toast lane clears the safe area and header while the status stack clears the bottom navigation and safe area. Dialogs retain their browser top-layer behavior. This layer model prevents status cards, toasts, navigation, and dialogs from covering one another.

The install controller continues to capture the native install event even while the welcome or tour is shown. The visual prompt is deferred until those flows end. Help or Preferences exposes an explicit install action when the browser makes one available, with platform instructions where it does not.

Connection feedback is concise. Offline state receives one compact persistent indicator; a pending change receives a local marker at the affected task. When project-task and project-comment queues are implemented later, they use the same local-marker and aggregate-sync pattern. Routine success is a toast, not another persistent banner. Announcements stay online-only.

An available service-worker update is announced once for that waiting worker. Reloading after accepting the update, signing in through Google, or manually refreshing must not recreate the same update notice.

### Component quality

All interactive components share focus-visible, hover, pressed, disabled, and loading states. Touch targets remain practical on mobile. Loading and empty states explain the situation and offer a single relevant next action. Existing semantic status colors remain reserved for status and priority rather than ornamental use.

The visual pass includes dark-mode contrast failures already identified in the project gate. It also includes long names, long task titles, zero-data states, warning banners, cards beside page-local sidebars, and mobile bottom-navigation clearance.

## Architecture

The following small units keep concerns isolated:

- `WelcomeGate`: decides whether the current account needs the welcome and validates return destinations.
- `WelcomeScreen`: renders one role-aware first-use page and starts or skips the tour.
- `GuidedTour`: selects role and viewport steps, controls route progress, focus, and return navigation.
- `TourTarget`: provides stable, semantic markers for elements that a desktop tour may reference.
- `AppShell`: owns global rail/drawer state, hover intent, mobile modal behavior, and shared motion tokens.
- `StatusSurfaceStack`: owns placement and priority of non-modal PWA status surfaces.
- Existing page layouts: keep ownership of their in-flow sidebars and mobile stacking rules.

The welcome marker is deliberately separate from the offline IndexedDB cache because signing out purges account-cached data. Tour state is transient except for the welcome marker; a tour can always be started manually from Help.

## Validation

Focused automated coverage will verify:

- welcome visibility, account scoping, unavailable-storage behavior, valid return destinations, and completion;
- Help tour replay and correct return navigation;
- role-specific desktop and mobile tour steps, missing-target fallback, focus, Skip, Escape, and no data mutation;
- desktop hover/focus drawer timing and Escape behavior;
- mobile drawer focus containment and backdrop behavior;
- page-local sidebar layout behavior at mobile and desktop breakpoints;
- status stack ordering and welcome/tour prompt suppression;
- reduced-motion variants and dark-mode contrast fixes.

Playwright using Helium will visually inspect Student, Instructor, and Administrator portals at desktop and mobile sizes. It will cover welcome, tour, global drawer, local page tools, task/project/course pages, PWA status surfaces, dialogs, long content, dark mode, and reduced motion. Browser console errors and layout clipping are defects to fix before completion.

After the feature work, the relevant focused checks, full `npm run gate`, and `codex review --uncommitted` must pass. A gate failure, including an unrelated pre-existing failure, keeps this work from being reported ready until it is resolved or the user changes the acceptance requirement.
