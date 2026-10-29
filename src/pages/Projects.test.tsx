// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router-dom'

const mock = vi.hoisted(() => ({
  insertProject: vi.fn(() => ({ error: null })),
  projectRows: [] as Record<string, unknown>[],
  projectSelect: vi.fn(() => ({ order: async () => ({ data: mock.projectRows }) })),
  enrollmentSelect: vi.fn(() => ({ eq: async () => ({ data: [] }) })),
  user: { id: 'student-1', role: 'student' },
  isOnline: true,
}))

vi.mock('../hooks/useAuth', () => ({ default: () => ({ user: mock.user }) }))
vi.mock('../hooks/useOnlineStatus', () => ({ default: () => mock.isOnline }))
vi.mock('../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: () => undefined }))
vi.mock('../features/projects/useProjectHealthClock', () => ({ useProjectHealthClock: () => new Date('2026-09-28') }))
vi.mock('../lib/profilePii', () => ({ getProfiles: async () => new Map() }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('../lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'projects') return { insert: mock.insertProject, select: mock.projectSelect }
      if (table === 'enrollments') return { select: mock.enrollmentSelect }
      if (table === 'tasks' || table === 'project_members') return { select: () => ({ in: async () => ({ data: [] }) }) }
      throw new Error(`Unexpected table: ${table}`)
    },
  },
}))

import Projects from './Projects'

HTMLDialogElement.prototype.showModal = function () { this.open = true }
HTMLDialogElement.prototype.close = function () { this.open = false }

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  mock.user = { id: 'student-1', role: 'student' }
  mock.isOnline = true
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

function ProjectLocation() {
  const location = useLocation()
  return <output aria-label="Project URL">{location.pathname}</output>
}

it('disables standalone project creation while offline', async () => {
  mock.isOnline = false

  render(<MemoryRouter><Projects /></MemoryRouter>)

  const button = await screen.findByRole('button', { name: 'New Project' })
  expect((button as HTMLButtonElement).disabled).toBe(true)
  expect(button.getAttribute('title')).toBe('Requires an internet connection to create a project.')
  expect(screen.getByRole('status').textContent).toBe('Project creation requires an internet connection.')
})

it('creates a personal project without requesting an RLS-protected return representation', async () => {
  vi.spyOn(crypto, 'randomUUID').mockReturnValue('00000000-0000-4000-8000-000000000002')
  render(<MemoryRouter initialEntries={['/projects']}><Projects /><ProjectLocation /></MemoryRouter>)

  fireEvent.click(await screen.findByRole('button', { name: 'New Project' }))
  fireEvent.change(screen.getByPlaceholderText('e.g. Thesis Project'), { target: { value: 'My personal project' } })
  fireEvent.change(screen.getAllByRole('combobox')[1]!, { target: { value: 'individual' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create Project' }))

  await waitFor(() => expect(mock.insertProject).toHaveBeenCalledWith({
    id: '00000000-0000-4000-8000-000000000002',
    name: 'My personal project',
    created_by: 'student-1',
    section_id: null,
    project_type: 'individual',
  }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New Project' })).toBeNull())
  await waitFor(() => expect(screen.getByLabelText('Project URL').textContent).toBe('/projects/00000000-0000-4000-8000-000000000002'))
})
