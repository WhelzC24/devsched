import { expect, it } from 'vitest'
import { authErrorMessage } from './authErrors'

it('explains connectivity and rate limiting without exposing server details', () => {
  expect(authErrorMessage(new TypeError('Failed to fetch'), false)).toBe('You are offline. Connect to the internet and try again.')
  expect(authErrorMessage({ status: 429, message: 'internal details' }, true)).toContain('wait')
  expect(authErrorMessage({ message: 'Invalid login credentials' }, true)).toBe('Invalid email or password. Please try again.')
  expect(authErrorMessage(new Error('private implementation details'), true)).not.toContain('private')
})
