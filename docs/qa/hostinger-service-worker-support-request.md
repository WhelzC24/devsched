# Hostinger service-worker challenge: administrator handoff

Status: permanent CDN correction awaits the instructor/server administrator.
The project owner has FTP access only. This request has been prepared, not sent.
A temporary foreground-browser recovery was subsequently verified below.

## Temporary recovery without hosting access

1. In the affected browser, open `https://devsched.dcsbisu.com/api/pwa-refresh`
   online and let the normal Hostinger browser verification finish.
2. Close all DevSched tabs/windows and the installed PWA, then reopen DevSched.
   Save work first; do not clear site storage or unregister the worker. If an
   update/reload prompt is available, use the existing update flow instead.

The existing worker excludes `/api` navigations from its cached shell, so this
URL reaches the network and allows the browser to complete the CDN challenge
normally. It is not a new backend API or an endpoint deployed by this change;
the existing origin SPA fallback serves the current application.

In the originally failing browser, this foreground visit completed the check,
`registration.update()` succeeded, and a new worker reached installed/waiting.
After releasing that browser's last site document and reopening, the current
`index-BkVqL4PE.js` bundle loaded with an active controlling worker, no waiting
worker and HTTP 200 `text/javascript` for `/sw.js`. No storage was cleared.

This is a per-browser recovery, not a permanent CDN exception or proof that the
challenge cannot recur. Verification may expire, and offline verification is
impossible. The administrator request below remains appropriate for a durable
hosting correction.

## Message to forward

DevSched's PWA service-worker updates are being blocked by Hostinger CDN's
browser-verification challenge. Please ask Hostinger support to identify the
triggered rule and add a precise exception for legitimate service-worker script
requests on this site, preserving the site's other protections.

- Site: `https://devsched.dcsbisu.com`
- Failing URL: `https://devsched.dcsbisu.com/sw.js`
- Method: `GET`
- Response: HTTP `403`, HTML browser-verification page instead of JavaScript
- Response server: `hcdn`
- Observed UTC time: `2026-10-23T09:20:24.444Z`
- `x-hcdn-request-id`: `80bc45b4bef020246679d47c60682a03-nme-edge14`
- Reproduction: an existing browser's `ServiceWorkerRegistration.update()`
  fails with "A bad HTTP response code (403) was received when fetching the
  script." That browser remains on the previous application build.

A fresh top-level page visit can execute the challenge and eventually load.
A service-worker script fetch cannot render/execute that HTML page as a valid
worker. Do not treat a successful manual visit or a cleared browser cache as
proof that returning PWA clients can update.

Please review the CDN security/Under Attack settings and ask support for the
narrow endpoint exception if needed. Also check script dependencies such as
the emitted `/workbox-*.js` and `/push-sw.js`, without broadly disabling site
protection or changing unrelated DNS/SSL settings. No application cache-header
or React change can override a challenge returned before the origin is reached.

## Acceptance after the hosting change

1. In the existing browser that reproduced the failure, call the worker's
   `update()` without clearing its storage/unregistering its worker.
2. Confirm `/sw.js` returns HTTP 200 with JavaScript MIME type, no challenge
   HTML, and revalidation-friendly cache headers. Its dependent scripts must
   also load normally.
3. Confirm the new worker installs and the existing update/reload flow reaches
   the current bundle. Preserve any unsynchronized offline work.
4. Re-test first-time installation, offline reopening and Lighthouse in desktop
   and mobile modes. Keep installed-device checks separate from responsive
   browser checks.

Hostinger's official guidance says endpoint-specific exceptions require
[Hostinger support](https://www.hostinger.com/support/hostinger-cdn-how-to-fix-blocked-legitimate-requests/).
Provide the URL, method, request ID and timestamp above. This is an access
dependency, not a missing FTP permission or a frontend code fix.
