const STORAGE_KEY = 'devsched-oauth-error'

/**
 * Supabase reports OAuth failures by redirecting back to the app with the details in the URL
 * rather than by throwing — `signInWithOAuth` has already resolved successfully by then, so
 * nothing in the sign-in handler can observe them.
 *
 * Our `redirectTo` is the app root, and an unauthenticated visit to `/` is immediately bounced
 * to `/auth` by the router. That bounce is a client-side navigation, which discards the hash,
 * so the failure has to be read off the URL before React Router mounts — hence this being
 * called from `main.tsx` rather than from a component effect.
 *
 * Without it a rejected sign-in (most commonly a non-`bisu.edu.ph` Google account, which the
 * `hd` query param refuses) dumps the user back on the login form with no explanation at all.
 */
export function captureOAuthRedirectError() {
  // Implicit-flow errors arrive in the hash, PKCE errors in the query string; check both.
  const sources = [window.location.hash.replace(/^#/, ''), window.location.search.replace(/^\?/, '')]

  for (const source of sources) {
    if (!source) continue
    const params = new URLSearchParams(source)
    const code = params.get('error') ?? params.get('error_code')
    if (!code) continue

    const description = params.get('error_description')?.replace(/\+/g, ' ')
    sessionStorage.setItem(STORAGE_KEY, description || code)

    // Strip the error out of the address bar so a refresh doesn't resurrect a stale message.
    window.history.replaceState({}, '', window.location.pathname)
    return
  }
}

/** Reads and clears the stored failure, so it renders once instead of on every later visit. */
export function consumeOAuthRedirectError(): string | null {
  const stored = sessionStorage.getItem(STORAGE_KEY)
  if (stored) sessionStorage.removeItem(STORAGE_KEY)
  return stored
}
