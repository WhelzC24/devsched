# PWA Experience and Guided Tour Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make DevSched feel like a calm, dependable academic PWA through a first-use welcome, replayable role-aware tour, hover global drawer, coordinated status surfaces, and responsive visual fixes.

**Architecture:** A small `guidance` feature owns account-scoped welcome state, safe return locations, role-specific tour steps, and the tour overlay. The existing App Shell owns the desktop hover drawer and mobile modal drawer; page-level sidebars stay within `PageLayout`. A single status stack coordinates PWA prompts while Sonner occupies a separate toast lane.

**Tech Stack:** React 19, TypeScript, React Router 7, Framer Motion, Bootstrap 5, Sass, Sonner, Vite PWA, Vitest, Testing Library, Playwright MCP using Helium.

**Spec:** `docs/superpowers/specs/2026-10-01-pwa-experience-design.md`

## Global Constraints

- Preserve DevSched's Registrar visual system in `DESIGN.md`: compact, institutional, maroon, warm surfaces, and status color only for semantic state.
- Add no dependency for welcome, tour, drawer, or status coordination; use the existing React, Router, Framer Motion, Sass, Modal, and Sonner stack.
- Store the first-use marker only in `localStorage` under `devsched.welcome.v1.<account-id>`; do not add a Supabase migration or profile field.
- Required student profile onboarding remains before the welcome gate.
- The Help action replays the tour only. It does not clear or replay the welcome automatically.
- Desktop global navigation is a 68 px hover/focus rail that opens a 256 px overlay drawer. Page-local sidebars remain in-flow on desktop and stack above content on mobile.
- Use the approved motion values: 120-140 ms interaction, 220 ms desktop drawer, 240 ms mobile drawer, 180 ms backdrop, 160 ms major route transition, and 120 ms desktop drawer leave grace.
- Suppress nonessential transforms, staggers, glow, and looping motion under `prefers-reduced-motion`.
- Keep announcement publishing online-only. Do not add announcement queueing.
- Do not commit, push, open a pull request, or deploy unless the user explicitly authorizes it.

## Review Focus

- Storage blocked or throwing: the welcome must be suppressed for the current authenticated session rather than trapping a user in a repeat loop. Covered in Task 1 and Task 3.
- An external, malformed, role-protected, or recursive `returnTo` value: welcome and tour must return only to a permitted internal route. Covered in Task 1 and Task 3.
- A tour target missing because a page has no data or is still loading: show the fallback explanation and retain usable Skip and close controls. Covered in Task 2.
- Rapid pointer leave, re-entry, and keyboard focus changes in the desktop rail: the drawer must not flicker, close while focused, or leave an invisible pointer-capturing region. Covered in Task 4.
- A waiting service worker across reload or OAuth return: one worker version gets one update prompt and a later worker version can still prompt. Covered in Task 5.

---

## File Structure

- `src/features/guidance/guidance.ts`: pure welcome storage, safe-route, and role-tour-step functions.
- `src/features/guidance/GuidanceProvider.tsx`: tour state and the `useGuidance()` public interface.
- `src/features/guidance/GuidedTour.tsx`: accessible desktop callout and mobile bottom-sheet tour presentation.
- `src/features/guidance/WelcomeGate.tsx`: redirects unseen signed-in accounts to the welcome route.
- `src/features/guidance/WelcomeScreen.tsx`: first-use role-aware welcome UI.
- `src/features/guidance/*.test.ts(x)`: guidance domain, provider, tour, gate, and welcome tests.
- `src/features/app-shell/useDesktopDrawer.ts`: pointer/focus state machine and 120 ms leave grace.
- `src/features/app-shell/useDesktopDrawer.test.tsx`: timer and keyboard behavior tests.
- `src/features/app-shell/AppShell.tsx`: global rail/drawer markup, mobile focus containment, guidance target markers, and page transition placement.
- `src/features/app-shell/useSidebarTransition.ts`: mobile transition constant aligned to 240 ms.
- `src/components/StatusSurfaceStack.tsx`: shared fixed PWA status-surface owner.
- `src/components/StatusSurfaceStack.test.tsx`: visual suppression and stack order tests.
- `src/components/InstallPrompt.tsx`, `src/components/NotificationPermissionPrompt.tsx`, `src/components/OfflineSyncPanel.tsx`, `src/components/UpdateToast.tsx`: stack-aware PWA prompt behavior.
- `src/components/UpdateToast.test.tsx`: one-update-per-waiting-worker regression coverage.
- `src/pages/Help.tsx`: replay-tour entry point.
- `src/pages/Dashboard.tsx`, `src/pages/Tasks.tsx`, `src/pages/Courses.tsx`, `src/pages/Projects.tsx`, `src/pages/InstructorDashboard.tsx`, `src/pages/AdminDashboard.tsx`: stable read-only `data-tour-target` anchors at their existing top-level feature surfaces.
- `src/App.tsx`: protected welcome route, guidance provider, stack composition, and top-end Sonner lane.
- `src/components/PageTransition.tsx`: 160 ms major-route transition.
- `src/index.scss`: central motion and layer tokens, global drawer, tour, status-stack, page-sidebar responsive rules, and token-safe dark-outline contrast.

