// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ auth: { loading: false, user: { id: 'admin', role: 'admin' }, needsOnboarding: false, admissionLoading: true, admission: null as null | { state: string } } }))
vi.mock('../hooks/useAuth', () => ({ default: () => mock.auth }))
import ProtectedRoute from './ProtectedRoute'
afterEach(cleanup)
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
