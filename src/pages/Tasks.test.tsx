// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import type { Task } from '../hooks/useTasks'

const mock = vi.hoisted(() => ({
  createTask: vi.fn(async () => ({})),
  updateTask: vi.fn(async () => ({})),
  deleteTask: vi.fn(async () => undefined),
  tasks: [] as Task[],
  user: { id: 'instructor-1', role: 'instructor' as 'student' | 'instructor' },
}))

vi.mock('../hooks/useAuth', () => ({ default: () => ({ user: mock.user }) }))
vi.mock('../hooks/useTasks', () => ({ default: () => ({
  tasks: mock.tasks,
  loading: false,
  error: null,
  refresh: vi.fn(),
  createTask: mock.createTask,
  updateTask: mock.updateTask,
  deleteTask: mock.deleteTask,
}) }))

import Tasks from './Tasks'

HTMLDialogElement.prototype.showModal = function () { this.open = true }
HTMLDialogElement.prototype.close = function () { this.open = false }
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  mock.user = { id: 'instructor-1', role: 'instructor' }
})

function task(id: string, overrides: Partial<Task> = {}): Task {
  return {
    id,
    title: id,
    status: 'todo',
    priority: 'medium',
    created_by: 'instructor-1',
    assigned_to: null,
    section_id: null,
    project_id: null,
    course: null,
    due_date: null,
    description: null,
    created_at: '',
    updated_at: '',
    ...overrides,
  }
}

it('creates an instructor personal task and exposes management only for it', async () => {
  mock.tasks = [
    task('Instructor private task'),
    task('Course assignment', { section_id: 'section-1' }),
    task('Student project task', { project_id: 'project-1', created_by: 'student-1', assigned_to: 'student-1' }),
  ]
  render(<MemoryRouter><Tasks /></MemoryRouter>)

  expect(screen.getAllByRole('button', { name: /^Edit task:/ })).toHaveLength(1)
  expect(screen.getByRole('button', { name: 'Edit task: Instructor private task' })).toBeTruthy()
  expect(screen.queryByText('Course assignment')).toBeNull()
  expect(screen.queryByText('Student project task')).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Edit task: Instructor private task' }))
  expect(screen.getByRole('button', { name: 'Delete task' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

  fireEvent.click(screen.getByRole('button', { name: 'Add Task' }))
  const title = await screen.findByPlaceholderText('What needs to be done?')
  fireEvent.change(title, { target: { value: 'Plan office hours' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create Task' }))

  await waitFor(() => expect(mock.createTask).toHaveBeenCalledWith('Plan office hours', expect.objectContaining({
    projectId: null,
    sectionId: null,
    assignedTo: null,
  })))
})

it('labels a student-owned project task assigned to another member as manageable and shows its assignee', () => {
  mock.user = { id: 'student-leader', role: 'student' }
  mock.tasks = [task('Delegate project task', {
    project_id: 'project-1',
    created_by: 'student-leader',
    assigned_to: 'student-member',
    assigneeName: 'Student Member',
  })]

  render(<MemoryRouter><Tasks /></MemoryRouter>)

  expect(screen.getByText('Manage')).toBeTruthy()
  expect(screen.queryByText('Your task')).toBeNull()
  expect(screen.getByText('Assigned to Student Member')).toBeTruthy()
})
