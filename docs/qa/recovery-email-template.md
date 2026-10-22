# Recipient-independent password recovery

Deploy the frontend containing `/auth/confirm-recovery` before enabling this template. In Supabase Auth's Reset password email template, use the exact HTML from `supabase/templates/recovery.html`. Preserve the old template for rollback. Check the project's Site URL is the intended frontend origin. This repository does not contain the hosted project's Auth configuration; committing the HTML does not apply it to that project.

For a CLI local project, add to its existing config.toml:

```toml
[auth.email.template.recovery]
subject = "Reset your DevSched password"
content_path = "./supabase/templates/recovery.html"
```

The email carries a single-use recovery token hash in its fragment, which browsers omit from HTTP requests/referrers. The recipient confirms it with `verifyOtp({ token_hash, type: 'recovery' })`, which validates expiry/use on Supabase and emits the existing PASSWORD_RECOVERY event. No administrator PKCE verifier is shared, normal sign-in stays PKCE, and no session tokens are put in the email URL. The confirmation screen removes the token from route history and waits for an explicit button before consuming it, reducing automatic link-preview consumption. Keep third-party analytics off this route and serve a no-referrer policy in the deployment.

Test an administrator request in browser A and recipient recovery in fresh browser B, including expired/invalid/reused tokens and the existing same-browser Forgot password flow. Confirm requester identity stays unchanged, new recipient password works, old password fails, and sign-out protects private routes. Existing PKCE emails issued before the template change retain their original same-browser requirement.

Official reference: https://supabase.com/docs/guides/auth/auth-email-templates
