// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react'
import type { ComponentType, ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  listener: undefined as undefined | ((event: string, session: unknown) => void),
  subscribe: vi.fn(),
  getSession: vi.fn(),
  audit: vi.fn(async () => ({ error: null })),
  releasePurge: undefined as undefined | (() => void),
  purgeAccount: vi.fn(),
  blockAccountWrites: vi.fn(),
  allowAccountWrites: vi.fn(),
  listMutations: vi.fn(async () => []),
  updateMutation: vi.fn(async () => undefined),
  flagAccountRoleChange: vi.fn(async () => undefined),
  upsert: vi.fn(async () => ({ error: null })),
  getCurrentProfile: vi.fn(async () => ({
    id: 'student-a', role: 'student', full_name: 'Student A', avatar_url: null, onboarding_completed: true,
  })),
}))
vi.mock('../features/auth/useInstructorRequest', () => ({ useInstructorRequest: () => ({
  admission: { state: 'active', request: null }, admissionLoading: false, admissionError: '', admissionOffline: false, refreshAdmission: vi.fn(),
}) }))

vi.mock('../lib/offline/offlineStore', () => ({
  offlineStore: { purgeAccount: mock.purgeAccount, blockAccountWrites: mock.blockAccountWrites, allowAccountWrites: mock.allowAccountWrites, listMutations: mock.listMutations, updateMutation: mock.updateMutation, flagAccountRoleChange: mock.flagAccountRoleChange },
}))
vi.mock('../lib/profilePii', () => ({
  getCurrentProfile: () => mock.getCurrentProfile(),
}))
vi.mock('../lib/avatars', () => ({ importProviderAvatar: async () => null }))
vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: () => mock.getSession(),
      onAuthStateChange: (listener: (event: string, session: unknown) => void) => {
        mock.listener = listener
        mock.subscribe(listener)
        return { data: { subscription: { unsubscribe: () => {} } } }
      },
      signOut: async () => {},
    },
    from: () => ({ insert: mock.audit, upsert: mock.upsert }),
  },
}))

import * as authModule from './useAuth'
import { saveRecoveryAccountId } from '../lib/passwordRecovery'
import {
  clearWelcomeCompletionForSession,
  hasWelcomeCompletionInSession,
  markWelcomeCompleteForSession,
} from '../features/guidance/welcomeSession'

const useAuth = authModule.default
const AuthProvider = authModule.AuthProvider as ComponentType<{ children: ReactNode }>

function AuthTestProvider({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>
}

const profileStorage = new Map<string, string>()

it('keeps profile readiness pending until the admission-triggered student refresh finishes', async () => {
  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
  await waitFor(() => expect(result.current.user?.role).toBe('student'))
  let release!: (value: Awaited<ReturnType<typeof mock.getCurrentProfile>>) => void
  mock.getCurrentProfile.mockImplementationOnce(() => new Promise(resolve => { release = resolve }))
  act(() => window.dispatchEvent(new Event('devsched-admission-updated')))
  expect(result.current.profileLoading).toBe(true)
  await act(async () => release({ id: 'student-a', role: 'student', full_name: 'Student A', avatar_url: null, onboarding_completed: true }))
  await waitFor(() => expect(result.current.profileLoading).toBe(false))
})

it('does not classify an unavailable uncached profile as a student', async () => {
  mock.getCurrentProfile.mockRejectedValueOnce(new Error('Profile unavailable'))
  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.user?.role).toBeUndefined()
})

it('preserves and flags queued work before exposing a changed account role', async () => {
  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
  await waitFor(() => expect(result.current.user?.role).toBe('student'))
  mock.getCurrentProfile.mockResolvedValueOnce({ id: 'student-a', role: 'instructor', full_name: 'Student A', avatar_url: null, onboarding_completed: true })
  act(() => window.dispatchEvent(new Event('devsched-profile-updated')))
  await waitFor(() => expect(result.current.user?.role).toBe('instructor'))
  expect(mock.flagAccountRoleChange).toHaveBeenCalledWith('student-a', 'instructor')
})
it('does not apply an older profile refresh after newer instructor approval', async () => {
  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
  await waitFor(() => expect(result.current.user?.role).toBe('student'))
  let release!: () => void
  mock.getCurrentProfile.mockImplementationOnce(() => new Promise(resolve => { release = () => resolve({ id: 'student-a', role: 'student', full_name: 'Old Profile', avatar_url: null, onboarding_completed: true }) }))
  act(() => window.dispatchEvent(new Event('devsched-profile-updated')))
  mock.getCurrentProfile.mockResolvedValueOnce({ id: 'student-a', role: 'instructor', full_name: 'Approved Faculty', avatar_url: null, onboarding_completed: true })
  act(() => window.dispatchEvent(new Event('devsched-profile-updated')))
  await waitFor(() => expect(result.current.user?.role).toBe('instructor'))
  await act(async () => release())
  expect(result.current.user?.role).toBe('instructor')
})

