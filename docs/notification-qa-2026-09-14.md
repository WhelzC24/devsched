# Notification QA, 2026-09-14

## Environment

Chrome DevTools MCP 1.9.0, launched through the installed MCP SDK with an isolated Chromium executable. Local Vite application at 127.0.0.1:5173 connected to the configured Supabase backend. Student, instructor, and admin demo accounts used separate browser contexts. No fake authentication was installed.

## Observations

| Scenario | Evidence | Result |
| --- | --- | --- |
| Personal announcement delivery | Admin inserted one temporary notification for each demo user. Student badge increased from 2 to 3; instructor and admin badges from 0 to 1. Student and instructor dashboard alerts updated. | Pass for delivery; not a test of the broadcast composer or audience filtering |
| Instructor assigns task | Created a temporary course task assigned to the demo student; student inbox and unread badge updated without navigation. | Pass |
| Admin enrolls student | Added the demo student to the temporary course; instructor received New Student Enrolled without refreshing. | Pass |
| Student completes project task | Created and completed a student-owned task in an instructor-owned temporary project. Instructor received Task Completed. Browser process interruption prevented proving immediate rendering for this case; notification was visible after restoring the session. | Database delivery and rendering pass; latency not verified |
| Read a notification in a second tab | Before fix: first tab showed 2 unread while second remained at 3. After loading the fix and repeating the click: both badges and inboxes showed 2 without reloading. | Fixed and browser retested |
| Group leader transfer | Requires two student accounts. Existing test setup provides one. User authorized adding a second, but signup requires email confirmation and Auth admin access is unavailable. | Blocked |
| Broadcast audience filtering | No all-user broadcast sent to real accounts. | Not tested |
| Student joins via class code | Admin enrollment exercised; class-code join not exercised. | Not tested |
| Background OS push | This run exercised in-app notifications. | Not tested |

## Changes and checks

`useNotifications` now reconciles on reconnect and focus, listens for personal read updates and broadcast read records, and uses BroadcastChannel to synchronize read mutations between tabs. No session or credential data is included in the browser message.

Two regression tests cover read reconciliation from another tab, reconnect, and focus. Focused tests, ESLint, TypeScript, and production build passed. The pre-existing suite passed 68 tests before adding the two regression tests.

Required `codex review --uncommitted` was interrupted by the account usage limit; review remains incomplete. No commit, push, deployment, or database policy change was performed.

## Cleanup

Temporary course, project, enrollment, and tasks removed. Follow-up queries confirmed no QA tasks remain. Seven demo notification rows remain because notification deletion did not remove rows under the available application roles. Supabase database access is needed to delete exactly these records:

- 95b61063-3c63-4ddc-ad27-48ba1c1fb607
- e3dcb61c-f1d9-479a-b35d-f73f129cc333
- 81889229-88f1-4397-94fe-e98f427cf880
- a2c04a9e-2577-4e0a-87cd-5e978a0a09dd
- 11f66a99-a637-45d1-9bf7-f45923d20a3c
- ae05311e-42ce-4989-9f84-0730a03181df
- 5b7c329f-076d-465e-93a7-0b2973010d91

No second student account has been created yet. Need a controlled test mailbox or Supabase Auth admin access to create a confirmed account; do not disable email confirmation for the project.
