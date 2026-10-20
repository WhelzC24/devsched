// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { captureOAuthRedirectError, consumeOAuthRedirectError } from './oauthRedirectError'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  consumeOAuthRedirectError()
  sessionStorage.clear()
  history.replaceState({}, '', '/')
})

it('renders auth without requiring readable session storage', () => {
  vi.stubGlobal('sessionStorage', { getItem() { throw new DOMException('Blocked', 'SecurityError') } })
  expect(() => consumeOAuthRedirectError()).not.toThrow()
})

it('retains a redirect failure in memory when storage is unavailable', () => {
  history.replaceState({}, '', '/auth?view=signin&code=keep#error=access_denied&error_description=Sign-in+cancelled')
  vi.stubGlobal('sessionStorage', { getItem() { throw new DOMException('Blocked', 'SecurityError') }, setItem() { throw new DOMException('Blocked', 'SecurityError') } })
  expect(() => captureOAuthRedirectError()).not.toThrow()
  expect(consumeOAuthRedirectError()).toBe('Sign-in cancelled')
  expect(location.search).toBe('?view=signin&code=keep')
  expect(location.hash).toBe('')
})

it('preserves callback and view parameters when clearing query errors', () => {
  history.replaceState({}, '', '/auth?view=signin&code=keep&error=access_denied&error_description=Cancelled#other=keep')
  captureOAuthRedirectError()
  expect(consumeOAuthRedirectError()).toBe('Cancelled')
  expect(location.search).toBe('?view=signin&code=keep')
  expect(location.hash).toBe('#other=keep')
  expect(consumeOAuthRedirectError()).toBeNull()
})

it('can read a stored failure even when removal fails', () => {
  vi.stubGlobal('sessionStorage', { getItem: () => 'Cancelled', removeItem() { throw new DOMException('Blocked', 'SecurityError') } })
  expect(consumeOAuthRedirectError()).toBe('Cancelled')
})
