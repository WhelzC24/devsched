const STORAGE_KEY = 'devsched-oauth-error'
let pendingError: string | null = null
let consumedStoredError: string | null = null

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
 * Without it a rejected sign-in dumps the user back on the login form without an explanation.
 */
export function captureOAuthRedirectError() {
  const url = new URL(window.location.href)
  const hash = new URLSearchParams(url.hash.replace(/^#/, ''))
  for (const params of [hash, url.searchParams]) {
    const code = params.get('error') ?? params.get('error_code')
    if (!code) continue
    pendingError = params.get('error_description') || code
    consumedStoredError = null
    try { sessionStorage.setItem(STORAGE_KEY, pendingError) } catch { /* Same-page memory remains available. */ }
    for (const source of [hash, url.searchParams]) {
      for (const key of ['error', 'error_code', 'error_description']) source.delete(key)
    }
    url.hash = hash.toString()
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
    return
  }
}

/** Reads and clears the stored failure, so it renders once instead of on every later visit. */
export function consumeOAuthRedirectError(): string | null {
  let stored: string | null = null
  try { stored = sessionStorage.getItem(STORAGE_KEY) } catch { /* Storage is optional. */ }
  const result = pendingError ?? (stored !== consumedStoredError ? stored : null)
  pendingError = null
  if (stored) {
    consumedStoredError = stored
    try {
      sessionStorage.removeItem(STORAGE_KEY)
      consumedStoredError = null
    } catch { /* Do not repeat the message in this page. */ }
  }
  return result
}
