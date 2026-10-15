// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

vi.mock('../hooks/useAuth', () => ({ default: () => ({ user: { id: 'student-1' } }) }))
vi.mock('../hooks/usePushNotifications', () => ({ default: () => ({ permission: 'default', subscribe: vi.fn() }) }))

import InstallPrompt from './InstallPrompt'
import NotificationPermissionPrompt from './NotificationPermissionPrompt'

afterEach(() => vi.unstubAllGlobals())

it('does not access blocked browser storage while prompts are suppressed', () => {
  vi.stubGlobal('localStorage', {
    getItem: () => { throw new DOMException('Blocked', 'SecurityError') },
    setItem: () => { throw new DOMException('Blocked', 'SecurityError') },
  })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))

  expect(() => render(<><InstallPrompt suppressed /><NotificationPermissionPrompt suppressed /></>)).not.toThrow()
})
