// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

const mock = vi.hoisted(() => ({
  projectRows: [] as Record<string, unknown>[],
  projectSelect: vi.fn(() => ({ order: async () => ({ data: mock.projectRows }) })),
  user: { id: 'student-1', role: 'student' },
  isOnline: true,
}))

vi.mock('../hooks/useAuth', () => ({ default: () => ({ user: mock.user }) }))
vi.mock('../hooks/useOnlineStatus', () => ({ default: () => mock.isOnline }))
vi.mock('../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: () => undefined }))
vi.mock('../features/projects/useProjectHealthClock', () => ({ useProjectHealthClock: () => new Date('2026-09-28') }))
vi.mock('../lib/profilePii', () => ({ getProfiles: async () => new Map() }))
vi.mock('../lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'projects') return { select: mock.projectSelect }
      if (table === 'tasks' || table === 'project_members') return { select: () => ({ in: async () => ({ data: [] }) }) }
      throw new Error(`Unexpected table: ${table}`)
    },
  },
}))

import Projects from './Projects'


afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  mock.user = { id: 'student-1', role: 'student' }
  mock.projectRows = []
  vi.restoreAllMocks()
})

it('shows submitted state on the project list instead of deriving an overdue label', async () => {
  mock.projectRows = [{ id: 'submitted-project', name: 'Submitted capstone', description: null, status: 'active', due_date: '2026-01-01', archived_at: null, project_type: 'group', section_id: null, course_sections: null, submission_state: 'submitted' }]
  render(<MemoryRouter><Projects /></MemoryRouter>)
  expect(await screen.findByText('Submitted', { exact: true })).toBeTruthy()
  expect(screen.queryByText('Delayed', { exact: true })).toBeNull()
})

it('reports a failed project query instead of claiming there are no active projects', async () => {
  mock.projectSelect.mockReturnValueOnce({ order: async () => ({ data: null, error: { message: 'Service unavailable' } }) } as never)
  render(<MemoryRouter><Projects /></MemoryRouter>)
  expect((await screen.findByRole('alert')).textContent).toContain('unavailable')
  expect(screen.queryByText('No active projects')).toBeNull()
})

it('clears previous account projects immediately when the account changes', async () => {
  mock.projectRows = [{ id: 'private-project', name: 'Previous account project', status: 'active', project_type: 'individual', section_id: null, course_sections: null }]
  const view = render(<MemoryRouter><Projects /></MemoryRouter>)
  await screen.findByText('Previous account project')
  mock.user = { id: 'student-2', role: 'student' }
  mock.projectSelect.mockReturnValueOnce({ order: () => new Promise(() => {}) } as never)
  view.rerender(<MemoryRouter><Projects /></MemoryRouter>)
  expect(screen.queryByText('Previous account project')).toBeNull()
})
