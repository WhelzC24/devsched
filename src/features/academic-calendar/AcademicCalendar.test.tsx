// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { Task } from '../../hooks/useTasks'

const mock = vi.hoisted(() => ({
  tasks: [] as Task[], date: '', create: vi.fn(), update: vi.fn(), error: null as string | null, refresh: vi.fn(), isOnline: true,
  role: 'student' as 'student' | 'instructor' | 'admin',
  liveEvents: [] as Array<{ id: string; kind: 'event'; title: string; date: string; type: 'institutional' }>,
  dragEnd: undefined as undefined | ((event: { active: { id: string }; over: { id: string } | null }) => void | Promise<void>),
}))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: { id: 'student', role: mock.role } }) }))
vi.mock('../../hooks/useTasks', () => ({ default: () => ({ tasks: mock.tasks, createTask: mock.create, updateTask: mock.update, error: mock.error, refresh: mock.refresh }) }))
vi.mock('../../hooks/useOnlineStatus', () => ({ default: () => mock.isOnline }))
vi.mock('@dnd-kit/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@dnd-kit/core')>()
  return {
    ...actual,
    DndContext: ({ children, onDragEnd }: { children: ReactNode; onDragEnd?: unknown }) => {
      mock.dragEnd = onDragEnd as typeof mock.dragEnd
      return children
    },
  }
})
vi.mock('./useCalendarEvents', () => ({ useCalendarEvents: () => ({ liveEvents: mock.liveEvents, projectDues: [], refresh: vi.fn() }) }))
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
afterEach(() => {
  cleanup()
  mock.update.mockReset()
  mock.dragEnd = undefined
  mock.isOnline = true
  mock.role = 'student'
  mock.liveEvents = []
})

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

it('routes a personal task calendar reschedule through the shared task command', async () => {
  mock.date = '2026-10-01'
  mock.tasks = [newTask()]
  mock.update.mockResolvedValue({ ...newTask(), due_date: '2026-10-02' })
  render(<MemoryRouter><AcademicCalendar /></MemoryRouter>)

  await act(async () => {
    await mock.dragEnd?.({ active: { id: 'new' }, over: { id: '2026-10-02' } })
  })

  expect(mock.update).toHaveBeenCalledWith('new', { due_date: '2026-10-02' })
})

it('does not start an online-only calendar reschedule while offline', async () => {
  mock.date = '2026-10-01'
  mock.isOnline = false
  mock.tasks = [{ ...newTask(), section_id: 'course-section' }]
  render(<MemoryRouter><AcademicCalendar /></MemoryRouter>)

  await act(async () => {
    await mock.dragEnd?.({ active: { id: 'new' }, over: { id: '2026-10-02' } })
  })

  expect(mock.update).not.toHaveBeenCalled()
  expect(screen.getByTitle('Calendar QA - Requires an internet connection to reschedule')).toBeTruthy()
})

it('disables calendar event creation while offline before it can submit an online-only write', () => {
  mock.role = 'instructor'
  mock.isOnline = false
  render(<MemoryRouter><AcademicCalendar /></MemoryRouter>)

  const addClass = screen.getByRole('button', { name: 'Add Class' }) as HTMLButtonElement
  expect(addClass.disabled).toBe(true)
  expect(addClass.title).toBe('Requires an internet connection to create calendar events.')
})

it('disables calendar event deletion while offline before it can submit an online-only write', () => {
  mock.role = 'admin'
  mock.isOnline = false
  mock.liveEvents = [{
    id: 'campus-event', kind: 'event', title: 'Campus Event',
    date: new Date().toISOString().slice(0, 10), type: 'institutional',
  }]
  render(<MemoryRouter><AcademicCalendar showDelete /></MemoryRouter>)

  const deleteEvent = screen.getByRole('button', { name: 'Delete Campus Event' }) as HTMLButtonElement
  expect(deleteEvent.disabled).toBe(true)
  expect(deleteEvent.title).toBe('Requires an internet connection to delete calendar events.')
})

it('marks a locally queued calendar task as saved locally', () => {
  mock.date = '2026-10-01'
  mock.tasks = [{ ...newTask(), offlineMutationState: 'pending' }]
  render(<MemoryRouter><AcademicCalendar /></MemoryRouter>)

  expect(screen.getByLabelText('Saved locally; syncs when online.')).toBeTruthy()
})

  it('removes a calendar due-date override after its queued change is discarded', async () => {
  mock.date = '2026-10-01'
  mock.tasks = [newTask()]
  mock.update.mockResolvedValue({ ...newTask(), due_date: '2026-10-02' })
  render(<MemoryRouter><AcademicCalendar /></MemoryRouter>)

  await act(async () => {
    await mock.dragEnd?.({ active: { id: 'new' }, over: { id: '2026-10-02' } })
  })
  expect(screen.getByTitle('Calendar QA').closest('.calendar-day-cell')?.textContent).toContain('2Calendar QA')

  act(() => window.dispatchEvent(new Event('devsched-offline-sync-discarded')))

  await waitFor(() => {
    expect(screen.getByTitle('Calendar QA').closest('.calendar-day-cell')?.textContent).toContain('1Calendar QA')
    })
  })

  it('removes a calendar due-date override after refreshing a rejected queued change', async () => {
    mock.date = '2026-10-01'
    mock.tasks = [newTask()]
    mock.update.mockResolvedValue({ ...newTask(), due_date: '2026-10-02' })
    render(<MemoryRouter><AcademicCalendar /></MemoryRouter>)

    await act(async () => {
      await mock.dragEnd?.({ active: { id: 'new' }, over: { id: '2026-10-02' } })
    })
    expect(screen.getByTitle('Calendar QA').closest('.calendar-day-cell')?.textContent).toContain('2Calendar QA')

    act(() => window.dispatchEvent(new Event('devsched-offline-sync-updated')))

    await waitFor(() => {
      expect(screen.getByTitle('Calendar QA').closest('.calendar-day-cell')?.textContent).toContain('1Calendar QA')
    })
  })