## Task 1: Guidance domain primitives

**Files:**
- Create: `src/features/guidance/guidance.ts`
- Create: `src/features/guidance/guidance.test.ts`

**Interfaces:**
- Consumes: `Role` from `src/components/navConfig.ts`.
- Produces: `GuidanceLocation`, `TourStep`, `WelcomeStorageResult`, `welcomeStorageKey(accountId)`, `readWelcomeState(accountId, storage)`, `markWelcomeSeen(accountId, storage)`, `safeGuidanceReturnTo(candidate, role)`, and `tourStepsForRole(role)`.

- [ ] **Step 1: Write failing tests for storage, return routes, and role steps**

```ts
expect(welcomeStorageKey('student-1')).toBe('devsched.welcome.v1.student-1')
expect(readWelcomeState('student-1', storage)).toEqual({ seen: false, persistent: true })
expect(safeGuidanceReturnTo('https://outside.example', 'student')).toBe('/dashboard')
expect(tourStepsForRole('instructor').map(step => step.id)).toEqual([
  'navigation', 'dashboard', 'courses', 'projects-and-announcements', 'notifications',
])
```

Include distinct-account behavior, a `Storage` implementation that throws, `/welcome` recursion, an admin-only route for a student, and the approved Student, Instructor, and Administrator step sets.

- [ ] **Step 2: Run the new domain tests to verify they fail**

Run: `npm test -- src/features/guidance/guidance.test.ts`

Expected: FAIL because the guidance module does not exist.

- [ ] **Step 3: Implement the pure guidance interfaces in `src/features/guidance/guidance.ts`**

Use route objects with `pathname`, `search`, and optional `targetId`. Permit only the role's existing routes and known dashboard tabs. Treat unavailable storage as `{ seen: false, persistent: false }`; callers suppress repeat display in session memory. The role step maps must navigate only to read-only overview/list/tab surfaces and must never contain a mutation URL.

- [ ] **Step 4: Run the domain tests to verify they pass**

Run: `npm test -- src/features/guidance/guidance.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit Task 1 only if explicitly authorized**

Stage only the Task 1 files and use: `feat: add guidance domain primitives`.

## Task 2: Replayable guided tour

**Files:**
- Create: `src/features/guidance/GuidanceProvider.tsx`
- Create: `src/features/guidance/GuidedTour.tsx`
- Create: `src/features/guidance/GuidedTour.test.tsx`
- Modify: `src/App.tsx`
- Modify: `src/pages/Help.tsx`
- Modify: `src/features/app-shell/AppShell.tsx`
- Modify: `src/pages/Dashboard.tsx`
- Modify: `src/pages/Tasks.tsx`
- Modify: `src/pages/Courses.tsx`
- Modify: `src/pages/Projects.tsx`
- Modify: `src/pages/InstructorDashboard.tsx`
- Modify: `src/pages/AdminDashboard.tsx`
- Modify: `src/index.scss`

**Interfaces:**
- Consumes: Task 1's `TourStep`, `safeGuidanceReturnTo`, and `tourStepsForRole`; Router location/navigation; authenticated user role.
- Produces: `GuidanceProvider`, `useGuidance(): { isGuidanceVisible: boolean; startTour(returnTo?: GuidanceLocation): void; closeTour(): void }`, and `data-tour-target` markers.

- [ ] **Step 1: Write failing provider and tour tests**

```tsx
render(<GuidanceProvider><Help /></GuidanceProvider>)
await user.click(screen.getByRole('button', { name: 'Start product tour' }))
expect(screen.getByRole('dialog', { name: /devsched tour/i })).toHaveTextContent('1 of 5')

