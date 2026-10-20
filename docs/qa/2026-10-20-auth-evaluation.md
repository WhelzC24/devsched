# DevSched sign-in and registration evaluation

Date: 2026-10-20 (Asia/Manila).
Target: https://devsched.dcsbisu.com.
Method: Playwright MCP against the deployed website, fresh browser contexts, screenshot inspection, keyboard interaction, and Serena source inspection. This is a hands-on usability assessment, not a study with human participants.
No application code was changed.

## Overall judgment

The introduction explains the product and account roles clearly. Keep the introduction and flip card. Everyday password sign-in worked for all three roles; registration, recovery guidance, error recovery, and the mobile card need refinement. There is no evidence from this session that normal login requires a second attempt.

## What passed

- Student, instructor, and administrator demo accounts signed in with one token request each. Navigation away from auth took approximately 2.4-3.2 seconds in this session, followed by the expected first-device welcome.
- Opening the workspace reached the correct role dashboard. Reload retained authentication.
- Signing out and attempting /dashboard returned each role to /auth.
- Empty required fields and malformed email triggered browser validation. Invalid credentials produced a readable alert.
- A one-character signup password was rejected by the real backend with a 422 response and a six-character-minimum message. No account was created by this rejected request.
- Google initiation reached accounts.google.com with the bisu.edu.ph domain hint and the expected Supabase callback host. Consent/account completion was not performed.
- An injected OAuth cancellation URL displayed its error and removed the error hash.
- No page-wide horizontal overflow was observed at 360, 390, 768, or 1440 px. The small-screen submit control could be reached by scrolling.
- A simulated confirmation-required signup response showed the confirmation message inside the visible card. A simulated password-reset response showed Check your inbox. These two checks establish frontend behavior only.

## Confirmed bugs and defects

1. Medium: inactive auth tabs are difficult to read in dark mode.
   Using the real saved dark preference, the inactive Register label had foreground rgb(127,29,29) on rgb(25,27,32), measured at 1.72:1. The reciprocal inactive Sign In label uses the same style. Use a readable dark-theme foreground and preserve selected/focus states.
   Source: src/components/application/tabs/segmented-control.tsx:44.
   Screenshot: devsched-auth-eval-dark-mobile.png.

2. Medium: unavailable session storage prevents authentication UI from opening.
   A fresh context with sessionStorage access throwing SecurityError rendered Something went wrong loading the sign-in page. consumeOAuthRedirectError accesses sessionStorage without a guard. A nonessential OAuth message must not make sign-in unavailable. This was a deliberate storage-failure test, not a claim about every private browser.
   Source: src/lib/oauthRedirectError.ts:36.

3. Medium: switching forms drops keyboard focus.
   Focusing Create an account and pressing Enter replaces the form; activeElement becomes BODY after the animation. Tab then reaches the scrollable card instead of the first signup field. Move focus to an appropriate heading/field after the flip.
   Source: src/features/auth/AuthScreen.tsx:174 and :418.

4. Low: password reveal state carries across forms.
   Show password on Sign In, then choose Create an account: the registration password remains type=text and retains the previous value. Reconceal on mode change; choose deliberately whether password text should transfer between these distinct actions.
   Source: src/features/auth/useAuthFlow.ts:21 and :115; src/features/auth/AuthScreen.tsx:351.

5. Low: reduced-motion support misses the outer card entrance.
   With prefers-reduced-motion: reduce, auth-form-card still reports authFadeIn with a 0.4s duration. The mode flip has a reduced variant, but this outer transform animation remains.
   Source: src/features/auth/authStyles.ts:11 and :87.

## High-priority recovery gap found in source

ForgotPassword sends its link to /auth (src/pages/ForgotPassword.tsx:31). The auth routes have no dedicated new-password form; the auth listener handles SIGNED_IN and SIGNED_OUT but not PASSWORD_RECOVERY (src/hooks/useAuth.ts:252). The password-update form found is inside Profile.
Provide a recovery route/event handoff that opens a new-password form and handles invalid/expired links. This is a code-backed missing handoff, not a verified end-to-end failure using a real reset email.

## Usability improvements

- Registration is cramped on phones. At 360x800, the card had 638px client height and 792px content height; Create Account started around y=757 and was partly clipped by the card. It remained reachable. Prefer natural page scrolling on mobile while retaining the flip transition.
- Explain password requirements before submission. The one-character password passed client constraints and required a backend rejection to reveal the minimum.
- Replace Failed to fetch for offline sign-in with a clear connection explanation and retry guidance. The request returned control; it did not hang.
- Add explicit input names and autocomplete tokens for name, username/email, current-password and new-password. The inspected name/autocomplete attributes were empty. Password-manager failure was not established; the browser is currently left to infer intent.
- Consider 16px mobile input text and test an actual iOS keyboard. Current fields computed to 15px; physical iOS behavior was not tested.
- Let returning users reach the form directly and keep the form mode in URL state. Refresh after the simulated confirmation flow returned to the introduction and lost the confirmation message.
- Explain the registration steps and provide clear confirmation/resend guidance when email verification is required. The Student ID requirement should not be a surprise after account creation.

## Scope and limitations

No new real accounts were created, passwords were not changed, and no reset/confirmation emails were sent by the simulated cases. Normal login/logout audit records from the demo sessions were retained. No academic records were changed.
Full signup/email verification/Student ID persistence, real recovery-link completion, Google consent completion, password-manager software, screen-reader operation, physical mobile keyboards, and native browser zoom remain unverified.
This assessment is not a security audit or certification.

## Evidence

Screenshots were inspected locally. These filenames identify local evidence; the images and machine-specific paths are not included in Git:
- devsched-auth-eval-intro.png
- devsched-auth-eval-register-small.png
- devsched-auth-eval-confirmation-mobile.png
- devsched-auth-eval-dark-mobile.png

Source inspected at the application tree published through PR #52 (master e9f4b5c). The publication deployment workflow completed successfully; tests used fresh production contexts.
Usability reference: https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md.

