// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import type { Task } from '../../hooks/useTasks'

const mock = vi.hoisted(() => ({ tasks: [] as Task[], date: '', create: vi.fn(), error: null as string | null, refresh: vi.fn() }))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: { id: 'student', role: 'student' } }) }))
vi.mock('../../hooks/useTasks', () => ({ default: () => ({ tasks: mock.tasks, createTask: mock.create, error: mock.error, refresh: mock.refresh }) }))
vi.mock('./useCalendarEvents', () => ({ useCalendarEvents: () => ({ liveEvents: [], projectDues: [], refresh: vi.fn() }) }))
vi.mock('../../lib/supabase', () => ({ supabase: {
  from: () => ({
    insert: (row: { due_date: string }) => {
      mock.date = row.due_date
      return { select: () => ({ single: async () => ({ data: newTask(), error: null }) }) }
    },
  }),
} }))
import AcademicCalendar from './AcademicCalendar'

function newTask(): Task { return { id: 'new', title: 'Calendar QA', status: 'todo', priority: 'medium', created_by: 'student', assigned_to: null, section_id: null, project_id: null, course: null, due_date: mock.date, description: null, created_at: '', updated_at: '' } }
HTMLDialogElement.prototype.showModal = function () { this.open = true }
HTMLDialogElement.prototype.close = function () { this.open = false }
afterEach(cleanup)

it('shows unavailable task data and allows retrying instead of silently showing an empty calendar', () => {
  mock.error = 'Submission lookup failed'
  render(<MemoryRouter><AcademicCalendar /></MemoryRouter>)
  expect(screen.getByRole('alert').textContent).toContain(mock.error)
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
  expect(mock.refresh).toHaveBeenCalledOnce()
  mock.error = null
})

it('counts a quick-created task once after the shared task list refreshes', async () => {
  mock.tasks = []
  mock.create.mockImplementation(async (_title: string, options: { dueDate: string }) => { mock.date = options.dueDate; mock.tasks = [newTask()]; return newTask() })
  const { rerender } = render(<MemoryRouter><AcademicCalendar /></MemoryRouter>)
  fireEvent.click(screen.getAllByRole('button', { name: /Add personal task on/ })[0])
  fireEvent.change(screen.getByPlaceholderText('e.g. Review Chapter 4'), { target: { value: 'Calendar QA' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add Task' }))
  await waitFor(() => expect(document.querySelector('dialog[open]')).toBe(null))
  mock.tasks = [newTask()]
  rerender(<MemoryRouter><AcademicCalendar /></MemoryRouter>)
  const label = screen.getByText('Tasks This Month')
  expect(label.parentElement?.textContent).toBe('1Tasks This Month')
})
