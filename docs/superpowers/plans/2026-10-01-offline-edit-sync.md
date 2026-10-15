# Offline Edit Sync Implementation Plan

> For agentic workers: REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Add safe, account-scoped offline reads and synchronization for personal tasks and project-workspace task or comment edits while keeping announcements online-only.

**Architecture:** Vite PWA keeps caching the static application shell. A typed IndexedDB store owns user-scoped cached records and commands, while domain command functions apply optimistic changes, synchronize in order when the app regains connectivity, and surface conflicts rather than overwriting server state.

**Tech Stack:** React 19, TypeScript 6, Vite PWA, Supabase RLS and Realtime, Vitest, idb, and Playwright MCP with Helium.

**Spec:** docs/superpowers/specs/2026-10-01-offline-edit-sync-design.md

## Current implementation boundary

- Personal-task caching, queued edits, synchronization, and conflict recovery are implemented.
- Project-workspace caching, project-task and project-comment queues, ordered synchronization, stale-revision conflict recovery, and account-scoped cache fallback are implemented.

## Global Constraints

- Keep announcements online-only; do not queue global, course, or project announcements.
- Do not cache authenticated Supabase responses in Workbox Cache Storage.
- Keep caches and queued commands isolated by Supabase account ID and remove them on sign-out.
- Server RLS remains authoritative when queued work synchronizes.
- Preserve current task-authority rules and emit project activity only after a server-accepted project task mutation.

## Review Focus

- A shared browser must not show data or pending edits from a previous account.
- A task changed remotely while offline must not be overwritten by an older local mutation.
- A project leader who loses membership or authority before reconnecting must see a recoverable sync failure.
- A temporary locally created task or comment must synchronize once, without duplicate rows after reload or retry.
- Offline announcement controls must never create a pending command.

---

### Task 1: Typed account-scoped offline storage

**Files:**
- Modify: package.json
- Create: src/lib/offline/db.ts
- Create: src/lib/offline/offlineStore.ts
- Create: src/lib/offline/offlineStore.test.ts

**Interfaces:**
- Produces an OfflineStore with loadResource, saveResource, enqueueMutation, listMutations, updateMutation, removeMutation, and purgeAccount methods.
- Each method requires an account ID and rejects records whose account scope does not match.

- [ ] Add idb and a browser-compatible IndexedDB test implementation.
- [ ] Write failing storage tests for resource partitioning, FIFO mutation order, atomic optimistic snapshot plus queue persistence, and purgeAccount.
- [ ] Implement the typed DevSched IndexedDB schema with cachedResources and pendingMutations stores plus account and lifecycle indexes.
- [ ] Run the storage tests and confirm no account can retrieve another account's records.

### Task 2: Session lifecycle and safe offline route data

**Files:**
- Modify: src/hooks/useAuth.ts
- Modify: src/hooks/useTasks.ts
- Modify: src/hooks/useTasks.test.tsx
- Create: src/hooks/useOfflineResource.ts

**Interfaces:**
- useOfflineResource receives the authenticated account and resource scope, loads a cached snapshot first, persists a successful network snapshot, and retains cached data on network failure.
- useAuth calls OfflineStore.purgeAccount on SIGNED_OUT before presenting a different account's state.

- [ ] Write failing hook tests for cached task display offline, fresh network replacement online, failed fetch retaining cached rows, and account change clearing cached data.
- [ ] Refactor useTasks to use the resource cache while retaining current request-version and realtime-refresh behavior.
- [ ] Keep the Offline route only for never-cached routes; do not redirect an existing protected route solely because it is offline.
- [ ] Run task and authentication hook tests.

### Task 3: Personal-task command queue and optimistic synchronization

**Files:**
- Create: src/features/tasks/offlineTaskCommands.ts
- Create: src/features/tasks/offlineTaskCommands.test.ts
- Modify: src/hooks/useTasks.ts
- Modify: src/components/OfflineIndicator.tsx