beforeEach(() => {
  clearWelcomeCompletionForSession('student-a')
  mock.listener = undefined
  mock.getSession.mockReset().mockResolvedValue({ data: { session: { user: { id: 'student-a', email: 'student-a@example.com' } } } })
  mock.subscribe.mockClear()
  mock.audit.mockClear()
  mock.purgeAccount.mockResolvedValue(undefined)
  mock.blockAccountWrites.mockClear()
  mock.allowAccountWrites.mockClear()
  mock.upsert.mockReset().mockResolvedValue({ error: null })
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => profileStorage.get(key) ?? null,
      setItem: (key: string, value: string) => { profileStorage.set(key, value) },
      removeItem: (key: string) => { profileStorage.delete(key) },
      clear: () => { profileStorage.clear() },
    },
  })
})

it('handles password recovery without another observer or a login audit', async () => {
  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
  await waitFor(() => expect(result.current.user?.id).toBe('student-a'))
  act(() => mock.listener?.('PASSWORD_RECOVERY', { user: { id: 'student-a' } }))
  await waitFor(() => expect(result.current.recoveryAccountId).toBe('student-a'))
  expect(mock.subscribe).toHaveBeenCalledTimes(1)
  expect(mock.audit).not.toHaveBeenCalled()
  act(() => mock.listener?.('SIGNED_OUT', null))
  await waitFor(() => expect(result.current.recoveryAccountId).toBeNull())
})

afterEach(() => {
  cleanup()
  saveRecoveryAccountId(null)
  vi.unstubAllGlobals()
  mock.getCurrentProfile.mockReset()
  mock.getCurrentProfile.mockResolvedValue({
    id: 'student-a', role: 'student', full_name: 'Student A', avatar_url: null, onboarding_completed: true,
  })
  profileStorage.clear()
  clearWelcomeCompletionForSession('student-a')
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
})

it('restores account-bound recovery intent after reload and clears it on account switch', async () => {
  saveRecoveryAccountId('student-a')
  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
  await waitFor(() => expect(result.current.recoveryAccountId).toBe('student-a'))
  act(() => mock.listener?.('SIGNED_IN', { user: { id: 'student-b' } }))
  await waitFor(() => expect(result.current.recoveryAccountId).toBeNull())
})

it('restores matching recovery intent when SIGNED_IN precedes the initial session result', async () => {
  saveRecoveryAccountId('student-a')
  let releaseSession: ((value: unknown) => void) | undefined
  mock.getSession.mockImplementationOnce(() => new Promise(resolve => { releaseSession = resolve }))
  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
  act(() => mock.listener?.('SIGNED_IN', { user: { id: 'student-a' } }))
  await waitFor(() => expect(result.current.user?.id).toBe('student-a'))
  await act(async () => { releaseSession?.({ data: { session: { user: { id: 'student-a' } } } }) })
  expect(result.current.recoveryAccountId).toBe('student-a')
  expect(mock.subscribe).toHaveBeenCalledTimes(1)
})

it('establishes recovery intent before profile loading finishes', async () => {
  mock.getCurrentProfile.mockImplementation(() => new Promise(() => {}))
  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
  act(() => mock.listener?.('PASSWORD_RECOVERY', { user: { id: 'student-a' } }))
  await waitFor(() => expect(result.current.recoveryAccountId).toBe('student-a'))
  expect(result.current.loading).toBe(true)
})

it('clears the visible session before account cache cleanup completes', async () => {
  mock.purgeAccount.mockImplementationOnce(() => new Promise<void>(resolve => {
    mock.releasePurge = resolve
  }))

  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
  await waitFor(() => expect(result.current.user?.id).toBe('student-a'))

  act(() => mock.listener?.('SIGNED_OUT', null))

  expect(mock.blockAccountWrites).toHaveBeenCalledWith('student-a')
  await waitFor(() => expect(mock.purgeAccount).toHaveBeenCalledWith('student-a'))
  await waitFor(() => expect(result.current.user).toBeNull())

  await act(async () => { mock.releasePurge?.() })
})

