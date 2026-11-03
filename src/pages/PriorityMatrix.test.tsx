// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { Task } from '../hooks/useTasks'

const mock = vi.hoisted(() => ({ role: 'student', tasks: [] as Task[], loading: false }))
vi.mock('../hooks/useAuth', () => ({ default: () => ({ user: { id: 'demo', role: mock.role } }) }))
vi.mock('../hooks/useTasks', () => ({ default: () => ({ tasks: mock.tasks, loading: mock.loading, error: null, refresh: vi.fn() }) }))
vi.mock('../features/workload/useAcademicWork', () => ({ useAcademicWork: () => ({ cards: [], courses: [], loading: false, error: null, available: true, cached: false, offline: false, retry: vi.fn() }) }))
import PriorityMatrix from './PriorityMatrix'
import Tasks from './Tasks'

const scroll = vi.fn()
HTMLElement.prototype.scrollIntoView = scroll
HTMLDialogElement.prototype.showModal = function () { this.open = true }
HTMLDialogElement.prototype.close = function () { this.open = false }
afterEach(() => { cleanup(); scroll.mockClear(); mock.role = 'student'; mock.tasks = []; mock.loading = false })

function task(id: string, overrides: Partial<Task> = {}): Task {
  return { id, title: 'Same task title', status: 'todo', priority: 'high', created_by: 'demo', assigned_to: null, section_id: null, project_id: null, course: null, due_date: null, description: null, created_at: '', updated_at: '', ...overrides }
}

it.each(['student', 'instructor'])('links a personal task and focuses its board card for %s', async role => {
  mock.role = role
  mock.tasks = [task('first'), task('second')]
  mock.loading = false
  render(<MemoryRouter initialEntries={['/priority-matrix']}><Routes>
    <Route path="/priority-matrix" element={<PriorityMatrix />} />
    <Route path="/tasks" element={<Tasks />} />
  </Routes></MemoryRouter>)
  const links = screen.getAllByRole('link', { name: 'Open task: Same task title' })
  expect(links[1].getAttribute('href')).toBe('/tasks?task=second')
  fireEvent.click(links[1])
  await waitFor(() => expect(document.activeElement?.id).toBe('task-second'))
  expect(scroll).toHaveBeenCalledOnce()
  expect(document.getElementById('task-second')?.className).toContain('task-linked')
})

it('waits for tasks to load before focusing a direct link', async () => {
  mock.tasks = []
  mock.loading = true
  const tree = <MemoryRouter initialEntries={['/tasks?task=second']}><Tasks /></MemoryRouter>
  const { rerender } = render(tree)
  expect(scroll).not.toHaveBeenCalled()
  mock.tasks = [task('second')]
  mock.loading = false
  rerender(<MemoryRouter initialEntries={['/tasks?task=second']}><Tasks /></MemoryRouter>)
  await waitFor(() => expect(document.activeElement?.id).toBe('task-second'))
  expect(scroll).toHaveBeenCalledOnce()
})

it('shows individual project-task assignees in the priority matrix', () => {
  mock.tasks = [
    task('course-project-task', { project_id: 'course-project', projectSectionId: 'section-1', assigned_to: 'demo', assigneeName: 'Alex Student' }),
    task('personal-project-task', { project_id: 'personal-project', projectSectionId: null, assigned_to: 'demo', assigneeName: 'Hidden Student' }),
    task('delegated-project-task', { project_id: 'personal-project', projectSectionId: null, assigned_to: 'member-1', assigneeName: 'Student Member' }),
  ]
  mock.loading = false

  render(<MemoryRouter><PriorityMatrix /></MemoryRouter>)

  expect(screen.getByText('Assigned to Alex Student')).toBeTruthy()
  expect(screen.queryByText('Assigned to Hidden Student')).toBeNull()
  expect(screen.getByText('Assigned to Student Member')).toBeTruthy()
})

it('shows the class recipient on an individual course assignment in the priority matrix', () => {
  mock.tasks = [task('course-assignment', {
    section_id: 'section-1',
    created_by: 'instructor-1',
    assigned_to: null,
  })]
  mock.loading = false

  render(<MemoryRouter><PriorityMatrix /></MemoryRouter>)
  expect(screen.getByText('Assigned to class')).toBeTruthy()
})

it('shows only personal workload and context for an instructor', () => {
  mock.role = 'instructor'
  mock.tasks = [
    task('personal', { title: 'Private planning' }),
    task('assignment', { title: 'Course assignment', section_id: 'section-1' }),
    task('project', { title: 'Student project work', project_id: 'project-1', assigned_to: 'student-1' }),
  ]

  render(<MemoryRouter><PriorityMatrix /></MemoryRouter>)

  const options = screen.getAllByRole('option').map(option => option.textContent)
  expect(options).toEqual(['All Tasks', 'Personal Task'])
  expect(screen.getByText('Private planning')).toBeTruthy()
  expect(screen.queryByText('Course assignment')).toBeNull()
  expect(screen.queryByText('Student project work')).toBeNull()
})

it('shows every student context and routes each task to its owning workspace', () => {
  mock.role = 'student'
  mock.tasks = [
    task('personal', { title: 'Private planning' }),
    task('assignment', { title: 'Course assignment', section_id: 'section-1' }),
    task('project', { title: 'Project work', project_id: 'project-1', assigned_to: 'demo' }),
  ]

  render(<MemoryRouter><PriorityMatrix /></MemoryRouter>)

  expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual([
    'All Tasks', 'Personal Task', 'Course Assignment', 'Project Task',
  ])
  expect(screen.getByRole('link', { name: 'Open task: Private planning' }).getAttribute('href')).toBe('/tasks?task=personal')
  expect(screen.getByRole('link', { name: 'Open task: Course assignment' }).getAttribute('href')).toBe('/courses/section-1#assignment-assignment')
  expect(screen.getByRole('link', { name: 'Open task: Project work' }).getAttribute('href')).toBe('/projects/project-1?task=project')
})

it('puts Critical before High within the same quadrant and excludes graded assignments', () => {
  mock.tasks = [
    task('high', { title: 'High planning', priority: 'high' }),
    task('critical', { title: 'Critical planning', priority: 'critical' }),
    task('graded', { title: 'Graded assignment', section_id: 'section-1', effectiveStatus: 'completed', submissionStatus: 'graded' }),
  ]
  render(<MemoryRouter><PriorityMatrix /></MemoryRouter>)
  expect(screen.getAllByRole('link', { name: /^Open task:/ }).map(link => link.textContent)).toEqual([
    expect.stringContaining('Critical planning'), expect.stringContaining('High planning'),
  ])
  expect(screen.queryByText('Graded assignment')).toBeNull()
})
