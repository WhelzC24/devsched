# Public introduction routing verification

## Reproduction and correction

Production root `/` redirected through ProtectedRoute to bare `/auth`.
Auth flow then chose sign-in whenever `devsched-auth-intro-seen` was1. A fresh
browser showed the introduction, but visiting sign-in once made subsequent root
visits show Welcome back. Reproduced in a new production browser context without
entering credentials or submitting any requests to sign in.

Signed-out root visits now explicitly select `/auth?view=intro`. Existing root
query/fragment context and explicit auth views remain intact. Other protected
paths retain their existing behavior, as do active student/instructor/admin
access, admission checks and role-specific dashboard routing. No new auth
observer, storage reset, server change or database migration was introduced.

## Evidence

- Three root redirect regressions failed before the correction; focused auth,
  route and App tests passed afterward. Added cases cover explicit auth views,
  callback context, all three authenticated roles and an already-seen visitor
  opening an explicit introduction link.
- Full `npm run gate` passed:741 tests/120 files, TypeScript, ESLint, database
  suites, production build, design lint/tokens, PWA and contrast checks.
- `codex review --uncommitted` found no actionable defects; its targeted tests,
  TypeScript, lint and diff checks passed.
- Built local Playwright checks with the seen flag already1: root opens the
  introduction, direct sign-in opens Welcome back, direct signup opens Create an
  account. Sign-in followed by browser Back restores the introduction. No page
  horizontal overflow at1440/900/390/360px; screenshot inspected.
- Mobile MCP found no physical phone. Started the existing DevSched_QA Android15
  emulator. Native Chrome root navigation displayed the introduction; native tap
  Sign in displayed the form and set the seen flag1. Native reopening `/` again
  displayed the introduction with no password field and no horizontal overflow
  at the device's412px viewport. One UI-tree dump failed; screenshot and attached
  page inspection confirmed the rendered state, and the native tap/open workflow
  completed successfully. No authentication credentials were entered.
- Lighthouse MCP13.5.0/default throttling against built local `/` (final URL
  `/auth?view=intro`): mobile74/100/100/82, LCP4.0s, CLS0; desktop62/100/100/82,
  LCP3.9s, CLS0. Scores are performance/accessibility/best-practices/SEO.
  These are public-page audits, not protected-role or production-fix evidence.

## Scope and publication

Instructor assignment attachments are queued in TASKS.md at the user's request.
They are not implemented by this routing fix; student submission uploads remain
available. The introduction's existing instructor-provisioning wording also
needs alignment with the already-implemented manual instructor-approval flow;
this is a separate content follow-up, not an authority change in this patch.

The routing correction is verified locally. Production still needs this new
frontend revision published through PR/merge. The earlier coursework rollout
authorization and completed PR59 are recorded separately.