it('clears the legacy authenticated response cache before fetching a signed-in profile', async () => {
  let releaseCacheClear: (() => void) | undefined
  const deleteCache = vi.fn(() => new Promise<boolean>(resolve => {
    releaseCacheClear = () => resolve(true)
  }))
  vi.stubGlobal('caches', { delete: deleteCache })

  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })

  await waitFor(() => expect(deleteCache).toHaveBeenCalledWith('api-cache'))
  expect(mock.getCurrentProfile).not.toHaveBeenCalled()

  await act(async () => { releaseCacheClear?.() })
  await waitFor(() => expect(result.current.user?.id).toBe('student-a'))
})

it('shares one auth observer across multiple consumers', async () => {
  function Consumers() {
    const first = useAuth()
    const second = useAuth()
    return <output>{`${first.user?.id}:${second.user?.id}`}</output>
  }

  render(<AuthProvider><Consumers /></AuthProvider>)

  await screen.findByText('student-a:student-a')
  expect(mock.subscribe).toHaveBeenCalledTimes(1)
})

it('hides the previous account before cache cleanup during a direct account switch', async () => {
  mock.purgeAccount.mockImplementationOnce(() => new Promise<void>(resolve => {
    mock.releasePurge = resolve
  }))

  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
  await waitFor(() => expect(result.current.user?.id).toBe('student-a'))

  mock.getCurrentProfile.mockResolvedValueOnce({
    id: 'student-b', role: 'student', full_name: 'Student B', avatar_url: null, onboarding_completed: true,
  })
  act(() => mock.listener?.('SIGNED_IN', { user: { id: 'student-b', email: 'student-b@example.com' } }))

  await waitFor(() => expect(mock.purgeAccount).toHaveBeenCalledWith('student-a'))
  await waitFor(() => expect(result.current).toMatchObject({ loading: true, user: null }))

  await act(async () => { mock.releasePurge?.() })
  await waitFor(() => expect(result.current.user?.id).toBe('student-b'))
})

it('uses the cached account profile after an offline session restore', async () => {
  window.localStorage.setItem('devsched.profile.v2.student-a', JSON.stringify({
    role: 'instructor', full_name: 'Offline Instructor', avatar_url: null, onboarding_completed: true,
  }))
  mock.getCurrentProfile.mockRejectedValueOnce(new Error('Network unavailable'))
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })

  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })

  await waitFor(() => expect(result.current.user).toMatchObject({ id: 'student-a', role: 'instructor' }))
  expect(result.current.needsOnboarding).toBe(false)
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
})

it('keeps required onboarding when an offline session has no profile cache', async () => {
  mock.getCurrentProfile.mockRejectedValueOnce(new Error('Network unavailable'))
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })

  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })

  await waitFor(() => expect(result.current.user?.id).toBe('student-a'))
  expect(result.current.needsOnboarding).toBe(true)
})

it('caches only the profile fields required for an offline session restore', async () => {
  mock.getCurrentProfile.mockResolvedValueOnce({
    id: 'student-a',
    role: 'student',
    full_name: 'Student A',
    avatar_url: null,
    onboarding_completed: true,
    student_id: '2026001',
    department: 'Computer Studies',
    year_level: '4',
  } as never)

  renderHook(() => useAuth(), { wrapper: AuthTestProvider })

  await waitFor(() => expect(profileStorage.get('devsched.profile.v2.student-a')).toBeTruthy())
  expect(JSON.parse(profileStorage.get('devsched.profile.v2.student-a') ?? '{}')).toEqual({
    role: 'student',
    full_name: 'Student A',
    avatar_url: null,
    onboarding_completed: true,
  })
})

it('rechecks a cached profile on reconnect so role and onboarding changes take effect', async () => {
  window.localStorage.setItem('devsched.profile.v2.student-a', JSON.stringify({
    role: 'instructor', full_name: 'Offline Instructor', avatar_url: null, onboarding_completed: true,
  }))
  mock.getCurrentProfile
    .mockRejectedValueOnce(new Error('Network unavailable'))
    .mockResolvedValueOnce({
      id: 'student-a', role: 'student', full_name: 'Current Student', avatar_url: null, onboarding_completed: false,
    })
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
  await waitFor(() => expect(result.current.user?.role).toBe('instructor'))

  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
  act(() => window.dispatchEvent(new Event('online')))

  await waitFor(() => expect(result.current.user).toMatchObject({ role: 'student', full_name: 'Current Student' }))
  expect(result.current.needsOnboarding).toBe(true)
})

