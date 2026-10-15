# Offline Edit Sync Design

## Goal

Let a signed-in user reopen previously visited DevSched screens without a network connection, edit supported personal tasks and project-workspace tasks or comments locally, and have those changes synchronize once the application is online again.

## Root cause and current state

Vite PWA already precaches the application shell, generated chunks, manifest, service worker, and icons. The live site has a valid manifest and active worker. The missing capability is durable user data and write synchronization:

- useTasks discards its in-memory tasks when a Supabase read fails, so a cached shell can load without useful task data.
- mutations call Supabase directly from hooks and feature screens; no durable queue records a failed offline edit.
- Workbox currently matches every Supabase URL for runtime caching. Cache Storage is not account-aware, so it is unsuitable for authenticated DevSched data on a shared browser.
- Protected routes do not redirect an offline user. Only an unmatched URL routes to Offline, so the supported route shell can remain available.

## Scope

The implemented phase supports account-scoped offline data and queued mutations for personal tasks, project tasks, and project comments. Project tasks support create, edit, status change, assignment, and delete; project comments support create, edit, and delete. A previously visited project workspace loads from its account-scoped cache if its network read fails.

Announcements are explicitly online-only. The application must never place global, course, or project announcements in the queue or later publish them after an offline period.

The first release does not queue course enrollment, roster updates, course or project creation, group-leader transfers, assignment creation, submissions or file uploads, grades, profile changes, notification settings, push subscriptions, administration, or institutional events. These operations depend on live permissions, transactional server state, external files, or immediate audience delivery. Their controls remain visible while offline but explain that a connection is required.

## Architecture

### Static shell and cached reads

Keep Vite PWA precaching for the HTML shell, route chunks, styles, icons, and push worker. Remove the broad Supabase Workbox runtime-cache rule. Store only selected authenticated records in IndexedDB, partitioned by account ID and data scope. A task hook loads that account's cached task snapshot before attempting the network, writes a fresh snapshot after a successful network read, and keeps the cached snapshot after a network error.

### IndexedDB stores

Use the idb package for a typed DevSched offline database with:

- cachedResources: key is account ID plus a resource scope, value contains a schema version, saved timestamp, and normalized record snapshot.
- pendingMutations: key is a client-generated mutation ID; indexes identify the account, lifecycle state, and creation order.

Every entry includes the signed-in account ID. On SIGNED_OUT, the app purges that account's cached resources and pending mutations. On SIGNED_IN, it loads only records for that account. No cached Supabase response is shared between accounts.

### Mutation envelope

Each queued mutation contains the account ID, entity kind, operation, client mutation ID, record ID, payload, optional base updated_at revision, optional local temporary ID, creation time, retry count, and lifecycle state.

The client applies the intent optimistically to the local snapshot, persists the snapshot and mutation in one IndexedDB transaction, then shows Saved locally - waiting to sync. Local temporary UUIDs allow task and comment creation to render before the server assigns its authoritative timestamps.

### Synchronization

The sync controller runs after a matching user session is restored, on online, focus, explicit Sync now, and after a successful supported mutation. It processes one account's queue in creation order and sends operations through domain-specific command functions rather than replaying raw Supabase requests.

Network failures leave the command pending. A successful response replaces the optimistic entity with the authoritative row and removes the command. RLS, validation, deleted-project, lost-membership, and stale-revision failures enter a Needs attention state; they are never retried automatically or silently discarded.

Task and comment updates use the cached updated_at value as an optimistic-concurrency condition. A command that no longer matches its base revision is a conflict. The resolution UI offers Refresh, Retry when it is safe, and Discard for project changes; personal tasks also offer Keep local copy as a draft. It must not overwrite another user's server edit.

Project-task command functions write project activity only after the corresponding task mutation succeeds. Realtime notifications and activity therefore occur once, on successful synchronization, rather than when an offline intent is first recorded.

Do not use service-worker Background Sync for authenticated Supabase writes. The worker does not own a trusted, current user session or the account-specific conflict UI. Synchronization happens while the app is open.

## User experience

The existing offline indicator becomes actionable:

- It reports cached-data availability and the number of unsynced edits.
- Supported forms and task cards remain editable while offline and display a pending-sync marker.
- The app exposes a compact Sync changes panel with retry, discard, and conflict actions.
- Online-only controls remain available enough to explain their constraint, but their submit action is disabled with Requires an internet connection.
- A reconnect starts synchronization and reports the number completed or needing attention.

## Security and correctness

- The server remains the authorization authority. Offline permission checks only guide the interface; sync rechecks the current RLS policy.
- No announcements are queued.
- Cache and queue records are account-scoped and removed on sign-out or account switch.
- Supabase API responses are not cached by the service worker.
- Queue entries never contain passwords, access tokens, push subscriptions, decrypted profile PII, or uploaded files.

## Acceptance criteria

1. A user who previously visited a supported route can reopen it offline and see their last cached task data.
2. A supported task or comment edit survives a page reload while offline and is visibly pending.
3. Reconnection syncs each accepted command once and updates the UI with the server row.
4. A denied or stale command stays visible as needing attention and cannot overwrite newer server data.
5. Signing out or switching accounts exposes no prior account's cached data or queued edits.
6. Announcements remain online-only and cannot enter the queue.
7. Production build continues to emit and register the manifest and service worker.
