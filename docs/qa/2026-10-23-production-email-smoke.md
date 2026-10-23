# Production email rollout smoke test

Date: 2026-10-23. Target: https://devsched.dcsbisu.com.

Scope: read-only production smoke verification after PR #55. This is not an
exhaustive test of every portal feature. No production application records,
notification preferences, hosted schema, provider secrets or hosting security
settings were changed. Demo sign-ins create the normal authentication audits.
No registration/reset messages or notification email were sent.

Follow-up: the missing email RPC/backend was subsequently applied and verified
across all three roles. The Hostinger worker-update issue remains blocked on
server-administrator/support access. See the [correction evidence](2026-10-23-production-email-fix.md);
the observations below preserve the initial failure state.

## Deployment

- PR #55 merged as `9aa26326d9f11e637a190e41138ad4cc8c09f9a6`.
- Post-merge CI run `39909332022`: success.
- Website build/FTP deployment run `39909331945`: success.
- Fresh browser loaded `assets/index-BkVqL4PE.js` and the new email settings UI.
- An existing browser retained `assets/index-FLn_PVri.js`, whose Preferences
  page does not include the email section. Cached UI was not treated as proof
  that the new release had loaded.

## Confirmed blockers

### Hosted email backend is missing

Student, instructor and admin demo accounts signed in successfully on their
first submitted password attempt and reached their corresponding portals.
On the fresh build all three roles show:

> Email preferences could not be loaded. Try again.

Retrying the student's settings request returned HTTP 404, PostgREST code
`PGRST202`, with:

> Could not find the function public.get_email_notification_settings without parameters in the schema cache

Email switches remain disabled; the UI does not claim preferences loaded or
saved. Hosted migrations/functions and provider setup were already recorded as
outstanding work. Frontend deployment has not completed that backend rollout.
Actual opt-in persistence, notification delivery and valid-token unsubscribe
cannot be accepted in production until the backend is applied and verified.

### Returning browser cannot update its service worker

Requests to `/sw.js` in the older browser returned HTTP 403 and an HTML hosting
browser-check response. An explicit `ServiceWorkerRegistration.update()` also
failed with a bad HTTP response code of 403 for that script. That browser had
an active older worker, no waiting update, and retained the old bundle.

Fresh top-level visits initially received the hosting challenge as well, with
server header `hcdn` and title "Checking your browser before accessing. Just a
moment...". Waiting allowed the HTML challenge to clear, and a fresh browser
subsequently activated its worker. This is therefore a reproduced returning
browser/update-path failure, not proof that the entire site is unreachable or
that every visitor encounters it. Investigate hosting/CDN challenge treatment
of the service-worker path before accepting update reliability. No challenge
bypass or security configuration change was attempted.

## Passing checks and limits

- Production manifest returned HTTP 200 with standalone display, correct
  application scope/start URL, icons and task/calendar/notification shortcuts.
- Fresh-browser welcome appeared and its Open my workspace action reached the
  portal. Existing-browser sign-in also worked without a second submission.
- Preferences had no horizontal overflow at 320, 390, 768, 1024 and 1440 px.
  Desktop/mobile screenshots were visually inspected. At 390 px the error and
  Retry button were reachable and above the bottom navigation.
- Anonymous `/email-unsubscribe` showed the unavailable-link error and no
  Unsubscribe action with no token. An invalid token on a fresh document load
  was removed from the URL and also exposed no Unsubscribe action. No valid
  unsubscribe capability was used or generated in production.
- After initial online loading and worker activation, the public unsubscribe
  screen reloaded with browser networking disabled. Networking was restored.
  This proves that cached screen only, not installed-device behavior or
  authenticated offline mutation synchronization.
- Demo accounts were signed out and temporary browser contexts closed.

## Lighthouse and device coverage

Lighthouse MCP was run against production `/auth` in desktop and mobile modes,
and `/email-unsubscribe` in mobile mode. All returned null category scores and
metrics. No performance, accessibility, best-practices or SEO pass is claimed.
The independently observed hosting challenge may explain the audit failure;
the tool summary did not expose a definitive runtime error. Re-audit after
resolving resource access, including an authenticated target where supported.

Mobile MCP reported no connected physical device, simulator or emulator.
Responsive browser checks do not establish installed mobile PWA or email-client
link behavior. No remote device was allocated.

Local Docker's `devsched-agent-qa` containers were running, with database,
gateway, Auth, storage, realtime, captured inbox and metadata containers
reporting healthy. They were not used as substitutes for hosted acceptance and
no local migrations were applied during this production smoke test.

## Next actions

1. Apply and verify the reviewed hosted email backend using the separate
   [operations runbook](email-notification-operations.md), keeping sending off
   until approved sender/domain/secrets and a controlled live canary are ready.
2. Resolve the hosting/CDN service-worker challenge and retest the existing
   browser upgrade without clearing its app data or hiding the old-cache case.
3. Repeat email preferences, valid unsubscribe, real delivery and Lighthouse
   checks; complete installed-device coverage when a device is available.

These actions are not claimed complete or performed by this test report.
