export type AuthView = 'intro' | 'signin' | 'signup' | 'confirm-email'
export type PendingSignup = { email: string; resendAt: number; accountType?: 'student' | 'instructor' }
const PENDING_KEY = 'devsched-pending-onboarding'
const SEEN_KEY = 'devsched-auth-intro-seen'
const SETUP_INTENT_KEY = 'devsched-setup-intent'
let pendingSignup: PendingSignup | null = null
let hasMemoryHint = false

// A UI hint only: server admission remains the authority for account access.
export function saveSetupIntent(kind: 'student' | 'instructor' | null, now = Date.now()) {
  try {
    if (kind) sessionStorage.setItem(SETUP_INTENT_KEY, JSON.stringify({ kind, createdAt: now }))
    else sessionStorage.removeItem(SETUP_INTENT_KEY)
  } catch { /* Account setup remains available without browser storage. */ }
}

export function readSetupIntent(now = Date.now()): 'student' | 'instructor' | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(SETUP_INTENT_KEY) || 'null')
    if (value && (value.kind === 'student' || value.kind === 'instructor') &&
      typeof value.createdAt === 'number' && Number.isFinite(value.createdAt) &&
      now >= value.createdAt && now - value.createdAt <= 3600000) return value.kind
  } catch { /* Invalid or unavailable hints are ignored. */ }
  saveSetupIntent(null)
  return null
}

export function readAuthView(search: string): AuthView | null {
  const view = new URLSearchParams(search).get('view')
  return view === 'intro' || view === 'signin' || view === 'signup' || view === 'confirm-email' ? view : null
}

export function hasSeenAuthIntro() {
  try { return localStorage.getItem(SEEN_KEY) === '1' } catch { return false }
}

export function markAuthIntroSeen() {
  try { localStorage.setItem(SEEN_KEY, '1') } catch { /* Device preference is optional. */ }
}

export function readPendingSignup(): PendingSignup | null {
  if (hasMemoryHint) return pendingSignup
  try {
    const stored = localStorage.getItem(PENDING_KEY)
    if (stored) {
      const value = JSON.parse(stored) as Partial<PendingSignup>
      if (typeof value.email === 'string' && value.email.length <= 320) return { email: value.email, resendAt: typeof value.resendAt === 'number' && Number.isFinite(value.resendAt) ? value.resendAt : 0, ...(value.accountType === 'student' || value.accountType === 'instructor' ? { accountType: value.accountType } : {}) }
    }
  } catch { /* Same-page memory remains usable. */ }
  return pendingSignup
}

export function savePendingSignup(value: PendingSignup | null) {
  pendingSignup = value
  hasMemoryHint = true
  try {
    if (value) localStorage.setItem(PENDING_KEY, JSON.stringify(value))
    else localStorage.removeItem(PENDING_KEY)
  } catch { /* Never fail a successful signup because storage is unavailable. */ }
}
