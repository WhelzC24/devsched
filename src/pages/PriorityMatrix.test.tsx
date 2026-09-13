// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { Task } from '../hooks/useTasks'

const mock = vi.hoisted(() => ({ role: 'student', tasks: [] as Task[], loading: false }))
vi.mock('../hooks/useAuth', () => ({ default: () => ({ user: { id: 'demo', role: mock.role } }) }))
vi.mock('../hooks/useTasks', () => ({ default: () => ({ tasks: mock.tasks, loading: mock.loading, error: null, refresh: vi.fn() }) }))
import PriorityMatrix from './PriorityMatrix'
import Tasks from './Tasks'

const scroll = vi.fn()
HTMLElement.prototype.scrollIntoView = scroll
HTMLDialogElement.prototype.showModal = function () { this.open = true }
HTMLDialogElement.prototype.close = function () { this.open = false }
afterEach(() => { cleanup(); scroll.mockClear() })

function task(id: string): Task {
  return { id, title: 'Same task title', status: 'todo', priority: 'high', created_by: 'demo', assigned_to: null, section_id: null, project_id: null, course: null, due_date: null, description: null, created_at: '', updated_at: '' }
}

it.each(['student', 'instructor'])('links the exact task and focuses its board card for %s', async role => {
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