it('refreshes the cached profile and onboarding state after a profile update', async () => {
  mock.getCurrentProfile
    .mockResolvedValueOnce({
      id: 'student-a', role: 'student', full_name: 'Student A', avatar_url: null, onboarding_completed: false,
    })
    .mockResolvedValueOnce({
      id: 'student-a', role: 'student', full_name: 'Student A', avatar_url: null, onboarding_completed: true,
    })

  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
  await waitFor(() => expect(result.current.needsOnboarding).toBe(true))

  act(() => window.dispatchEvent(new Event('devsched-profile-updated')))

  await waitFor(() => expect(result.current.needsOnboarding).toBe(false))
  expect(JSON.parse(profileStorage.get('devsched.profile.v2.student-a') ?? '{}')).toMatchObject({
    onboarding_completed: true,
  })
})

it('clears an account profile cache after sign out', async () => {
  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
  await waitFor(() => expect(result.current.user?.id).toBe('student-a'))
  expect(profileStorage.get('devsched.profile.v2.student-a')).toBeTruthy()

  act(() => mock.listener?.('SIGNED_OUT', null))

  await waitFor(() => expect(result.current.user).toBeNull())
  expect(profileStorage.get('devsched.profile.v2.student-a')).toBeUndefined()
})

it('does not recache a profile when sign-out happens during profile loading', async () => {
  let releaseUpsert: (() => void) | undefined
  mock.getCurrentProfile.mockImplementationOnce(() => new Promise(resolve => {
    releaseUpsert = () => resolve({ id: 'student-a', role: 'student', full_name: 'Student', avatar_url: null, onboarding_completed: true })
  }))
  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
  await waitFor(() => expect(mock.getCurrentProfile).toHaveBeenCalledOnce())

  act(() => mock.listener?.('SIGNED_OUT', null))
  await waitFor(() => expect(result.current.user).toBeNull())
  await act(async () => { releaseUpsert?.() })

  expect(profileStorage.has('devsched.profile.v2.student-a')).toBe(false)
})

it('clears the session-only welcome marker when an account signs out', async () => {
  markWelcomeCompleteForSession('student-a')
  expect(hasWelcomeCompletionInSession('student-a')).toBe(true)
  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
  await waitFor(() => expect(result.current.user?.id).toBe('student-a'))

  act(() => mock.listener?.('SIGNED_OUT', null))

  await waitFor(() => expect(result.current.user).toBeNull())
  expect(hasWelcomeCompletionInSession('student-a')).toBe(false)
})


it.each(['SIGNED_OUT', 'SIGNED_IN'])('revokes this device push subscription when leaving the account via %s', async (event) => {
  const unsubscribe = vi.fn(async () => true)
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: {
    getRegistration: async () => ({ pushManager: { getSubscription: async () => ({ unsubscribe }) } }),
  } })
  try {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
    await waitFor(() => expect(result.current.user?.id).toBe('student-a'))
    expect(unsubscribe).not.toHaveBeenCalled()
    act(() => mock.listener?.(event, event === 'SIGNED_IN' ? { user: { id: 'student-b' } } : null))
    await waitFor(() => expect(unsubscribe).toHaveBeenCalledTimes(1))
  } finally {
    Reflect.deleteProperty(navigator, 'serviceWorker')
  }
})

it('finishes initial authentication when reconnect fires during profile loading', async () => {
  let release!: (value: Awaited<ReturnType<typeof mock.getCurrentProfile>>) => void
  mock.getCurrentProfile.mockImplementationOnce(() => new Promise(resolve => { release = resolve }))
  const { result } = renderHook(() => useAuth(), { wrapper: AuthTestProvider })
  await waitFor(() => expect(mock.getCurrentProfile).toHaveBeenCalledTimes(1))
  await act(async () => { window.dispatchEvent(new Event('online')) })
  await act(async () => release({ id: 'student-a', role: 'student', full_name: 'Student A', avatar_url: null, onboarding_completed: true }))
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.user?.id).toBe('student-a')
})
