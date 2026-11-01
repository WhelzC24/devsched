// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ profile: vi.fn(), admission: vi.fn() }))
vi.mock('../lib/profilePii', () => ({ getCurrentProfile: mock.profile }))
vi.mock('../features/auth/accountAdmission', () => ({ getAccountAdmission: mock.admission }))
vi.mock('../lib/avatars', () => ({ importProviderAvatar: async () => null }))
vi.mock('../lib/offline/offlineStore', () => ({ offlineStore: {
  allowAccountWrites: vi.fn(), blockAccountWrites: vi.fn(), purgeAccount: vi.fn(), flagAccountRoleChange: vi.fn(),
} }))
vi.mock('../lib/supabase', () => ({ supabase: {
  auth: {
    getSession: async () => ({ data: { session: { user: { id: 'student-a', email: 'student@bisu.edu.ph' } } } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
  },
  channel: () => ({ on: () => ({ subscribe: vi.fn() }) }), removeChannel: vi.fn(),
} }))
import { AuthProvider } from './useAuth'
import ProtectedRoute from '../components/ProtectedRoute'

beforeEach(() => {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) })
})
afterEach(() => { cleanup(); vi.resetAllMocks(); vi.unstubAllGlobals() })
function View() {
  return <AuthProvider><MemoryRouter initialEntries={['/courses']}><Routes>
    <Route path="/courses" element={<ProtectedRoute roles={['student']}><h1>Student courses</h1></ProtectedRoute>} />
    <Route path="/account-status" element={<h1>Account status destination</h1>} />
  </Routes></MemoryRouter></AuthProvider>
}
it('retains the student route through delayed admission and its profile reconciliation', async () => {
  let admit!: (value: unknown) => void
  let profile!: (value: unknown) => void
  mock.profile.mockResolvedValueOnce(null).mockImplementationOnce(() => new Promise(resolve => { profile = resolve }))
  mock.admission.mockImplementationOnce(() => new Promise(resolve => { admit = resolve }))
  render(<View />)
  await waitFor(() => expect(mock.admission).toHaveBeenCalledOnce())
  expect(screen.queryByRole('heading', { name: 'Account status destination' })).toBeNull()
  await act(async () => admit({ state: 'active', request: null }))
  await waitFor(() => expect(mock.profile).toHaveBeenCalledTimes(2))
  expect(screen.queryByRole('heading', { name: 'Account status destination' })).toBeNull()
  await act(async () => profile({ id: 'student-a', role: 'student', full_name: 'Student', avatar_url: null, onboarding_completed: true }))
  expect(await screen.findByRole('heading', { name: 'Student courses' })).toBeTruthy()
})
it.each(['instructor_pending', 'setup_required'])('keeps %s accounts out of the student portal', async state => {
  mock.profile.mockResolvedValue(null)
  mock.admission.mockResolvedValue({ state, request: null })
  render(<View />)
  expect(await screen.findByRole('heading', { name: 'Account status destination' })).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Student courses' })).toBeNull()
})
it('settles to account status when active admission cannot load a trusted profile', async () => {
  mock.profile.mockRejectedValue(new Error('Profile unavailable'))
  mock.admission.mockResolvedValue({ state: 'active', request: null })
  render(<View />)
  expect(await screen.findByRole('heading', { name: 'Account status destination' })).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Student courses' })).toBeNull()
})
