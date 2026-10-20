import { afterEach, expect, it, vi } from 'vitest'
import { readAuthView, readPendingSignup, savePendingSignup } from './authView'
afterEach(() => { vi.unstubAllGlobals(); savePendingSignup(null) })
it('accepts only known auth views without interpreting other callback parameters', () => {
  expect(readAuthView('?view=signup&code=callback')).toBe('signup')
  expect(readAuthView('?view=confirm-email')).toBe('confirm-email')
  expect(readAuthView('?view=anything-else')).toBeNull()
})
it('does not resurrect a cleared address hint when storage removal fails', () => {
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ email: 'old@example.invalid', resendAt: 0 }), removeItem: () => { throw new Error('blocked') } })
  savePendingSignup(null)
  expect(readPendingSignup()).toBeNull()
})
