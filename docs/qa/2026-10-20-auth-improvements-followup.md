# Authentication improvements: follow-up evidence

Date: 2026-10-20 (Asia/Manila).
Branch: `fix/auth-experience-reliability`, based on `e9f4b5c`.
Scope: the approved authentication reliability and usability plan. This is a hands-on technical assessment, not a study with human participants.

## Implementation

- Guard optional OAuth error storage, preserve unrelated callback parameters, and explain offline, rejected, credential and throttled requests.
- Handle `PASSWORD_RECOVERY` in the existing auth observer. Bind recovery intent and reset-form state to an account; verify that identity with Supabase before updating. Reset does not wait for profile onboarding. After an update, sign out locally; a failed sign-out has its own retry without repeating the update.
- Keep introduction/sign-in/signup/confirmation in explicit URL state, with optional device preferences and address hints. Preserve name/email drafts, clear and conceal passwords across form changes and browser history, and focus the destination heading after a user-triggered flip.
- Explain the six-character signup/reset minimum, supply autofill semantics, show confirmation guidance and explicit resend with cooldown, and confirm a saved Student ID before presenting completion. Existing-password login has no new length restriction.
- Use natural page scrolling below 992px and 16px mobile inputs. Retain the desktop flip/card. Fix inactive auth-tab contrast and disable outer entrance transforms with reduced motion.
- Explain unusable callback links instead of silently returning to the introduction. This was found during the missing-verifier browser check and reproduced in a regression test.

## Live backend workflows from the local production build

Playwright MCP used fresh browser contexts against the locally served production build, connected to the existing hosted backend. These application changes are not deployed.

| Account | First password sign-in | Portal after reload | Logout and protected route | Page errors |
| --- | --- | --- | --- | --- |
| Student demo | One successful token request | `/dashboard` | Passed | None |
| Instructor demo, phone viewport | One successful token request | `/instructor-dashboard` | Passed | None |
| Admin demo | One successful token request | `/admin-dashboard` | Passed | None |

New-device welcome was dismissed through its normal workspace action. No second password submission was needed. Normal login/logout audit records remain; no academic records were changed.

Google initiation reached `accounts.google.com` with the `bisu.edu.ph` domain hint. No Google credentials were entered and consent was not completed. A domain hint is not server-side access enforcement.

## Browser and simulated checks

- Sign-in/signup/confirmation: 360x800, 390x844, 768x900, 1024x768, 1440x1000 and 844x390. No horizontal overflow; submit actions remained reachable. Below 992px, the card had no nested scroller and inputs computed to 16px. Desktop inner scrolling remains intentional.
- Light/dark checks at 390x844 covered sign-in, signup, confirmation, forgot-password and invalid reset. Screenshots were inspected. The valid reset form was also inspected using the simulation below.
- Reduced motion reported no outer card entrance animation. Explicit mode switches focused the destination heading; password values cleared and returned to concealed inputs. Browser Back did not restore the password. About reopened the introduction.
- With both browser storage objects throwing, auth rendered, displayed a captured OAuth cancellation, removed its error parameters and switched to registration.
- An intercepted PKCE recovery exchange exercised the real SDK and application routing without a real account mutation: legacy `/auth?code=...` reached reset, reload retained recovery intent, mismatch performed zero updates, valid submission performed one intercepted update and local sign-out, cleared recovery intent and displayed the sign-in success notice.
- A fresh context without a PKCE verifier initially showed the introduction without explanation. After the correction, it displayed same-browser/fresh-link guidance. Callback responses in this check were intercepted.
- Unit tests cover rejected/offline requests, account matching, single auth observer/recovery without login audit, account-switch cancellation, reset sign-out retry, blocked optional storage, URL/history navigation, confirmation-required signup, longer resend throttling and failed onboarding confirmation.

Intercepted responses prove frontend behavior only. They do not prove Supabase email delivery, redirect/template configuration, password replacement, duplicate-email policy or server-side Student ID persistence.

## Automated verification

`VITEST_MAX_WORKERS=2 npm run gate` passed: 418 tests across 72 files, six database suites, TypeScript, ESLint, production/PWA build, design lint/tokens, PWA verification and contrast. The final introduction-history correction was then rechecked with 74 affected tests across 14 files, scoped ESLint and a fresh TypeScript build. A test-only unsupported query option caught by that TypeScript check was corrected; the subsequent typecheck and all nine auth-screen tests passed. Three existing design-token documentation warnings remain.

The inactive auth tab now measures 13.12:1 against the dark card surface; the selected tab measures 10.02:1.