await user.keyboard('{Escape}')
expect(mockNavigate).toHaveBeenCalledWith('/help')
```

Add tests for Student, Instructor, and Administrator step selection; Back and Next route changes; Skip; Help replay return; absent tour target fallback; and a mobile media-query render that uses a bottom sheet rather than an anchored callout.

- [ ] **Step 2: Run the guidance presentation tests to verify they fail**

Run: `npm test -- src/features/guidance/GuidedTour.test.tsx`

Expected: FAIL because the provider, tour, and Help action do not exist.

- [ ] **Step 3: Implement `GuidanceProvider` and `GuidedTour`**

Mount the provider once around protected application routes in `src/App.tsx`. `startTour` records a sanitized `GuidanceLocation`, derives the current role's ordered steps, and navigates to each step's route. The overlay must expose its progress and controls through a dialog role, focus its controls on open, support Escape, and restore the saved return route on Skip or completion.

On desktop, find the current step's `data-tour-target`, apply a temporary target-highlight class, and position a small callout beside its bounding rectangle. If no target is available after the page has rendered, center the same copy as a fallback. On a narrow viewport, render the same controls in an in-flow bottom sheet above the mobile navigation. Neither version allows data mutation.

- [ ] **Step 4: Add stable read-only tour targets and the Help trigger**

Add the agreed targets to existing structural surfaces only: global navigation, Student dashboard summary, task board, course list, project list, notification button, Instructor dashboard, and Administrator workspace. Reuse a stable Administrator workspace target while its read-only `tab` query changes. Add **Start product tour** near Help's keyboard-shortcuts section and call `startTour({ pathname: '/help', search: '' })`.

- [ ] **Step 5: Run the tour tests to verify they pass**

Run: `npm test -- src/features/guidance/GuidedTour.test.tsx`

Expected: PASS.

- [ ] **Step 6: Commit Task 2 only if explicitly authorized**

Stage only Task 2 files and use: `feat: add replayable role-aware product tour`.

## Task 3: First-use welcome route and gate

**Files:**
- Create: `src/features/guidance/WelcomeGate.tsx`
- Create: `src/features/guidance/WelcomeScreen.tsx`
- Create: `src/features/guidance/WelcomeGate.test.tsx`
- Create: `src/features/guidance/WelcomeScreen.test.tsx`
- Modify: `src/App.tsx`
- Modify: `src/index.scss`

**Interfaces:**
- Consumes: Task 1's welcome storage and return-route interfaces; Task 2's `useGuidance()`; `useAuth()` and React Router.
- Produces: `WelcomeGate({ children }: { children: ReactNode })` and the protected `/welcome` route.

- [ ] **Step 1: Write failing gate and screen tests**

```tsx
renderWithAuthAndRouter(<WelcomeGate><div>Workspace</div></WelcomeGate>, {
  user: studentUser, path: '/tasks', storage: emptyStorage,
})
expect(screen.getByRole('heading', { name: /welcome to devsched/i })).toBeInTheDocument()

