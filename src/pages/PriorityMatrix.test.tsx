// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { AcademicWorkCard } from '../features/workload/academicWorkTypes'
import type { Task } from '../hooks/useTasks'

const mock = vi.hoisted(() => ({ role: 'student', tasks: [] as Task[], cards: [] as AcademicWorkCard[], loading: false }))
vi.mock('../hooks/useAuth', () => ({ default: () => ({ user: { id: 'demo', role: mock.role } }) }))
vi.mock('../hooks/useTasks', () => ({ default: () => ({ tasks: mock.tasks, loading: mock.loading, error: null, refresh: vi.fn() }) }))
vi.mock('../features/workload/useAcademicWork', () => ({ useAcademicWork: () => ({
  cards: mock.cards, courses: [{ id: 'section-1', name: 'Biology' }], loading: false, error: null, available: true, cached: false, offline: false, retry: vi.fn(), now: new Date('2026-11-02T08:00:00Z'),
}) }))
import PriorityMatrix from './PriorityMatrix'
import Tasks from './Tasks'

const scroll = vi.fn()
HTMLElement.prototype.scrollIntoView = scroll
HTMLDialogElement.prototype.showModal = function () { this.open = true }
HTMLDialogElement.prototype.close = function () { this.open = false }
afterEach(() => {
  cleanup()
  scroll.mockClear()
  mock.role = 'student'
  mock.tasks = []
  mock.cards = []
  mock.loading = false
})

function task(id: string, overrides: Partial<Task> = {}): Task {
  return { id, title: 'Same task title', status: 'todo', priority: 'high', created_by: 'demo', assigned_to: null, section_id: null, project_id: null, course: null, due_date: null, description: null, created_at: '', updated_at: '', ...overrides }
}

function show(href: string) {
  return render(<MemoryRouter initialEntries={[href]}><Routes>
    <Route path="/priority-matrix" element={<PriorityMatrix />} />
    <Route path="/tasks" element={<Tasks />} />
  </Routes></MemoryRouter>)
}

it.each([['student', 'Coursework'], ['instructor', 'Personal']])('opens the intended Priority scope from the old URL for %s', (role, scope) => {
  mock.role = role
  show('/priority-matrix')
  expect((screen.getByRole('radio', { name: scope }) as HTMLInputElement).checked).toBe(true)
  expect((screen.getByRole('radio', { name: 'Priority' }) as HTMLInputElement).checked).toBe(true)
})

it('shares academic search and course filters across Workflow and Priority', () => {
  mock.cards = [
    { key: 'assignment:exam', sourceId: 'exam', kind: 'assignment', courseId: 'section-1', courseName: 'Biology', title: 'Lab exam', priority: 'medium', dueAt: '2000-01-01', href: '/courses/section-1#assignment-exam', flags: ['overdue'], counts: null, role: 'student', state: 'todo' },
    { key: 'project:report', sourceId: 'report', kind: 'project', courseId: 'section-1', courseName: 'Biology', title: 'Lab report', priority: null, dueAt: null, href: '/projects/report?section=overview', flags: [], counts: null, role: 'student', state: 'submitted' },
    { key: 'assignment:other', sourceId: 'other', kind: 'assignment', courseId: 'section-2', courseName: 'Chemistry', title: 'Lab exam retake', priority: null, dueAt: null, href: '/courses/section-2#assignment-other', flags: [], counts: null, role: 'student', state: 'todo' },
  ]
  show('/tasks')
  expect((screen.getByRole('radio', { name: 'Workflow' }) as HTMLInputElement).checked).toBe(true)
  fireEvent.change(screen.getByLabelText('Search coursework'), { target: { value: 'exam' } })
  fireEvent.change(screen.getByLabelText('Filter by course'), { target: { value: 'section-1' } })
  fireEvent.click(screen.getByRole('radio', { name: 'Priority' }))

  const overdue = screen.getByRole('region', { name: 'Overdue, 1 item' })
  expect(within(overdue).getByRole('link').getAttribute('href')).toBe('/courses/section-1#assignment-exam')
  expect(screen.queryByRole('link', { name: /Lab report|Lab exam retake/ })).toBeNull()
  fireEvent.click(screen.getByRole('radio', { name: 'Workflow' }))
  expect(within(screen.getByRole('region', { name: 'To Do, 1 item' })).getByRole('link')).toBeTruthy()
  expect((screen.getByLabelText('Search coursework') as HTMLInputElement).value).toBe('exam')
  expect((screen.getByLabelText('Filter by course') as HTMLSelectElement).value).toBe('section-1')
})

it.each(['student', 'instructor'])('keeps personal Priority private and opens the chosen board card for %s', async role => {
  mock.role = role
  mock.tasks = [
    task('first'), task('second'),
    task('assignment', { title: 'Class assignment', section_id: 'section-1' }),
    task('project', { title: 'Project subtask', project_id: 'project-1', assigned_to: 'demo' }),
    task('other', { title: 'Another person’s task', created_by: 'other' }),
  ]
  show('/tasks?view=personal&mode=priority')
  expect(screen.queryByText('Class assignment')).toBeNull()
  expect(screen.queryByText('Project subtask')).toBeNull()
  expect(screen.queryByText('Another person’s task')).toBeNull()
  const links = screen.getAllByRole('link', { name: 'Open task: Same task title' })
  expect(links[1].getAttribute('href')).toBe('/tasks?task=second')
  fireEvent.click(links[1])
  await waitFor(() => expect(document.activeElement?.id).toBe('task-second'))
  expect(scroll).toHaveBeenCalledOnce()
  expect(document.getElementById('task-second')?.className).toContain('task-linked')
})

it('shares the personal search and counts only open matches in Priority', () => {
  mock.tasks = [
    task('first', { title: 'Plan lecture' }),
    task('complete', { title: 'Plan vacation', status: 'completed' }),
    task('second', { title: 'Travel' }),
  ]
  show('/tasks?view=personal')
  fireEvent.change(screen.getByLabelText('Search tasks'), { target: { value: 'Plan' } })
  fireEvent.click(screen.getByRole('radio', { name: 'Priority' }))
  expect(screen.getAllByRole('link', { name: /^Open task:/ }).map(link => link.getAttribute('aria-label'))).toEqual(['Open task: Plan lecture'])
  expect(screen.getByText('Visible tasks').nextElementSibling?.textContent).toBe('1')
})

it('waits for tasks to load before focusing a direct link', async () => {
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

it('preserves administrator access and sorts Critical before High in the legacy matrix', () => {
  mock.role = 'admin'
  mock.tasks = [
    task('high', { title: 'High planning', priority: 'high' }),
    task('critical', { title: 'Critical planning', priority: 'critical' }),
    task('assignment', { title: 'Class assignment', section_id: 'section-1' }),
  ]
  show('/priority-matrix')
  expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual(['All Tasks', 'Personal Task'])
  expect(screen.getAllByRole('link', { name: /^Open task:/ }).map(link => link.getAttribute('aria-label'))).toEqual([
    'Open task: Critical planning', 'Open task: High planning',
  ])
})