The independent whole-branch review identified one recovery-restoration race: an early `SIGNED_IN` event superseded initial session loading without restoring a matching recovery marker. A regression reproduced the missing intent. The event handler now restores the matching account ID as well as clearing mismatches. All 43 affected tests, scoped lint, typecheck, production build and repository validation passed after the fix. The independent fix review found no actionable regressions and separately passed 26 auth/reset/routing tests.

The initial default-concurrency gate failed with 17 timeouts/timing-sensitive failures across 12 suites, including unchanged tests. The same 417-test suite passed with `VITEST_MAX_WORKERS=2`; no timeout or assertion was relaxed. A final gate includes the additional unusable-callback regression.

## Lighthouse MCP

Lighthouse 13.5.0 audited the local production build in headless Chrome 151 with throttling enabled. These are individual local runs, not production field measurements or proof that every accessibility requirement passes. Initial samples, before the footer correction where applicable:

| Screen | Device | Performance | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- | --- |
| Sign-in | Mobile | 82 | 96 | 100 | 82 |
| Sign-in | Desktop | 63 | 96 | 100 | 82 |
| Signup | Mobile | Not requested | 96 | 100 | Not requested |
| Reset, unauthenticated invalid-link state | Mobile | Not requested | 100 | 100 | Not requested |

Sign-in mobile FCP/LCP were 3.1/3.9 seconds, TBT 30ms and CLS 0. Desktop FCP/LCP were 3.1/3.7 seconds, TBT 30ms and CLS approximately 0.002. Loading performance and SEO scores need follow-up. The installed MCP exposes scores/metrics but no itemized failed audits, so causes cannot be inferred from scores alone. No authenticated portal Lighthouse score is claimed. The standing project instructions now require Lighthouse MCP during website verification.

Manual inspection found footer opacity reduced its effective contrast to 2.60:1 in light mode and 3.20:1 in dark mode. Removing that opacity raises contrast to 6.12:1 and 6.54:1 without changing layout. After this small correction and a successful production build, Lighthouse MCP scored sign-in and signup **100 accessibility / 100 best practices on mobile**, and sign-in **100 / 100 on desktop**. Performance/SEO were not rerun for this cosmetic correction.

## Main local checkout integration

Rendered evidence captured from the final local production build:

- [Desktop sign-in](images/auth-signin-desktop.png)
- [Mobile signup in dark mode](images/auth-signup-mobile-dark.png)

The user subsequently authorized syncing into the main local checkout. Its separate README/portable-tooling commits were preserved. The specification conflict was resolved in favor of the restored DevSched product requirements; the older local specification and differing untracked PWA draft plan were preserved in an ignored Git-metadata backup. Existing Serena edits were verified byte-for-byte unchanged, and the unrelated Eisenhower document was retained.

The merged application source, package files and Vite configuration match the verified feature branch. From the main checkout, 35 auth/reset/routing tests, typecheck, production build and repository validation passed (18 skills). Lighthouse MCP again scored mobile sign-in 100 accessibility / 100 best practices. The main build's mobile signup rendered without page errors or horizontal overflow, with the corrected footer opacity. Only documentation whitespace was normalized during integration.

## Publication authorization and validation limits

After the completed local implementation and the email-test limitation were reported, the user instructed: "proceed PR and merge". Publication therefore proceeds with that disclosed verification exception. This does not mark the live-email acceptance items below as passed. Publish only the authentication branch; keep unrelated local portable-tooling commits out of the PR. Remote CI and unresolved review feedback still gate merging.

**Required live-email acceptance remains blocked.** No captured local inbox or disposable test recipient is available. Docker/Podman is unavailable, and the user has no test inbox. Current hosted Auth redirect/template settings could not be read through the available MCP capabilities; none were changed. The existing `/auth` reset redirect was retained.

Still unverified: real signup and confirmation, same-browser/missing-verifier email links, expired/used real links, actual password replacement with old-password rejection/new-password acceptance, duplicate-email behavior and persisted new-account Student ID. Mocked tests do not close these items.

Physical iOS/Android keyboard behavior, native 200% browser zoom, screen-reader software, password-manager software and full Google consent are supplemental checks not performed in this environment. Responsive viewport checks do not substitute for them.

No temporary live accounts, confirmation/reset emails, fake application sign-in feature or schema migration were created. Task-owned browser contexts and interceptions were closed after testing. Existing demo passwords were not changed. Local integration and the subsequent PR/merge workflow are authorized. No hosted Auth configuration or schema change is included. Merging into master triggers the repository's existing deployment workflow.
