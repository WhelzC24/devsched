// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ auth: { loading: false, user: { id: 'admin', role: 'admin' } as { id: string; role: string } | null, needsOnboarding: false, admissionLoading: true, admission: null as null | { state: string } } }))
vi.mock('../hooks/useAuth', () => ({ default: () => mock.auth }))
import ProtectedRoute from './ProtectedRoute'
afterEach(cleanup)
beforeEach(() => { Object.assign(mock.auth, { loading: false, user: { id: 'admin', role: 'admin' }, needsOnboarding: false, admissionLoading: true, admission: null }) })
function AuthDestination() { const location = useLocation(); return <output data-testid="auth-destination">{location.pathname}{location.search}{location.hash}</output> }
function PublicEntry({ path = '/' }: { path?: string }) { return <MemoryRouter initialEntries={[path]}><Routes>
  <Route path="/" element={<ProtectedRoute><h1>Authorized workspace</h1></ProtectedRoute>} />
  <Route path="/auth" element={<AuthDestination />} />
</Routes></MemoryRouter> }
it('explicitly opens the introduction when a signed-out visitor returns to the root', () => {
  mock.auth.user = null
  render(<PublicEntry />)
  expect(screen.getByTestId('auth-destination').textContent).toBe('/auth?view=intro')
})
it('preserves callback query and fragment context at the public root', () => {
  mock.auth.user = null
  render(<PublicEntry path="/?code=callback&notice=password-updated#error=expired" />)
  const destination = screen.getByTestId('auth-destination').textContent!
  expect(destination).toContain('code=callback')
  expect(destination).toContain('notice=password-updated')
  expect(destination).toContain('view=intro')
  expect(destination).toContain('#error=expired')
})
it.each(['signin', 'signup', 'confirm-email'])('preserves an explicit root %s choice', view => {
  mock.auth.user = null
  render(<PublicEntry path={`/?view=${view}`} />)
  expect(screen.getByTestId('auth-destination').textContent).toBe(`/auth?view=${view}`)
})
it.each(['student', 'instructor', 'admin'])('keeps authenticated %s root routing inside the workspace', role => {
  Object.assign(mock.auth, { user: { id: 'active', role }, admissionLoading: false, admission: { state: 'active' } })
  render(<PublicEntry />)
  expect(screen.getByRole('heading', { name: 'Authorized workspace' })).toBeTruthy()
})
function View() { return <MemoryRouter initialEntries={['/admin-dashboard']}><Routes>
  <Route path="/admin-dashboard" element={<ProtectedRoute><h1>Private users panel</h1></ProtectedRoute>} />
  <Route path="/account-status" element={<h1>Applicant status</h1>} />
</Routes></MemoryRouter> }
it('preserves the destination while initial admission is loading', () => {
  Object.assign(mock.auth, { admissionLoading: true, admission: null })
  const { rerender } = render(<View />)
  expect(screen.queryByRole('heading', { name: 'Applicant status' })).toBeNull()
  Object.assign(mock.auth, { admissionLoading: false, admission: { state: 'active' } })
  rerender(<View />)
  expect(screen.getByRole('heading', { name: 'Private users panel' })).toBeTruthy()
})
it('redirects a pending applicant away from a protected portal', () => {
  Object.assign(mock.auth, { admissionLoading: false, admission: { state: 'instructor_pending' } })
  render(<View />)
  expect(screen.getByRole('heading', { name: 'Applicant status' })).toBeTruthy()
})

it('preserves a student destination while active admission refreshes an incomplete profile', () => {
  Object.assign(mock.auth, { user: { id: 'student' }, admissionLoading: false, admission: { state: 'active' }, needsOnboarding: true, profileLoading: true })
  const { rerender } = render(<View />)
  expect(screen.queryByRole('heading', { name: 'Applicant status' })).toBeNull()
  Object.assign(mock.auth, { user: { id: 'student', role: 'student' }, needsOnboarding: false, profileLoading: false })
  rerender(<View />)
  expect(screen.getByRole('heading', { name: 'Private users panel' })).toBeTruthy()
})
