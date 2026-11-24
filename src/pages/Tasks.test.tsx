// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router-dom'
import type { Task } from '../hooks/useTasks'

const mock = vi.hoisted(() => ({
  createTask: vi.fn(async () => task('new-personal')),
  updateTask: vi.fn(async () => ({})),
  deleteTask: vi.fn(async () => undefined),
  publishDraft: vi.fn(async () => undefined),
  discardDraft: vi.fn(async () => undefined),
  tasks: [] as Task[],
  user: { id: 'instructor-1', role: 'instructor' as 'student' | 'instructor' },
  isOnline: true,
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
  publishDraft: mock.publishDraft,
  discardDraft: mock.discardDraft,
}) }))
vi.mock('../hooks/useOnlineStatus', () => ({ default: () => mock.isOnline }))
vi.mock('../features/workload/useAcademicWork', () => ({ useAcademicWork: () => ({ cards: [], courses: [], loading: false, error: null, available: true, cached: false, offline: false, retry: vi.fn() }) }))

import Tasks from './Tasks'

HTMLDialogElement.prototype.showModal = function () { this.open = true }
HTMLDialogElement.prototype.close = function () { this.open = false }
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  mock.user = { id: 'instructor-1', role: 'instructor' }
  mock.isOnline = true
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

function CurrentTaskLocation() {
  const location = useLocation()
  return <output aria-label="Task URL">{location.pathname}{location.search}</output>
}

it('reveals the exact created task despite a search filter and an identical older title', async () => {
  HTMLElement.prototype.scrollIntoView = vi.fn()
  mock.tasks = [task('older', { title: 'Same title' })]
  mock.createTask.mockImplementationOnce(async () => {
    const created = task('created-uuid', { title: 'Same title', status: 'completed' })
    mock.tasks = [...mock.tasks, created]
    return created
  })
  render(<MemoryRouter initialEntries={['/tasks?keep=on&view=personal']}><Tasks /><CurrentTaskLocation /></MemoryRouter>)
  fireEvent.change(screen.getAllByLabelText('Search tasks')[0], { target: { value: 'unmatched filter' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add Task' }))
  fireEvent.change(await screen.findByPlaceholderText('What needs to be done?'), { target: { value: 'Same title' } })
  fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'completed' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create Task' }))
  await waitFor(() => expect(screen.getByLabelText('Task URL').textContent).toBe('/tasks?keep=on&view=personal&task=created-uuid'))
  expect(screen.getByRole('group', { name: 'Task: Same title' }).id).toBe('task-created-uuid')
  expect(document.getElementById('task-older')).toBeNull()
  fireEvent.change(screen.getAllByLabelText('Search tasks')[0], { target: { value: 'another filter' } })
  await waitFor(() => expect(screen.getByLabelText('Task URL').textContent).toBe('/tasks?keep=on&view=personal'))
  expect(screen.queryByRole('group', { name: 'Task: Same title' })).toBeNull()
})

it.each(['student', 'instructor'] as const)('keeps a linked personal task in Personal when a %s searches', async role => {
  mock.user = { id: 'owner', role }
  mock.tasks = [task('private-task', { created_by: 'owner' })]
  render(<MemoryRouter initialEntries={['/tasks?task=private-task']}><Tasks /><CurrentTaskLocation /></MemoryRouter>)

  fireEvent.change(screen.getAllByLabelText('Search tasks')[0], { target: { value: 'search' } })

  await waitFor(() => expect(screen.getByLabelText('Task URL').textContent).toBe('/tasks?view=personal'))
  expect(screen.getAllByLabelText('Search tasks')[0]).toHaveProperty('value', 'search')
})

it('creates an instructor personal task and exposes management only for it', async () => {
  mock.tasks = [
    task('Instructor private task'),
    task('Course assignment', { section_id: 'section-1' }),
    task('Student project task', { project_id: 'project-1', created_by: 'student-1', assigned_to: 'student-1' }),
  ]
  render(<MemoryRouter initialEntries={['/tasks?view=personal']}><Tasks /></MemoryRouter>)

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

it('keeps project task management in its source workspace when opening a legacy task link', async () => {
  mock.user = { id: 'student-leader', role: 'student' }
  mock.tasks = [task('Delegate project task', {
    project_id: 'project-1',
    created_by: 'student-leader',
    assigned_to: 'student-member',
    assigneeName: 'Student Member',
  })]

  render(<MemoryRouter initialEntries={['/tasks?task=Delegate%20project%20task']}><Tasks /><CurrentTaskLocation /></MemoryRouter>)
  await waitFor(() => expect(screen.getByLabelText('Task URL').textContent).toBe('/projects/project-1?task=Delegate%20project%20task'))
  expect(screen.queryByRole('button', { name: 'Edit task: Delegate project task' })).toBeNull()
})

it('separates student personal tasks from course and project task rows', () => {
  mock.isOnline = false
  mock.user = { id: 'student-1', role: 'student' }
  mock.tasks = [task('Online project task', { project_id: 'project-1', created_by: 'student-1', assigned_to: 'student-1' })]

  render(<MemoryRouter initialEntries={['/tasks?view=personal']}><Tasks /></MemoryRouter>)
  expect(screen.queryByText('Online project task')).toBeNull()
})

it('keeps unpublished local drafts out of Personal Priority', () => {
  mock.tasks = [
    task('Unpublished reminder', { offlineMutationState: 'draft' }),
    task('Published reminder'),
  ]
  render(<MemoryRouter initialEntries={['/tasks?view=personal&mode=priority']}><Tasks /></MemoryRouter>)
  expect(screen.getByRole('link', { name: 'Open task: Published reminder' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Open task: Unpublished reminder' })).toBeNull()
})

it('shows an explicit create action for a local draft without normal edit or drag controls', async () => {
  mock.tasks = [task('Saved copy', { id: 'local-draft', offlineMutationState: 'draft' })]
  render(<MemoryRouter initialEntries={['/tasks?view=personal']}><Tasks /><CurrentTaskLocation /></MemoryRouter>)

  expect(screen.getByText('Local draft')).toBeTruthy()
  expect(screen.getByTitle('Create this local draft before moving it.')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Edit task: Saved copy' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Create task' }).closest('[aria-disabled="true"]')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Create task' }))
  await waitFor(() => expect(mock.publishDraft).toHaveBeenCalledWith('local-draft'))
  await waitFor(() => expect(screen.getByLabelText('Task URL').textContent).toBe('/tasks?view=personal&task=local-draft'))
})
it.each(['student', 'instructor'] as const)('opens the automatic board by default for %s and switches to private personal tasks', role => {
  mock.user = { id: 'instructor-1', role }
  mock.tasks = [task('Private')]
  render(<MemoryRouter><Tasks /></MemoryRouter>)
  expect(screen.getByRole('region', { name: role === 'student' ? 'Coursework' : 'Teaching Work' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Add Task' })).toBeNull()
  fireEvent.click(screen.getByRole('radio', { name: 'Personal' }))
  expect(screen.getByRole('button', { name: 'Add Task' })).toBeTruthy()
})
