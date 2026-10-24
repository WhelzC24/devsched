import { afterEach, expect, it, vi } from 'vitest'
import { readAuthView, readPendingSignup, savePendingSignup, readSetupIntent, saveSetupIntent } from './authView'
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
it('preserves only a short-lived setup hint through an OAuth redirect', () => {
  const store = new Map<string, string>()
  vi.stubGlobal('sessionStorage', { getItem: (key: string) => store.get(key), setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) })
  saveSetupIntent('instructor', 1000)
  expect(readSetupIntent(2000)).toBe('instructor')
  expect(readSetupIntent(3601001)).toBeNull()
  saveSetupIntent(null)
  expect(readSetupIntent(2000)).toBeNull()
})
