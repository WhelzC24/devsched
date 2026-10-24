// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({ reset: vi.fn() }))
vi.mock('../../features/instructor-requests/InstructorRequestsPanel', () => ({ default: () => null }))
vi.mock('../../lib/supabase', () => ({ supabase: {
  from: () => ({ select: () => ({ eq: () => ({ limit: async () => ({ count: 3, error: null }) }) }) }),
  auth: { resetPasswordForEmail: mock.reset },
} }))
vi.mock('../../lib/profilePii', () => ({ getAdminProfiles: async () => [
  { id: 'one', full_name: 'Taylor', email: 'one@example.com', role: 'student', department: null, year_level: null },
  { id: 'two', full_name: 'Taylor', email: 'two@example.com', role: 'student', department: null, year_level: null },
  { id: 'three', full_name: null, email: 'three@example.com', role: 'instructor', department: null, year_level: null },
] }))
import UsersTab from './UsersTab'

afterEach(() => { cleanup(); vi.clearAllMocks() })

it('identifies reset recipients with duplicate or missing display names without sending mail', async () => {
  render(<UsersTab />)
  expect(await screen.findByRole('button', { name: 'Send password reset email to Taylor - one@example.com' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Send password reset email to Taylor - two@example.com' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Send password reset email to three@example.com' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /\$\{/ })).toBeNull()
  fireEvent.change(screen.getByPlaceholderText('Search users...'), { target: { value: 'three@example.com' } })
  expect(screen.queryByRole('button', { name: /one@example.com/ })).toBeNull()
  expect(mock.reset).not.toHaveBeenCalled()
})
