// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ archived: false, refresh: null as null | (() => Promise<void>) }))
vi.mock('../../hooks/useOnlineStatus', () => ({ default: () => true }))
vi.mock('../../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: (options: { onRefresh: () => Promise<void> }) => { mock.refresh = options.onRefresh } }))
vi.mock('../../lib/profilePii', () => ({ getAdminProfiles: async () => [{ id: 'teacher', role: 'instructor', full_name: 'QA Teacher' }] }))
vi.mock('../../lib/supabase', () => ({ supabase: {
  from: (table: string) => ({ select: () => {
    const result = { data: table === 'course_sections' ? [{ id: 'course', name: 'QA Course', instructor_id: 'teacher', code: 'QA', year_level: '3rd Year', section: 'Block A', class_code: 'ABC123', archived_at: mock.archived ? '2026-10-26' : null, management_revision: mock.archived ? 1 : 0 }] : [], error: null }
    return { then: Promise.resolve(result).then.bind(Promise.resolve(result)), order: async () => result, not: async () => result }
  } }),
  rpc: async () => ({ data: 'ABC123', error: null }),
} }))
import CoursesOversightTab from './CoursesOversightTab'
afterEach(() => { cleanup(); mock.archived = false; mock.refresh = null })
it('refreshes admin archive lists after another session changes the course', async () => {
  render(<MemoryRouter><CoursesOversightTab accountId="admin" /></MemoryRouter>)
  await screen.findByText('QA Course', { exact: true })
  expect(screen.getByRole('button', { name: 'Archived Courses (0)' })).toBeTruthy()
  expect(typeof mock.refresh).toBe('function')
  mock.archived = true
  await act(async () => { await mock.refresh!() })
  expect(screen.getByRole('button', { name: 'Archived Courses (1)' })).toBeTruthy()
})
