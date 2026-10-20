// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const push = vi.hoisted(() => ({ permission: 'default', subscribe: vi.fn().mockResolvedValue(undefined) }))

vi.mock('../hooks/useAuth', () => ({ default: () => ({ user: { id: 'student-1' } }) }))
vi.mock('../hooks/usePushNotifications', () => ({ default: () => push }))

import InstallPrompt from './InstallPrompt'
import NotificationPermissionPrompt from './NotificationPermissionPrompt'

afterEach(() => { cleanup(); vi.unstubAllGlobals(); push.permission = 'default'; push.subscribe.mockClear() })

function supportNotifications() {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  })
  vi.stubGlobal('Notification', { permission: 'default' })
  vi.stubGlobal('PushManager', {})
  vi.stubGlobal('navigator', { serviceWorker: {} })
}

it('requests notifications only after the inline invitation is enabled', async () => {
  supportNotifications()
  render(<NotificationPermissionPrompt inline />)
  expect(push.subscribe).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Enable' }))
  await waitFor(() => expect(push.subscribe).toHaveBeenCalledTimes(1))
})

it('keeps the inline notification invitation dismissed after remount', () => {
  supportNotifications()
  const first = render(<NotificationPermissionPrompt inline />)
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification prompt' }))
  first.unmount()
  render(<NotificationPermissionPrompt inline />)
  expect(screen.queryByRole('button', { name: 'Enable' })).toBeNull()
})

it('dismisses both responsive invitation instances together', () => {
  supportNotifications()
  render(<><NotificationPermissionPrompt inline /><NotificationPermissionPrompt /></>)
  expect(screen.getAllByRole('button', { name: 'Enable' })).toHaveLength(2)
  fireEvent.click(screen.getAllByRole('button', { name: 'Dismiss notification prompt' })[0])
  expect(screen.queryByRole('button', { name: 'Enable' })).toBeNull()
})

it.each(['granted', 'denied'])('does not invite an account with %s notification permission', permission => {
  supportNotifications()
  push.permission = permission
  render(<NotificationPermissionPrompt inline />)
  expect(screen.queryByRole('button', { name: 'Enable' })).toBeNull()
  expect(push.subscribe).not.toHaveBeenCalled()
})

it('does not access blocked browser storage while prompts are suppressed', () => {
  vi.stubGlobal('localStorage', {
    getItem: () => { throw new DOMException('Blocked', 'SecurityError') },
    setItem: () => { throw new DOMException('Blocked', 'SecurityError') },
  })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))

  expect(() => render(<><InstallPrompt suppressed /><NotificationPermissionPrompt suppressed /></>)).not.toThrow()
})