await user.click(screen.getByRole('button', { name: 'Open my workspace' }))
expect(storage.getItem('devsched.welcome.v1.student-1')).toBe('seen')
expect(mockNavigate).toHaveBeenCalledWith('/tasks', { replace: true })
```

Cover onboarding precedence, seen account bypass, a different account seeing welcome, unavailable storage staying suppressed only for the active session, unsafe return fallback, each role's three capability summaries, Skip, and **Take a quick tour** invoking `startTour` after marking welcome complete.

- [ ] **Step 2: Run the welcome tests to verify they fail**

Run: `npm test -- src/features/guidance/WelcomeGate.test.tsx src/features/guidance/WelcomeScreen.test.tsx`

Expected: FAIL because the route, gate, and screen do not exist.

- [ ] **Step 3: Implement `WelcomeGate` and `WelcomeScreen`**

Place `WelcomeGate` inside the existing protected root route and add a separate protected `/welcome` route outside `Layout` so the welcome owns the full screen. Keep `ProtectedRoute`'s existing `needsOnboarding` behavior first. `WelcomeGate` only redirects unseen accounts and never redirects the welcome route itself.

`WelcomeScreen` must have one role-aware heading, three concise capability summaries, **Open my workspace**, **Take a quick tour**, and **Skip for now**. Both exit choices persist completion before navigation. The tour button also persists completion before calling `startTour`, preventing a gate loop on its first tour route. Do not mount ordinary PWA prompts while this route is active.

- [ ] **Step 4: Run the welcome tests to verify they pass**

Run: `npm test -- src/features/guidance/WelcomeGate.test.tsx src/features/guidance/WelcomeScreen.test.tsx`

Expected: PASS.

- [ ] **Step 5: Commit Task 3 only if explicitly authorized**

Stage only Task 3 files and use: `feat: add first-use DevSched welcome`.

## Task 4: Global hover drawer, mobile drawer, and motion contract

**Files:**
- Create: `src/features/app-shell/useDesktopDrawer.ts`
- Create: `src/features/app-shell/useDesktopDrawer.test.tsx`
- Modify: `src/features/app-shell/AppShell.tsx`
- Modify: `src/features/app-shell/useSidebarTransition.ts`
- Modify: `src/components/PageTransition.tsx`
- Modify: `src/App.tsx`
- Modify: `src/index.scss`

**Interfaces:**
- Consumes: existing navigation sections, `useSidebarTransition`, `PageLayout`, and `PageTransition`.
- Produces: `useDesktopDrawer(): { isOpen: boolean; onPointerEnter(): void; onPointerLeave(): void; onFocusCapture(): void; onBlurCapture(event): void; onKeyDown(event): void }` and shared Sass/CSS motion and layer tokens.

- [ ] **Step 1: Write failing desktop-drawer hook tests**

```tsx
const { result } = renderHook(() => useDesktopDrawer())
act(() => result.current.onPointerEnter())
expect(result.current.isOpen).toBe(true)
act(() => result.current.onPointerLeave())
act(() => vi.advanceTimersByTime(119))
expect(result.current.isOpen).toBe(true)
act(() => vi.advanceTimersByTime(1))
expect(result.current.isOpen).toBe(false)
```

Test focus opening, re-entry before the 120 ms deadline, Escape close, timer cleanup on unmount, and that moving focus between drawer descendants does not close it.

- [ ] **Step 2: Run the drawer tests to verify they fail**

Run: `npm test -- src/features/app-shell/useDesktopDrawer.test.tsx`

Expected: FAIL because the hook does not exist.

- [ ] **Step 3: Implement the desktop rail as an overlay drawer and align mobile behavior**

Use the new hook for the desktop rail. Keep the 68 px rail as the pointer entry area and render the 256 px drawer as an overlay with transform/opacity rather than `width: max-content`; page content retains its 68 px clearance and never reflows. Keep labels, section labels, and badges in the DOM using visibility/opacity/transform rather than `display` toggles.

Set mobile `SIDEBAR_CLOSE_ANIMATION_MS` to 240 and align its transform/backdrop timings to the spec. Make the mobile drawer modal: focus the close control or first link, trap Tab within the panel, return focus to the menu button on close, and make main content inert while open. Keep the desktop drawer non-modal.

Move App Shell inline CSS into `src/index.scss`, define named motion and z-index custom properties, and preserve existing role navigation. Keep `.page-context-layout` and `.page-context-sidebar` in normal flow; verify their existing mobile stack remains before main content instead of creating another drawer.

Wrap only major lazy route content in `PageTransition` and lower its normal transition to 160 ms. Reduced motion remains immediate and does not stagger cards or rows.

- [ ] **Step 4: Run the drawer and route-transition checks to verify they pass**

Run: `npm test -- src/features/app-shell/useDesktopDrawer.test.tsx && npm run lint && npx tsc -b`

Expected: PASS with no new lint warnings.

- [ ] **Step 5: Commit Task 4 only if explicitly authorized**

Stage only Task 4 files and use: `feat: refine global navigation motion`.

## Task 5: Status surface stack and update-prompt regression fix

**Files:**
- Create: `src/components/StatusSurfaceStack.tsx`
- Create: `src/components/StatusSurfaceStack.test.tsx`
- Modify: `src/App.tsx`
- Modify: `src/components/InstallPrompt.tsx`
- Modify: `src/components/NotificationPermissionPrompt.tsx`
- Modify: `src/components/OfflineSyncPanel.tsx`
- Modify: `src/components/UpdateToast.tsx`
- Modify: `src/components/UpdateToast.test.tsx`
- Modify: `src/index.scss`

**Interfaces:**
- Consumes: `useGuidance().isGuidanceVisible`, existing install/push/offline hooks, Vite PWA registration, and Sonner.
- Produces: `StatusSurfaceStack({ suppressed }: { suppressed: boolean })`; `suppressed?: boolean` props for install, notification, offline-sync, and update presentation; `updateNoticeKey(waitingWorkerUrl: string): string`.

- [ ] **Step 1: Write failing stack and update-regression tests**

```tsx
render(<StatusSurfaceStack suppressed />)
expect(screen.queryByText('Install DevSched')).not.toBeInTheDocument()
expect(window.addEventListener).toHaveBeenCalledWith('beforeinstallprompt', expect.any(Function))

