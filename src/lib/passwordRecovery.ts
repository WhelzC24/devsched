const RECOVERY_KEY = 'devsched-password-recovery'
let memoryAccountId: string | null = null
let hasMemoryValue = false

/** UI intent only. Supabase must independently establish the authenticated identity. */
export function readRecoveryAccountId(): string | null {
  if (hasMemoryValue) return memoryAccountId
  try { return sessionStorage.getItem(RECOVERY_KEY) ?? memoryAccountId } catch { return memoryAccountId }
}

export function saveRecoveryAccountId(accountId: string | null) {
  memoryAccountId = accountId
  hasMemoryValue = true
  try {
    if (accountId) sessionStorage.setItem(RECOVERY_KEY, accountId)
    else sessionStorage.removeItem(RECOVERY_KEY)
  } catch { /* Recovery can continue in this page without browser storage. */ }
}