**Interfaces:**
- queuePersonalTaskCreate, queuePersonalTaskUpdate, and queuePersonalTaskDelete return a local task plus a mutation lifecycle.
- syncPendingMutations(accountId) replays commands sequentially and returns completed, pending, and needs-attention counts.

- [ ] Write failing tests for offline create, update, delete, reload persistence, one-time replay, network retry, and server rejection.
- [ ] Implement local UUID creation, optimistic overlay application, and pending command persistence.
- [ ] Synchronize personal task updates and deletes with the base updated_at revision condition; classify no matching row as Needs attention.
- [ ] Show a pending marker on tasks and a saved-locally confirmation.
- [ ] Run the personal task and task-hook tests.

### Task 4: Project task and comment command boundaries

**Files:**
- Create: src/features/projects/offlineProjectCommands.ts
- Create: src/features/projects/offlineProjectCommands.test.ts
- Modify: src/features/projects/ProjectWorkspaceScreen.tsx
- Modify: src/features/projects/ProjectComments.tsx
- Modify: src/features/projects/ProjectTaskEditor.tsx

**Interfaces:**
- Project commands cover supported task create, update, status, assignment, delete, and comment create, update, delete operations.
- A successful project task command records its matching project activity after the task write succeeds.

- [ ] Write failing tests for an offline task status update, comment creation, lost authority rejection, stale revision conflict, and no duplicate activity after retry.
- [ ] Route supported project writes through the shared queue and retain existing permission checks as immediate UI guidance.
- [ ] Use current RLS and base revision conditions during synchronization; preserve rejected commands for resolution.
- [ ] Keep announcements outside these command functions and verify no ProjectAnnouncements path calls enqueueMutation.
- [ ] Run project-feature tests.

### Task 5: Sync controller, conflict UI, and online-only controls

**Files:**
- Create: src/hooks/useOfflineSync.ts
- Create: src/components/OfflineSyncPanel.tsx
- Create: src/components/OfflineSyncPanel.test.tsx
- Modify: src/App.tsx
- Modify: src/components/OfflineIndicator.tsx
- Modify: affected course, admin, announcement, grading, roster, and upload controls

**Interfaces:**
- useOfflineSync observes account identity, online, focus, and explicit retry events, then runs one synchronization loop per account.
- OfflineSyncPanel displays pending and needs-attention commands with Refresh, Keep as draft, Retry, and Discard actions.

- [ ] Write failing tests for reconnect sync, manual retry, conflict display, and announcements disabled while offline.
- [ ] Implement one-at-a-time synchronization with in-flight locking, backoff only for transient network errors, and precise success/error toasts.
- [ ] Add Requires an internet connection behavior to excluded mutation controls without hiding their existing permissions.
- [ ] Mount the sync panel in the authenticated application shell.
- [ ] Run component and hook tests.

### Task 6: PWA cache boundary and end-to-end verification

**Files:**
- Modify: vite.config.ts
- Modify: scripts/verify-pwa.py
- Modify: .github/workflows/deploy.yml
- Create: scripts/test-offline-sync.mjs

**Interfaces:**
- Workbox precaches only static application resources and does not runtime-cache Supabase APIs.
- The deployment workflow runs npm run verify:pwa after building before FTP upload.

- [ ] Write a failing build-artifact assertion proving the service worker does not include the broad Supabase runtime-cache rule while it retains navigation fallback and static precache.
- [ ] Remove that runtime rule and retain the existing manifest, service-worker, push-worker, and SPA fallback behavior.
- [ ] Add a deployment gate for npm run verify:pwa.
- [ ] Build the app, run the PWA verifier, and use Playwright with Helium to test cached reload, offline personal-task edit, queue persistence through reload, reconnect sync, conflict handling, and online-only announcements.
- [ ] Run npm run gate and codex review --uncommitted. Commit only with explicit user authorization.