expect(updateNoticeKey('https://devsched.dcsbisu.com/sw.js?v=42'))
  .toBe('devsched.update-notice.https://devsched.dcsbisu.com/sw.js?v=42')
```

Cover normal stack order, removal of `position-fixed` from the offline child, suppression during welcome/tour while the install listener remains active, a top-end Sonner configuration, one prompt for one waiting-worker URL, clear-on-controller-change, and a distinct later worker URL receiving a new prompt.

- [ ] **Step 2: Run the stack and update tests to verify they fail**

Run: `npm test -- src/components/StatusSurfaceStack.test.tsx src/components/UpdateToast.test.tsx`

Expected: FAIL because the status stack and waiting-worker identity behavior do not exist.

- [ ] **Step 3: Implement status ownership and waiting-worker identity**

Keep the stack mounted for every authenticated non-offline route, but pass `suppressed` while welcome or tour is visible. `InstallPrompt` must always listen for the native install event; suppression affects rendering only. Move `OfflineSyncPanel` from its own fixed positioning into the stack.

Place Sonner at `top-right` below the fixed header with a safe-area-aware mobile offset. Place the status stack at the lower end above the mobile navigation. Define the layer values in `src/index.scss` so modal dialogs remain above both.

For `UpdateToast`, obtain the waiting worker URL from the active registration, store a session marker keyed by that URL before display, and clear that marker after the waiting worker controls the page. This suppresses duplicate notices for the same worker after manual reload or OAuth return without suppressing a later worker version. Preserve the existing failed-update retry behavior.

- [ ] **Step 4: Run the stack and update tests to verify they pass**

Run: `npm test -- src/components/StatusSurfaceStack.test.tsx src/components/UpdateToast.test.tsx`

Expected: PASS.

- [ ] **Step 5: Commit Task 5 only if explicitly authorized**

Stage only Task 5 files and use: `fix: coordinate PWA status surfaces`.

## Task 6: Responsive visual polish and contrast closure

**Files:**
- Modify: `src/index.scss`
- Modify only the source components identified by a failing contrast audit, if token-safe CSS overrides cannot resolve the failure.

**Interfaces:**
- Consumes: tasks 1-5 and the existing `scripts/contrast-audit.cjs` gate.
- Produces: contrast-compliant outline controls, no ordinary repeating glow, and responsive global/page-sidebar/status spacing.

- [ ] **Step 1: Capture baseline contrast failures and visual states**

Run: `npm run verify:contrast`

Record the exact failing selector, foreground, and background for dark outline-secondary and outline-danger controls before changing styles.

- [ ] **Step 2: Adjust token-safe dark control values in `src/index.scss`**

Keep Bootstrap component APIs unchanged. Set dark outline-secondary and outline-danger foreground, border, hover, active, and disabled custom properties to DevSched tokens or measured literal values that meet the audit's text and non-text requirements on dark surfaces. Do not change the semantic meaning of destructive controls.

Remove ordinary looping glow from status UI and apply the approved interaction/motion tokens to buttons, cards, and stable status surfaces. Preserve skeleton pulse only while loading.

- [ ] **Step 3: Run contrast and reduced-motion checks**

Run: `npm run verify:contrast && npm run lint && npx tsc -b`

Expected: PASS with no new lint warnings.

- [ ] **Step 4: Commit Task 6 only if explicitly authorized**

Stage only Task 6 files and use: `fix: polish PWA motion and dark contrast`.

## Task 7: Helium visual QA and final readiness gate

**Files:**
- Modify: only files required to correct defects reproduced during this task.

**Interfaces:**
- Consumes: completed Tasks 1-6, existing demo role accounts, Playwright MCP configured for Helium, and project gate scripts.
- Produces: recorded desktop/mobile acceptance evidence and a clean readiness result.

- [ ] **Step 1: Run the focused automated suite**

Run: `npm test -- src/features/guidance src/features/app-shell/useDesktopDrawer.test.tsx src/components/StatusSurfaceStack.test.tsx src/components/UpdateToast.test.tsx`

Expected: PASS.

- [ ] **Step 2: Run Playwright MCP with Helium across every role and viewport**

Use Student, Instructor, and Administrator accounts at 1440 x 900 and 390 x 844. For every role, inspect the first-use welcome, optional tour, Help replay, desktop hover drawer, keyboard drawer behavior, mobile drawer, page-local sidebar, toasts, status stack, dialogs, long text, and dark mode. Repeat representative screens with reduced motion.

Expected: no clipped callout, obscured action, background focus escape, duplicate update prompt, overlapping fixed surface, console error, or visual contrast regression. Test routes and overlays only; do not create, modify, or delete application data for this visual pass.

- [ ] **Step 3: Fix every reproduced experience defect and repeat its focused test**

For each defect, add or extend the owning Task 1-6 test first, rerun the smallest failing test, apply the minimal source change, and repeat the corresponding viewport check. Preserve the no-announcement-queue constraint.

- [ ] **Step 4: Run the complete gate**

Run: `npm run gate`

Expected: PASS. A contrast, build, lint, test, design, database, or PWA failure blocks readiness.

- [ ] **Step 5: Run final uncommitted review**

Run: `codex review --uncommitted`

Expected: no actionable findings. Fix any verified finding, rerun its affected checks, and repeat review until none remain.

- [ ] **Step 6: Commit Task 7 only if explicitly authorized**

Stage only the completed PWA experience work and use: `feat: improve DevSched PWA experience`.

## Spec Coverage Self-Review

- First-use account/device welcome and required onboarding ordering: Tasks 1 and 3.
- Replayable role-aware, desktop/mobile tour with safe return and missing-target fallback: Tasks 1 and 2.
- Desktop hover drawer, modal mobile drawer, stable in-flow page sidebars, and motion timing: Task 4.
- Coordinated install, push, offline-sync, update, and toast surfaces with no announcement queue: Task 5.
- Dark contrast, motion restraint, responsive polish, all-role Helium QA, complete gate, and code review: Tasks 6 and 7.

The plan introduces no backend dependency, preserves existing role authorization, and keeps every new public interface defined by an owning task before a later task consumes it.
