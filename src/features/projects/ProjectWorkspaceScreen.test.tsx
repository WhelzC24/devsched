// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const mock = vi.hoisted(() => ({
  user: { id: 'teacher', role: 'instructor' },
  project: {} as Record<string, unknown>,
  rows: {} as Record<string, unknown[]>,
  profiles: new Map<string, Record<string, unknown>>(),
  inserts: [] as Array<{ table: string; value: unknown }>,
}))

vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: mock.user }) }))
vi.mock('../../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: () => undefined }))
vi.mock('../../lib/profilePii', () => ({ getProfiles: async () => mock.profiles }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('../../components/ProjectBoard', () => ({ default: (props: {
  tasks: Array<{ id: string; title: string }>
  canDragTask: (task: { id: string; title: string; created_by: string | null; assigned_to: string | null }) => boolean
  renderTaskDetails: (task: { id: string; title: string }) => React.ReactNode
}) => <div data-testid="project-board">{props.tasks.map(task => <div key={task.id} data-testid={`board-${task.id}`} data-draggable={String(props.canDragTask(task as never))}>{props.renderTaskDetails(task)}</div>)}</div> }))
vi.mock('../../lib/supabase', () => ({ supabase: { rpc: vi.fn(async () => ({ error: null })), from: (table: string) => {
  const builder = {
    select: () => builder, eq: () => builder, order: () => builder, limit: () => builder,
    insert: async (value: unknown) => { mock.inserts.push({ table, value }); return { error: null } }, update: () => builder, delete: () => builder,
    single: async () => table === 'projects' ? { data: mock.project, error: null } : { data: { id: 'changed' }, error: null },
    then: (resolve: (value: unknown) => void) => resolve({ data: mock.rows[table] ?? [], error: null }),
  }
  return builder
} } }))

import ProjectWorkspace from './ProjectWorkspaceScreen'

function profile(id: string, name: string, role: string) {
  return { id, full_name: name, email: `${id}@example.com`, role, avatar_url: null }
}

function renderWorkspace() {
  return render(<MemoryRouter initialEntries={['/projects/project-1']}><Routes><Route path="/projects/:projectId" element={<ProjectWorkspace />} /></Routes></MemoryRouter>)
}

beforeEach(() => {
  mock.inserts = []
  mock.user = { id: 'teacher', role: 'instructor' }
  mock.project = {
    id: 'project-1', name: 'Capstone', description: null, status: 'active', due_date: null, archived_at: null,
    project_type: 'group', section_id: 'section-1', created_by: 'teacher',
    course_sections: { id: 'section-1', name: 'Software Engineering', code: 'SE', year_level: '4', section: 'A', instructor_id: 'teacher' },
  }
  mock.rows = {
    project_members: [
      { id: 'bad', project_id: 'project-1', user_id: 'teacher', role: 'owner', joined_at: '' },
      { id: 'leader-row', project_id: 'project-1', user_id: 'leader', role: 'manager', joined_at: '' },
      { id: 'member-row', project_id: 'project-1', user_id: 'member', role: 'member', joined_at: '' },
    ],
    tasks: [
      { id: 'owned', title: 'Leader task', description: null, status: 'todo', priority: 'medium', due_date: null, assigned_to: 'member', created_by: 'leader', updated_at: '' },
      { id: 'historical', title: 'Historical instructor task', description: null, status: 'todo', priority: 'medium', due_date: null, assigned_to: 'member', created_by: 'teacher', updated_at: '' },
    ],
    project_comments: [], project_activity: [], project_leader_transfer_requests: [],
  }
  mock.profiles = new Map([
    ['teacher', profile('teacher', 'Teacher', 'instructor')],
    ['leader', profile('leader', 'Student Leader', 'student')],
    ['member', profile('member', 'Student Member', 'student')],
  ])
})
afterEach(cleanup)

it('gives a responsible instructor view-only oversight and comments', async () => {
  renderWorkspace()
  expect(await screen.findByRole('heading', { name: 'Project Board' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Add Task' })).toBeNull()
  expect(screen.queryByRole('button', { name: /group leader/i })).toBeNull()
  expect(screen.queryByRole('button', { name: /invite/i })).toBeNull()
  expect(screen.queryByRole('button', { name: /archive project/i })).toBeNull()
  expect(screen.queryByRole('button', { name: /delete project/i })).toBeNull()
  expect(screen.getByRole('textbox', { name: 'Project comment' }).hasAttribute('disabled')).toBe(false)
  expect(screen.getByTestId('board-owned').getAttribute('data-draggable')).toBe('false')
  expect(screen.getByText('Instructor: Teacher')).toBeTruthy()
})

it('lets a student leader create, edit, assign to students, and request transfer', async () => {
  mock.user = { id: 'leader', role: 'student' }
  renderWorkspace()
  fireEvent.click(await screen.findByRole('button', { name: 'Add Task' }))
  const assignee = screen.getByLabelText('Assignee')
  expect(within(assignee).getAllByRole('option').map(option => option.textContent)).toEqual(['Unassigned', 'Student Leader', 'Student Member'])
  expect(screen.getByRole('button', { name: 'Edit task: Leader task' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Edit task: Historical instructor task' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Request Transfer' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /invite/i })).toBeNull()
  expect(screen.getByTestId('board-owned').getAttribute('data-draggable')).toBe('true')
  expect(screen.getByTestId('board-historical').getAttribute('data-draggable')).toBe('false')
})

it('lets a standalone group leader add a student member', async () => {
  mock.user = { id: 'leader', role: 'student' }
  mock.project = { ...mock.project, section_id: null, created_by: 'leader', course_sections: null }
  mock.rows.profiles = [{ id: 'outsider', role: 'student' }]
  mock.profiles.set('outsider', profile('outsider', 'Available Student', 'student'))

  renderWorkspace()
  fireEvent.click(await screen.findByRole('button', { name: 'Invite' }))
  fireEvent.change(screen.getByLabelText('Student to invite'), { target: { value: 'outsider' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add Member' }))

  await waitFor(() => expect(mock.inserts).toContainEqual({
    table: 'project_members',
    value: { project_id: 'project-1', user_id: 'outsider', role: 'member' },
  }))
})

it('lets an administrator repair standalone project lifecycle', async () => {
  mock.user = { id: 'admin', role: 'admin' }
  mock.project = { ...mock.project, section_id: null, created_by: 'leader', course_sections: null }

  renderWorkspace()

  expect(await screen.findByRole('button', { name: 'Archive Project' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Delete Project' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Add Task' })).toBeNull()
})

it('lets a regular member move only their assigned tasks without creation controls', async () => {
  mock.user = { id: 'member', role: 'student' }
  renderWorkspace()
  await waitFor(() => expect(screen.getByTestId('project-board')).toBeTruthy())
  expect(screen.queryByRole('button', { name: 'Add Task' })).toBeNull()
  expect(screen.getByTestId('board-owned').getAttribute('data-draggable')).toBe('true')
  expect(screen.getByTestId('board-historical').getAttribute('data-draggable')).toBe('true')
})

it('limits an individual owner assignee choices to the owner and hides transfer', async () => {
  mock.user = { id: 'leader', role: 'student' }
  mock.project = { ...mock.project, project_type: 'individual', section_id: null, created_by: 'leader', course_sections: null }
  mock.rows.project_members = [{ id: 'owner', project_id: 'project-1', user_id: 'leader', role: 'owner', joined_at: '' }]
  renderWorkspace()
  fireEvent.click(await screen.findByRole('button', { name: 'Add Task' }))
  expect(within(screen.getByLabelText('Assignee')).getAllByRole('option').map(option => option.textContent)).toEqual(['Unassigned', 'Student Leader'])
  expect(screen.queryByRole('button', { name: 'Request Transfer' })).toBeNull()
})
