// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ accountId: 'teacher', unavailable: false, timestamp: null as string | null }))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: { id: mock.accountId, role: 'instructor' } }) }))
vi.mock('./useStudentSignins', () => ({ useStudentSignins: () => ({ loading: false, unavailable: mock.unavailable, times: new Map([['student', mock.timestamp]]), refresh: vi.fn() }) }))
vi.mock('../../lib/profilePii', () => ({ getProfiles: async () => new Map([['student', { full_name: 'QA Student', email: 'qa@example.test' }]]) }))
vi.mock('../../lib/supabase', () => ({ supabase: { from: (table: string) => {
  const rows = table === 'course_sections' ? [{ id: 'course', name: 'Course' }] : table === 'enrollments' ? [{ student_id: 'student', section_id: 'course' }] : []
  const query = { select: () => query, eq: () => query, in: () => query, lt: () => query, not: () => query, then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(resolve) }
  return query
} } }))
import StudentsTab from './StudentsTab'
beforeEach(() => { mock.accountId = 'teacher'; mock.unavailable = false; mock.timestamp = null })
afterEach(cleanup)
it('shows unknown authentication honestly and renders a known time semantically', async () => {
  const view = render(<StudentsTab />)
  await screen.findByText('QA Student')
  expect(screen.getByText('No successful sign-in recorded')).toBeTruthy()
  mock.timestamp = '2026-11-03T01:00:00Z'; view.rerender(<StudentsTab />)
  expect(document.querySelector('time')?.dateTime).toBe(mock.timestamp)
  expect(screen.getByRole('columnheader', { name: 'Last successful sign-in' })).toBeTruthy()
})
it('labels unavailable history separately and exposes a retry', async () => {
  mock.unavailable = true; render(<StudentsTab />)
  await screen.findByText('QA Student')
  expect(screen.getByText('Unavailable')).toBeTruthy()
  expect(screen.queryByText('No successful sign-in recorded')).toBeNull()
  expect(screen.getByRole('button', { name: 'Retry sign-in history' })).toBeTruthy()
})
