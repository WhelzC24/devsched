// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { NOTIFICATION_TYPE_META } from '@/lib/notificationTypeMeta'
import { MemoryRouter } from 'react-router-dom'
// Exercise the route composition without giving production features a route dependency.
// eslint-disable-next-line no-restricted-imports
import Preferences from '@/pages/Preferences'
import EmailNotificationSettings from './EmailNotificationSettings'

const mock = vi.hoisted(() => ({ user: { id: 'a' }, online: true, rpc: vi.fn(), subscribe: vi.fn() }))
vi.mock('@/hooks/useAuth', () => ({ default: () => ({ user: mock.user }) }))
vi.mock('@/hooks/useOnlineStatus', () => ({ default: () => mock.online }))
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: mock.rpc } }))
vi.mock('@/hooks/usePushNotifications', () => ({ default: () => ({ permission: 'denied', isSubscribed: false, settings: null, loading: false, isSupported: false, subscribe: mock.subscribe, unsubscribe: vi.fn(), updatePrefs: vi.fn() }) }))
const settings = (changes = {}) => ({ enabled: false, prefs: Object.fromEntries(Object.keys(NOTIFICATION_TYPE_META).map(type => [type, true])), email: 'recipient@example.test', verified: true, suppressed: false, ...changes })
beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: vi.fn(() => null), setItem: vi.fn() })
  mock.online = true; mock.rpc.mockReset(); mock.subscribe.mockClear(); mock.rpc.mockResolvedValue({ data: settings(), error: null })
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('exposes independent email controls with every type when push is unsupported and denied', async () => {
  render(<MemoryRouter><Preferences /></MemoryRouter>)
  await screen.findByText('recipient@example.test')
  expect((screen.getByRole('switch', { name: 'Push notifications' }) as HTMLInputElement).disabled).toBe(true)
  const master = screen.getByRole('switch', { name: 'Email notifications' }) as HTMLInputElement
  expect(master.checked).toBe(false)
  expect(master.disabled).toBe(false)
  expect(screen.getAllByRole('switch', { name: /^Email / })).toHaveLength(15)
  expect(screen.getByRole('switch', { name: 'Email Assignment Follow-up' })).toBeTruthy()
  mock.rpc.mockResolvedValueOnce({ data: settings({ enabled: true }), error: null })
  fireEvent.click(master)
  await screen.findByText('Email preferences saved')
  expect(master.checked).toBe(true)
  expect(mock.subscribe).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('switch', { name: 'Email Task Assigned' }))
  await waitFor(() => expect(mock.rpc).toHaveBeenLastCalledWith('set_email_notification_preference', { p_type: 'task_assigned', p_enabled: false }))
})

it('requires verification and explains suppression separately', async () => {
  mock.rpc.mockResolvedValue({ data: settings({ verified: false, suppressed: true }), error: null })
  render(<EmailNotificationSettings />)
  await screen.findByText(/verify your account email/i)
  expect((screen.getByRole('switch', { name: 'Email notifications' }) as HTMLInputElement).disabled).toBe(true)
  expect(screen.getByText(/bounce or spam complaint/i)).toBeTruthy()
})

it('keeps the focused switch available while saving and ignores duplicate input', async () => {
  render(<EmailNotificationSettings />)
  await screen.findByText('recipient@example.test')
  const master=screen.getByRole('switch',{name:'Email notifications'}) as HTMLInputElement
  let finish!: (value: {data: ReturnType<typeof settings>;error:null})=>void
  mock.rpc.mockReturnValueOnce(new Promise(resolve=>{finish=resolve}))
  master.focus()
  fireEvent.click(master)
  await screen.findByText('Saving email preferences...')
  expect(master.disabled).toBe(false)
  expect(master.getAttribute('aria-disabled')).toBe('true')
  fireEvent.click(master)
  expect(mock.rpc).toHaveBeenCalledTimes(2)
  await act(async()=>finish({data:settings({enabled:true}),error:null}))
  expect(document.activeElement).toBe(master)
  expect(master.checked).toBe(true)
  fireEvent.click(master)
  await waitFor(()=>expect(mock.rpc).toHaveBeenLastCalledWith('set_email_notification_preference',{p_enabled:false,p_type:null}))
})

it('disables offline controls without claiming a save', async () => {
  const { rerender } = render(<EmailNotificationSettings />)
  await screen.findByText('recipient@example.test')
  mock.online = false
  rerender(<EmailNotificationSettings />)
  expect(screen.getByText(/connect to the internet/i)).toBeTruthy()
  expect(screen.getAllByRole('switch').every(element => (element as HTMLInputElement).disabled)).toBe(true)
  expect(screen.queryByText('Email preferences saved')).toBeNull()
})

it('reports failed saves, retains confirmed selection and retries accessibly', async () => {
  render(<EmailNotificationSettings />)
  await screen.findByText('recipient@example.test')
  mock.rpc.mockResolvedValueOnce({ data: null, error: new Error('save failed') })
  fireEvent.click(screen.getByRole('switch', { name: 'Email notifications' }))
  await screen.findByRole('alert')
  expect((screen.getByRole('switch', { name: 'Email notifications' }) as HTMLInputElement).checked).toBe(false)
  expect(screen.queryByText('Email preferences saved')).toBeNull()
  mock.rpc.mockResolvedValueOnce({ data: settings({ enabled: true }), error: null })
  fireEvent.click(screen.getByRole('button', { name: 'Retry email preferences' }))
  await screen.findByText('Email preferences saved')
})
