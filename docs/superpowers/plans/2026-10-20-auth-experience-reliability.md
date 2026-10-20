# Authentication Reliability and Usability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Native execution is the default, consistent with the user's previous preference. Checkbox completion requires evidence.

**Goal:** Make sign-in, student registration, and password recovery dependable and understandable while preserving DevSched's introduction and flip card.

**Architecture:** Extend the current Supabase PKCE flow and single AuthProvider, rather than introduce another authentication system or global observer. Keep recovery separate from normal dashboard/welcome routing. Use explicit form URL state, guarded nonessential storage, existing controls, and scoped responsive/theme rules.

**Tech Stack:** React 19, TypeScript, React Router, Supabase Auth, Framer Motion, Sass, Vitest/Testing Library, Playwright MCP.

**Spec:** [Design and acceptance contract](#design-and-acceptance-contract), [DevSched requirements](../../../SPEC.md), and [the evaluated behavior](../../qa/2026-10-20-auth-evaluation.md).

## Status and scope

Planning only. User approval is required before application changes. Base: remote master at e9f4b5c (PR #52). Existing main-checkout changes are unrelated and must remain untouched.
The preceding full gate passed 393 tests; that is baseline evidence, not validation of future changes.
Five confirmed defects: low-contrast inactive tabs, storage-dependent auth rendering, lost flip focus, shared password visibility, and incomplete reduced motion.
Recovery is a code-backed missing handoff; a real reset-email completion has not yet been tested. Mobile scrolling, password guidance, autofill, offline feedback, and returning-user navigation are usability corrections.

## Design and acceptance contract

- Keep the introduction, Google-first option, role explanations, visual identity, and flip card. No wholesale redesign, new dependencies, or auth-provider replacement.
- Public registration creates students only; instructor/admin accounts remain school-provisioned. Do not alter roles, RLS, domain policy, email-confirmation settings, SMTP, password policy, or session lifetimes.
- Preserve flowType: pkce and automatic callback exchange. Do not manually exchange the same code twice or expose tokens, passwords, or email addresses in URL state, reports, screenshots, or logs.
- Keep exactly one global auth observer. Recovery must not reintroduce duplicate login audits.
- Auth requires connectivity. Never queue credentials, registration, reset requests, or password changes offline. Existing task/comment queues and account isolation remain unchanged.
- Welcome/tour frequency and Help retriggering remain unchanged.
- Use the current allowed /auth recovery redirect, then navigate internally to /auth/reset-password after the SDK establishes the recovery session. No hosted allowlist change is planned. Verify the current redirect/template configuration read-only.
- Recovery UI states: checking link, ready, invalid/expired, saving, password updated, and sign-out/retry if cleanup fails. A bare URL flag or browser marker never establishes authentication.
- Handle PASSWORD_RECOVERY through the existing provider. Expose account-bound recovery intent as recoveryAccountId: string | null; clear it on sign-out/account switch/success. Do not await further Supabase operations inside the SDK event callback.
- Recovery intent may use a guarded, account-bound, nonsecret session marker to survive form reload. The actual Supabase session must still be established; missing PKCE verifier/cross-browser links need a useful fresh-link action.
- After a successful password update, end the current browser session and return to sign-in with a clear success message. If sign-out fails after the password changed, report those outcomes separately; do not repeat the password update or claim it failed.
- Normal sign-in still waits for the matching account to reach application auth state before navigating. Preserve first-attempt login, session reload, role routing, and logout behavior.
- Auth views use /auth?view=intro|signin|signup|confirm-email. Bare /auth shows the introduction on a new device; after the user leaves it, a guarded device-only seen flag may default to sign-in. About DevSched always reopens it. Recovery/onboarding and callback errors take precedence over this preference.
- Confirmation-required signup opens an explicit confirmation panel with email guidance, Edit email, Back to sign in, and explicit Resend email. With immediate authentication, go directly to Student ID setup. Preserve six-digit validation and resume setup after reload.
- Resend is user-triggered only. Prevent concurrent requests; use a 60-second UI cooldown and honor a longer server Retry-After when present. No background retries or repeated countdown announcements. Do not reveal whether an email is registered.
- Current observed minimum password length is six characters. Verify it against current policy before implementation; align hints if it differs without changing hosted policy. Enforce the existing minimum for signup/reset only, not login. Do not trim passwords or add arbitrary character restrictions.
- Switching between Sign In and Register retains email, clears password, and restores concealed visibility. Registration retains its name draft when switching back during the same visit. Recovery password fields are separate.
- Use explicit names/autocomplete: full-name/name, email/username, login/current-password, signup/new-password, reset/new-password. Disable spellchecking for email. Do not block paste.
- Focus the appropriate heading or first field after a user-triggered flip; focus the first invalid field on failure. Do not open a mobile keyboard automatically on initial page load. Loading/error/success states have appropriate live feedback.
- On mobile below 992px, let the page grow and scroll naturally; remove the auth card's fixed inner scrolling. Keep the desktop card and its existing animation. Use at least 16px text in mobile auth inputs.
- Inactive/active/focused/error controls must remain readable in both themes; target at least 4.5:1 text contrast. Scope style changes to auth unless a shared component defect is deliberately covered across its other consumers.
- Reduced motion removes entrance transforms and flip transforms, including forgot/reset screens; no prolonged decorative movement or unnecessary delay.

## Review focus

1. Recovery callbacks arrive before/after provider initialization or on reload; they must open reset rather than welcome/dashboard. Task 2.
2. Storage reads/writes/removals throw, including while displaying OAuth errors or successful signup; auth stays usable without persisting secrets. Tasks 1 and 3.
3. Slow, rejected, or duplicate auth actions must not hang, send twice, or revive the second-login bug. Tasks 1-3.
4. Mode changes, browser history, confirmation reloads, and account switching must not leak password/recovery state. Tasks 2-3.
5. Small screens, keyboards, large text, dark mode, and reduced motion must retain reachable controls and focus. Tasks 3-5.

## Task 1: Make existing auth error paths resilient

**Files:** Modify src/lib/oauthRedirectError.ts and src/features/auth/useAuthFlow.ts. Extend src/features/auth/useAuthFlow.test.tsx; create src/lib/oauthRedirectError.test.ts.
**Interfaces:** Keep captureOAuthRedirectError(): void and consumeOAuthRedirectError(): string | null. Add authErrorMessage(error: unknown, online: boolean): string in src/features/auth/authErrors.ts, with its focused tests.

- [ ] Add reproductions asserting: throwing sessionStorage get/set/remove does not prevent auth rendering; a captured redirect error still appears with storage blocked; query/hash errors are cleaned without deleting unrelated callback parameters.
- [ ] Add tests asserting: offline requests show "You are offline. Connect to the internet and try again."; invalid credentials keep the generic existing message; throttling explains waiting; rejected promises release loading; a successful SDK result still waits for the matching app user.
- [ ] Run npx vitest run src/lib/oauthRedirectError.test.ts src/features/auth/useAuthFlow.test.tsx src/features/auth/authErrors.test.ts. Confirm the new regressions fail for the intended reasons.
- [ ] Guard nonessential storage operations, retaining same-page error fallback in memory. Normalize connection/throttling errors without exposing sensitive details. Handle unexpected empty auth success results and thrown errors. Preserve the existing successful-login handoff.
- [ ] Rerun the targeted tests and existing useAuth tests. Commit only this correction after they pass.

**Exit:** Blocked session storage cannot make the sign-in screen unavailable; failed requests recover, and first-attempt sign-in still works.

## Task 2: Complete password recovery

**Files:** Modify src/hooks/useAuth.ts, src/App.tsx, src/pages/ForgotPassword.tsx and src/features/auth/AuthScreen.tsx. Create src/features/auth/ResetPasswordScreen.tsx and its test. Extend src/hooks/useAuth.test.tsx, src/App.test.tsx and create src/pages/ForgotPassword.test.tsx.
**Interfaces:** Extend useAuth's returned state with recoveryAccountId: string | null, bound to the active account. ResetPasswordScreen is a public route that waits for a valid recovery session; it does not depend on successful profile/onboarding loading. It uses supabase.auth.updateUser({ password }) and local-scope signOut after success. Keep SDK client initialization in src/lib/supabase.ts unchanged.

- [ ] Read current Auth redirect/template settings without changing them. Reconcile the real PKCE callback sequence in a local Supabase/Mailpit or isolated email-capable environment before finalizing the handler.
- [ ] Add tests asserting: PASSWORD_RECOVERY restores auth/recovery state without a normal login audit; initial callback, delayed callback, legacy /auth callback, and reset-form reload reach the reset screen; ordinary sign-in does not.
- [ ] Add route/form tests asserting: missing/expired/used code, missing verifier, absent session and account switch do not submit an update; password mismatch/short password focus the relevant field; one valid submit updates once; server errors permit retry.
- [ ] Add tests asserting: success ends the current browser session, clears recovery intent, and returns to sign-in; sign-out failure is shown separately after a successful update. A normal sign-out/account change cannot retain the previous account's recovery marker.
- [ ] Run the new/affected recovery tests to confirm failures. Implement the provider event handoff, internal reset route, accessible new/confirm-password form, expiry feedback and fresh-link navigation.
- [ ] Rerun recovery, App, useAuth and useAuthFlow tests; verify normal student/instructor/admin sign-in routing. Commit the passing recovery change.

**Exit:** A real recovery email in the isolated environment reaches a usable password form; the old password fails and the new password succeeds after completion. Mocked responses alone do not close this acceptance item. If that environment is unavailable, mark live verification blocked.

## Task 3: Make registration and form navigation predictable

**Files:** Modify src/features/auth/useAuthFlow.ts, src/features/auth/AuthScreen.tsx and src/features/auth/AuthIntro.tsx. Create src/features/auth/authView.ts, src/features/auth/EmailConfirmationPanel.tsx and focused tests. Extend useAuthFlow tests; create AuthScreen.test.tsx.
**Interfaces:** authView.ts exports AuthView = 'intro' | 'signin' | 'signup' | 'confirm-email' plus readAuthView(search: string): AuthView | null. The hook owns URL transitions and optional seen/pending-signup hints; presentation components consume its actions, not independent mode state. Pending hints are optional UI data, never auth authority.

- [ ] Add tests asserting: view URLs/reload/back/forward select the correct view; malformed view values are harmless; blocked local storage still permits every form; About reopens intro; confirmation/onboarding/recovery are not overridden by the seen preference.
- [ ] Add tests asserting: mode changes retain email/name as specified, clear password, conceal it and restore focus after the flip. Required errors focus the first invalid field and remain announced.
- [ ] Add tests asserting: signup minimum is explained and checked before a request, but login accepts any nonempty existing password; input names/autocomplete are correct and paste remains available.
- [ ] Add tests for confirmation-required and immediate-session signup, signup success with unavailable storage, six-digit Student ID validation, saved profile after reload, and failed profile save without false completion.
- [ ] Add tests asserting: resend needs a click, repeated clicks send once, cooldown/429 feedback works, editing email exits the prior confirmation state, and no password enters storage or URL parameters.
- [ ] Run the new/affected tests and confirm targeted failures. Implement URL state, safe optional hints, focused mode transitions, confirmation panel and explicit resend. Reuse the current Student ID validator. Make the existing onboarding transition reload-safe without duplicating account creation.
- [ ] Rerun auth, onboarding, App and guidance tests. Commit after passing.

**Exit:** Users can understand their next registration step, switch modes safely, and refresh without silently restarting the introduction or losing the active setup step.

## Task 4: Fix dark mode, small-screen scrolling and motion

**Files:** Modify src/features/auth/authStyles.ts, src/features/auth/AuthScreen.tsx, src/pages/ForgotPassword.tsx, the new ResetPasswordScreen and src/index.scss. Inspect src/components/application/tabs/segmented-control.tsx; prefer an auth-scoped theme fix. Extend the existing contrast audit and scripts/contrast-audit.test.ts where an actual auth control probe is needed; inspect the current audit interface before changing it.

- [ ] Add behavioral/browser assertions for inactive auth-tab contrast, mobile submit reachability, 16px inputs, focus visibility and reduced-motion entrance/flip. Confirm failures against the evaluated styles.
- [ ] Scope the inactive-tab foreground to readable existing theme tokens; preserve selected/hover/focus states and verify other segmented controls if their shared implementation changes.
- [ ] Replace fixed card height/inner scrolling below 992px with natural page flow. Keep the introduction and desktop card. Ensure the page can grow when a keyboard or validation message reduces available room.
- [ ] Remove remaining auth entrance transforms under reduced motion, including forgot/reset/loading surfaces as applicable. Do not add a new animation library or arbitrary waiting periods.
- [ ] Verify signup/sign-in/confirmation/forgot/reset at 360x800, 390x844, 768x900, 1024x768 and 1440x1000, plus mobile landscape, long names/messages and all theme/keyboard states. Check 200% native zoom where the browser permits it; record unavailable native zoom separately from responsive viewport checks.
- [ ] Run targeted auth/contrast tests and inspect screenshots. Commit after passing; record actual hardware/zoom limitations rather than marking unperformed checks complete.

**Exit:** The inactive tab is readable in dark mode, phone forms have one natural scroll surface, and controls remain reachable during validation and keyboard interaction.

## Task 5: Run complete auth acceptance and document evidence

**Files:** Create docs/qa/2026-10-20-auth-improvements-followup.md and update TASKS.md. Add regression tests only for defects found by these workflows.

- [ ] Run targeted tests first, then npm run gate and codex review --uncommitted before final code commits (or --base origin/master if the implementation has already been committed). Reuse passing evidence for unchanged scope. Verify/fix actionable findings and rerun affected checks/review.
- [ ] With Playwright MCP, retest first-attempt password login, session reload, correct portal, and logout/protected routes for student, instructor and admin. Check console/network outcomes.
- [ ] In local Supabase/Mailpit or an isolated disposable setup, perform actual signup, email confirmation, Student ID persistence, duplicate-email behavior, reset email, password replacement, expired link, and same-browser versus missing-verifier behavior. Label any simulated cases separately.
- [ ] Verify Google initiation/cancellation. Full Google consent needs a dedicated authorized test account; report it unverified if unavailable. Do not enter or request a real user's Google credentials.
- [ ] Exercise offline, interrupted, throttled and duplicate actions; storage failure; keyboard-only and reduced motion; dark/light; native zoom; and physical mobile/password-manager behavior where available.
- [ ] Capture sanitized screenshots, record viewport/environment/revision, and remove only task-owned temporary users/data. Keep tokens, passwords, inbox contents and local evidence paths out of Git.
- [ ] Update the plan and task list with exact passing evidence and explicit blockers. Obtain a clean required independent review before publication; do not claim end-to-end success from a unit test or intercepted response.

**Exit:** The report separates local tests, live workflows, simulated cases, deployment and unverified items. Native iOS or screen-reader evidence must come from those actual environments.

## Delivery, rollback and boundaries

- Implement natively in a clean branch based on the latest master, preserving unrelated user changes. Keep Tasks 1-4 in coherent local commits after their focused checks.
- No database schema migration, hosted Auth setting change, or security-policy change is expected. If callback/template configuration prevents the chosen flow, document the exact setting and required change before modifying it.
- Live email tests use a local captured inbox or a dedicated test recipient. Never send unsolicited messages to actual students or instructors, and do not repurpose a demo account's password for reset testing.
- The role-login, storage-failure, keyboard/mobile, real captured-inbox signup/recovery, full-gate and independent-review checks are required before claiming this plan complete. An unavailable isolated email environment is a live-flow readiness blocker. Physical iOS, screen-reader, password-manager, full Google consent and native-zoom checks are supplemental when the environment is unavailable: record them as unverified follow-up, never as passing. Any defect they do expose still requires resolution. Do not open a draft PR as a holding area for known required gates.
- Planning approval alone was not publication authorization. The later instruction to sync into the main local checkout authorized local integration; the subsequent "proceed PR and merge" instruction authorizes publication with the already-disclosed email-test limitation. Remote CI and review checks still gate merging. Hosted Auth configuration/schema changes are excluded; the existing master deployment workflow may run after merge.
- Rollback is the reversal of the affected application commits; no pending-task data formats or role policies change. Passwords already changed by a real test are not undone by reverting UI code; use disposable accounts only.

## Current documentation references

- [Supabase password reset API](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail): supports PKCE and requires a password-update step after recovery.
- [Password-based Auth](https://supabase.com/docs/guides/auth/passwords): confirmation, recovery and local email testing.
- [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls): verify the actual approved callback, not a guessed dashboard configuration.
- Supabase changelog was checked while planning; no dependency/protocol migration is proposed.

## Planning self-review

Every evaluated defect maps to Tasks 1, 3 or 4; the recovery gap maps to Task 2; real email and role acceptance maps to Task 5. URL/storage/recovery markers carry UI intent only. The plan preserves first-attempt login, single observer/audit behavior, account isolation, student-only registration, and the user's chosen introduction/flip design.
Implementation follow-up: Tasks 1-4 and feasible local verification are implemented, with regression checks, role/browser checks, Lighthouse MCP results and independent review evidence in [the follow-up report](../../qa/2026-10-20-auth-improvements-followup.md). Task 5 remains partial: real captured-inbox signup/recovery is blocked because no test inbox or local container runtime is available. Unchecked composite acceptance items above are not a claim of passing every listed case. The user authorized local synchronization and subsequently PR publication/merge with the disclosed email-test limitation recorded as an exception, not a passing result.
