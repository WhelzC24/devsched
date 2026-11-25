// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ reset: vi.fn().mockResolvedValue({ error: null }), accountId: 'teacher', unavailable: false, timestamp: null as string | null, archived: false, requests: [] as string[][], refresh: null as null | (() => Promise<void>), profileWait: null as Promise<void> | null, profileStarted: false }))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: { id: mock.accountId, role: 'instructor' } }) }))
vi.mock('./useStudentSignins', () => ({ useStudentSignins: (_account: string, ids: string[]) => { mock.requests.push(ids); return { loading: false, unavailable: mock.unavailable, times: new Map([['student', mock.timestamp]]), refresh: vi.fn() } } }))
vi.mock('../../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: (options: { onRefresh: () => Promise<void> }) => { mock.refresh = options.onRefresh } }))
vi.mock('../../lib/profilePii', () => ({ getProfiles: async () => { mock.profileStarted = true; await mock.profileWait; return new Map([['student', { full_name: 'QA Student', year_level: '2nd Year', email: 'qa@example.test' }]]) } }))
vi.mock('../../lib/supabase', () => ({ supabase: { auth: { resetPasswordForEmail: mock.reset }, from: (table: string) => {
  let rows: Record<string, unknown>[] = table === 'course_sections' ? [{ id: 'course', name: 'Course', archived_at: mock.archived ? '2026-11-03' : null }, { id: 'archived', name: 'Archived', archived_at: '2026-11-01' }] : table === 'enrollments' ? [{ student_id: 'student', section_id: 'course' }, { student_id: 'archived-student', section_id: 'archived' }] : []
  const query = { select: () => query, eq: () => query, is: (key: string, value: unknown) => { rows = rows.filter(row => row[key] === value); return query }, in: (key: string, values: unknown[]) => { rows = rows.filter(row => values.includes(row[key])); return query }, lt: () => query, not: () => query, then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(resolve) }
  return query
} } }))
import StudentsTab from './StudentsTab'
beforeEach(() => { mock.accountId = 'teacher'; mock.unavailable = false; mock.timestamp = null; mock.archived = false; mock.requests = []; mock.refresh = null; mock.profileWait = null; mock.profileStarted = false })
afterEach(cleanup)
it('shows unknown authentication honestly and renders a known time semantically', async () => {
  const view = render(<StudentsTab />)
  await screen.findByText('QA Student')
  expect(screen.getByRole('button', { name: 'Sort by Year' })).toBeTruthy()
  expect(screen.getByRole('cell', { name: '2nd Year' })).toBeTruthy()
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
it('excludes archived-only identities and withdraws them after course archive invalidation', async () => {
  render(<StudentsTab />)
  await screen.findByText('QA Student')
  expect(mock.requests.some(ids => ids.includes('archived-student'))).toBe(false)
  mock.archived = true
  await act(async () => { await mock.refresh?.() })
  await waitFor(() => expect(screen.queryByText('QA Student')).toBeNull())
  expect(screen.getByText('No students enrolled yet')).toBeTruthy()
})
it('does not restore archived students when an older profile request finishes late', async () => {
  let resolve!: () => void
  mock.profileWait = new Promise<void>(done => { resolve = done })
  render(<StudentsTab />)
  await waitFor(() => expect(mock.profileStarted).toBe(true))
  mock.archived = true
  await act(async () => { await mock.refresh?.() })
  await act(async () => { resolve() })
  expect(screen.queryByText('QA Student')).toBeNull()
  expect(screen.getByText('No students enrolled yet')).toBeTruthy()
})

it('sends the recovery link to the selected enrolled student', async () => {
  render(<StudentsTab />)
  fireEvent.click(await screen.findByRole('button', { name: 'Send password reset email to qa@example.test' }))
  await waitFor(() => expect(mock.reset).toHaveBeenCalledWith('qa@example.test', { redirectTo: `${window.location.origin}/auth` }))
})
