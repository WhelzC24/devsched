# CDN worker recovery implementation plan

> For agentic workers: use superpowers:executing-plans for this authorized recovery change. No hosting security changes, publication or migration are part of this plan.

**Goal:** Automatically recover service-worker update checks when Hostinger's normal browser verification expires, without replacing the main page or interrupting edits/offline queues.

**Architecture:** A confirmed HTTP 403 Hostinger HTML challenge triggers one same-origin recovery frame. The network-only static page under `/api/` completes normal verification and sends a nonce-bound ready message. The parent retries registration/update, keeping the existing user-approved update activation flow. Frame timeout, unavailable storage, offline/hidden tabs and repeated failures never trigger redirect loops; manual verification is an explicit fallback.

**Stack:** Existing React/Vite/Workbox, native service-worker APIs, browser messaging. No Supabase changes, external proxy, provider migration or challenge-token fabrication.

**Spec:** Existing SPEC.md PWA/offline isolation, user-friendly prompts and preserved unsynchronized work; user explicitly chose Hostinger and authorized recovery automation. Production probes confirmed a failed worker update recovers after normal verification finishes in a same-origin frame. This does not remove the CDN policy or guarantee unattended completion of future interactive challenges.

## Scope and safety

- Recovery never navigates/reloads the editing page, clears storage, unregisters a worker, mutates offline queues or starts a second React/Auth app.
- Trigger only on an actual same-origin worker fetch returning HTTP 403 and the recognizable Hostinger challenge. Ordinary 403/404/500, missing connectivity and arbitrary HTML do not qualify.
- One in-flight recovery; automatic attempts share a ten-minute browser cooldown. Failed/unavailable cooldown persistence fails closed for automation and leaves manual verification available.
- Check message origin, exact frame source and per-attempt cryptographic nonce. Remove the frame, message handler and timers on completion, failure and unmount.
- Pause hidden/offline checks; check on foreground/reconnect and periodically, with throttling and caught promises. No endless background polling.
- Recovery/install does not activate a waiting worker automatically. Preserve the existing update prompt and reload only after acceptance.
- Standalone recovery assets stay out of precache and navigateFallback. The existing old worker already excludes `/api` navigations, making this path useful for existing clients once they receive the application change.
- Existing clients running older code cannot gain automation until they load the new build. The verified manual network recovery remains the initial upgrade path for already-stuck clients.

## Tasks

### 1. Detect and verify the CDN challenge

Files: `src/lib/pwa/cdnRecovery.ts`, colocated tests, `public/api/pwa-recovery.html`, `public/api/pwa-recovery.js`.

- [x] Write failing tests for challenge identification, same-origin restriction, nonce/source/origin binding, timeout/abort cleanup, single flight, cooldown, unavailable storage and offline behavior.
- [x] Implement the recovery primitive and minimal standalone page. Tokens are ephemeral verification-message identifiers, never credentials or provider clearance values.
- [x] Test the standalone page's real script: iframe ready signal, manual top-level completion, malformed nonce and no redirects/auth work.

### 2. Integrate recovery with worker lifecycle

Files: `src/hooks/useWorkerRecovery.ts`, tests, `src/components/UpdateToast.tsx`, existing tests.

- [x] Write failing tests for rejected updates/initial registration, normal updates, foreground/online handling, cleanup, bounded fallback feedback and recovered waiting-worker activation.
- [x] Replace the uncaught hourly update call with a lifecycle-managed updater. Retry after verified frame completion; monitor recovered registrations even if Workbox's original registration failed.
- [x] Preserve update identity/suppression semantics and user acceptance; avoid duplicate notices and stale work after unmount.

### 3. Verify configuration and browser behavior

Files: `vite.config.ts`, `scripts/verify-pwa.py`, QA evidence, TASKS.md.

- [x] Exclude recovery assets from precache, assert they are emitted and `/api` remains network-only, and retain origin no-cache headers for recovery files.
- [x] Run focused tests, full application gate, repository validation and required Codex review; fix actionable findings and rerun affected checks.
- [x] Use Playwright on the built app to simulate 403 -> normal frame verification -> successful worker update, timeout/spoofed message/offline paths, and preservation of entered form text. Capture desktop/mobile layouts. Include Lighthouse MCP and mobile-mcp connectivity; disclose unavailable live/device coverage.
- [x] Record the live iframe proof separately from local simulated automation. Commit verified work locally. Publishing/PR/merge and live acceptance of newly deployed automation require explicit authorization.
