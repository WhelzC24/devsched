// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { Task } from '../../hooks/useTasks'
import type { CalendarEvent } from './calendarEventModel'

const mock = vi.hoisted(() => ({
  tasks: [] as Task[], date: '', create: vi.fn(), update: vi.fn(), error: null as string | null, refresh: vi.fn(), isOnline: true,
  role: 'student' as 'student' | 'instructor' | 'admin',
  sections: [] as Array<{ id: string; name: string; code: string; section: string }>,
  sectionLoadError: false, sectionRequests: 0,
  insertedEvent: null as null | { table: string; row: Record<string, unknown> },
  deletedEvent: null as null | { table: string; id: string },
  deleteReturnsRow: true,
  calendarError: null as string | null, calendarLoading: false, refreshCalendar: vi.fn(),
  liveEvents: [] as CalendarEvent[],
  projectDues: [] as Array<{ id: string; kind: 'project'; title: string; date: string; type: 'thesis'; link: string }>,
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
vi.mock('./useCalendarEvents', () => ({ useCalendarEvents: () => ({ liveEvents: mock.liveEvents, projectDues: mock.projectDues, error: mock.calendarError, loading: mock.calendarLoading, refresh: mock.refreshCalendar }) }))
vi.mock('../../lib/supabase', () => ({ supabase: {
  from: (table: string) => ({
    select: () => ({ eq: async () => { mock.sectionRequests += 1; return { data: mock.sections, error: mock.sectionLoadError ? { message: 'Network unavailable' } : null } } }),
    delete: () => ({ eq: (_column: string, id: string) => ({ select: async () => { mock.deletedEvent = { table, id }; return { data: mock.deleteReturnsRow ? [{ id }] : [], error: null } } }) }),
    insert: (row: { due_date: string }) => {
      if (table === 'course_calendar_events' || table === 'institutional_events') {
        mock.insertedEvent = { table, row: (row as unknown as Record<string, unknown>[])[0] }
        return Promise.resolve({ error: null })
      }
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
  mock.sections = []
  mock.sectionLoadError = false
  mock.sectionRequests = 0
  mock.insertedEvent = null
  mock.deletedEvent = null
  mock.deleteReturnsRow = true
  mock.calendarError = null
  mock.calendarLoading = false
  mock.refreshCalendar.mockReset()
  mock.liveEvents = []
  mock.projectDues = []
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function HistoryProbe() {
  const location = useLocation()
  const navigate = useNavigate()
  return <><output data-testid="calendar-location">{location.search}</output><button onClick={() => navigate(-1)}>History back</button></>
}

it.each(['month', 'week'])('exposes one selected date in %s and keeps it through a failed resource retry', async viewName => {
  mock.tasks = []
  mock.calendarError = 'Service unavailable'
  const path = `/calendar?tab=calendar&date=2026-10-16&view=${viewName}`
  const tree = <MemoryRouter initialEntries={[path]}><AcademicCalendar /><HistoryProbe /></MemoryRouter>
  const view = render(tree)
  const selected = document.querySelector<HTMLButtonElement>('[data-calendar-date="2026-10-16"]')!
  expect(selected.getAttribute('aria-pressed')).toBe('true')
  expect(document.querySelectorAll('[data-calendar-date][aria-pressed="true"]')).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: 'Retry calendar events' }))
  await waitFor(() => expect(mock.refreshCalendar).toHaveBeenCalledOnce())
  view.rerender(<MemoryRouter initialEntries={[path]}><AcademicCalendar /><HistoryProbe /></MemoryRouter>)
  expect(screen.getByTestId('calendar-location').textContent).toBe(`?tab=calendar&date=2026-10-16&view=${viewName}`)
  expect(document.querySelector('[data-calendar-date="2026-10-16"]')?.getAttribute('aria-pressed')).toBe('true')
})

it('changes the calendar view while preserving the selected date, route query and browser history', () => {
  render(<MemoryRouter initialEntries={['/calendar?tab=calendar&date=2026-10-16&view=month']}><AcademicCalendar /><HistoryProbe /></MemoryRouter>)
  const selector = within(screen.getByRole('radiogroup', { name: 'Calendar view' }))
  fireEvent.click(selector.getByRole('radio', { name: 'Week' }))
  expect(screen.getByTestId('calendar-location').textContent).toContain('view=week')
  expect(screen.getByTestId('calendar-location').textContent).toContain('date=2026-10-16')
  expect(screen.getByTestId('calendar-location').textContent).toContain('tab=calendar')
  fireEvent.click(screen.getByRole('button', { name: 'History back' }))
  expect((selector.getByRole('radio', { name: 'Month' }) as HTMLInputElement).checked).toBe(true)
})

it('restores a linked day, preserves the tab query, and follows browser history', () => {
  render(<MemoryRouter initialEntries={['/calendar?tab=schedule&date=2026-12-31&view=day']}><AcademicCalendar /><HistoryProbe /></MemoryRouter>)
  expect(screen.getByRole('heading', { name: 'Thursday, December 31, 2026' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Next day' }))
  expect(screen.getByTestId('calendar-location').textContent).toContain('tab=schedule')
  expect(screen.getByTestId('calendar-location').textContent).toContain('date=2027-01-01')
  fireEvent.click(screen.getByRole('button', { name: 'History back' }))
  expect(screen.getByRole('heading', { name: 'Thursday, December 31, 2026' })).toBeTruthy()
})

it('prefills a new class from the selected calendar date', async () => {
  mock.role = 'instructor'
  render(<MemoryRouter initialEntries={['/calendar?date=2027-01-02&view=day']}><AcademicCalendar /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: 'Add Class' }))
  await waitFor(() => expect(screen.getByText(/No assigned course sections/)).toBeTruthy())
  expect((document.getElementById('academic-calendar-event-date') as HTMLInputElement).value).toBe('2027-01-02')
})

it('uses one day-selection tab stop and moves the date with arrow keys', () => {
  render(<MemoryRouter initialEntries={['/calendar?date=2026-10-16&view=month']}><AcademicCalendar /><HistoryProbe /></MemoryRouter>)
  const dayButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-calendar-date]')]
  expect(dayButtons).toHaveLength(42)
  expect(dayButtons.filter(button => button.tabIndex === 0)).toHaveLength(1)
  const selected = dayButtons.find(button => button.dataset.calendarDate === '2026-10-16')!
  fireEvent.keyDown(selected, { key: 'ArrowRight' })
  expect(screen.getByTestId('calendar-location').textContent).toContain('date=2026-10-17')
  expect((document.activeElement as HTMLElement).dataset.calendarDate).toBe('2026-10-17')
})

it('takes a mobile month tap to the day agenda and focuses its heading', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const scroll = vi.fn()
  HTMLElement.prototype.scrollIntoView = scroll
  render(<MemoryRouter initialEntries={['/calendar?date=2026-10-16&view=month']}><AcademicCalendar /><HistoryProbe /></MemoryRouter>)
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-calendar-date="2026-10-17"]')!)
  expect(screen.getByRole('heading', { name: 'Saturday, October 17, 2026' })).toBe(document.activeElement)
  expect(scroll).toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'History back' }))
  expect(screen.getByTestId('calendar-location').textContent).toContain('date=2026-10-16&view=month')
})

it('exposes all entries on a dense week day through its overflow action', () => {
  mock.liveEvents = Array.from({ length: 7 }, (_, index) => ({ id: `event-${index}`, kind: 'event' as const, title: `Event ${index}`, date: '2026-10-16', type: 'institutional' }))
  render(<MemoryRouter initialEntries={['/calendar?date=2026-10-16&view=week']}><AcademicCalendar /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: '+1 more' }))
  expect(screen.getByRole('heading', { name: 'Friday, October 16, 2026' })).toBeTruthy()
  expect(screen.getByText('Event 6')).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Friday, October 16, 2026' })).toBe(document.activeElement)
})

it('keeps keyboard focus on the opened day after month overflow', () => {
  mock.liveEvents = Array.from({ length: 4 }, (_, index) => ({ id: `event-${index}`, kind: 'event' as const, title: `Event ${index}`, date: '2026-10-16', type: 'institutional' }))
  render(<MemoryRouter initialEntries={['/calendar?date=2026-10-16&view=month']}><AcademicCalendar /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: '+1 more' }))
  expect(screen.getByRole('heading', { name: 'Friday, October 16, 2026' })).toBe(document.activeElement)
})

it('marks an empty selected day as loading while calendar events are still being fetched', () => {
  mock.calendarLoading = true
  mock.liveEvents = [{ id: 'old', kind: 'event', title: 'Previous event', date: '2026-09-01', type: 'institutional' }]
  const month = render(<MemoryRouter initialEntries={['/calendar?date=2026-10-16&view=month']}><AcademicCalendar /></MemoryRouter>)
  expect(screen.getByText('Loading events for this day...')).toBeTruthy()
  expect(screen.queryByText('Nothing scheduled for this day.')).toBeNull()
  month.unmount()
  render(<MemoryRouter initialEntries={['/calendar?date=2026-10-16&view=day']}><AcademicCalendar /></MemoryRouter>)
  expect(screen.getByText('Loading events for this day...')).toBeTruthy()
  expect(screen.queryByText('No events scheduled for this day.')).toBeNull()
})

it('lets a keyboard user reschedule their own task from the day agenda', async () => {
  mock.date = '2026-10-16'
  mock.tasks = [newTask()]
  mock.update.mockResolvedValue({ ...newTask(), due_date: '2026-10-17' })
  render(<MemoryRouter initialEntries={['/calendar?date=2026-10-16&view=day']}><AcademicCalendar /></MemoryRouter>)
  const moveButton = screen.getByRole('button', { name: 'Move Calendar QA to another date' })
  moveButton.focus()
  fireEvent.click(moveButton)
  fireEvent.change(screen.getByLabelText('New due date'), { target: { value: '2026-10-17' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save date' }))
  await waitFor(() => expect(mock.update).toHaveBeenCalledWith('new', { due_date: '2026-10-17' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(moveButton.isConnected).toBe(false)
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Friday, October 16, 2026' }))
})

it('retries a failed instructor section load without leaving the calendar', async () => {
  mock.role = 'instructor'
  mock.sectionLoadError = true
  render(<MemoryRouter><AcademicCalendar /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: 'Add Class' }))
  await waitFor(() => expect(screen.getByText(/Could not load your course sections/)).toBeTruthy())
  mock.sectionLoadError = false
  mock.sections = [{ id: 'section-owned', name: 'Thesis', code: 'CS101', section: 'A' }]
  fireEvent.click(screen.getByRole('button', { name: 'Retry course sections' }))
  await waitFor(() => expect(screen.getByRole('option', { name: 'CS101 - Thesis (A)' })).toBeTruthy())
  expect(mock.sectionRequests).toBe(2)
})

it('includes an actionable project due date in Upcoming and labels the monthly exam count honestly', () => {
  const due = new Date()
  due.setDate(due.getDate() + 2)
  mock.projectDues = [{ id: 'project-1', kind: 'project', title: 'Capstone due', date: due.toISOString().slice(0, 10), type: 'thesis', link: '/projects/project-1' }]
  render(<MemoryRouter><AcademicCalendar /></MemoryRouter>)
  expect(screen.getByRole('link', { name: /Capstone due/ }).getAttribute('href')).toBe('/projects/project-1')
  expect(screen.getByText('Exams This Month')).toBeTruthy()
})

it('shows the selected day agenda and opens full details for a course class', () => {
  const date = new Date()
  const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  mock.liveEvents = [{ id: 'class-1', kind: 'course-class', title: 'Studio session', date: dateKey, type: 'class', time: '8:00 AM–9:00 AM', sectionLabel: 'CS101 - Thesis (A)', description: 'Bring draft', location: 'Lab 2' }]
  render(<MemoryRouter><AcademicCalendar /></MemoryRouter>)
  const agenda = screen.getByRole('heading', { name: /Selected day/i }).closest('section')!
  expect(within(agenda).getByText(/Class Schedule.*8:00 AM/)).toBeTruthy()
  fireEvent.click(within(agenda).getByRole('button', { name: /Studio session/i }))
  expect(screen.getByRole('dialog').textContent).toContain('Bring draft')
  expect(screen.getByRole('dialog').textContent).toContain('Lab 2')
  expect(screen.getByRole('dialog').textContent).toContain('CS101 - Thesis (A)')
})

it('shows class management only for the instructor currently assigned to its section', async () => {
  mock.role = 'instructor'
  mock.sections = [{ id: 'section-owned', name: 'Thesis', code: 'CS101', section: 'A' }]
  const date = new Date()
  const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  mock.liveEvents = [
    { id: 'class-owned', kind: 'course-class', title: 'Transferred class', date: dateKey, type: 'class', sectionId: 'section-owned', createdBy: 'former-instructor' },
    { id: 'class-other', kind: 'course-class', title: 'Former class', date: dateKey, type: 'class', sectionId: 'section-other', createdBy: 'student' },
  ]
  render(<MemoryRouter><AcademicCalendar /></MemoryRouter>)
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Delete Transferred class' }).length).toBeGreaterThan(0))
  expect(screen.queryByRole('button', { name: 'Delete Former class' })).toBeNull()
})

it('confirms deletion inside one details dialog and restores focus to the calendar', async () => {
  mock.role = 'admin'
  const date = new Date()
  const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  mock.liveEvents = [{ id: 'campus-1', kind: 'event', title: 'Campus lecture', date: dateKey, type: 'class' }]
  render(<MemoryRouter><AcademicCalendar showDelete /></MemoryRouter>)
  const agenda = screen.getByRole('heading', { name: /Selected day/i }).closest('section')!
  fireEvent.click(within(agenda).getByRole('button', { name: 'Campus lecture' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete Event' }))
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm Delete' }))
  await waitFor(() => expect(mock.deletedEvent).toEqual({ table: 'institutional_events', id: 'campus-1' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() => expect(document.activeElement).not.toBe(document.body))
  expect(document.activeElement?.closest('[role="dialog"]')).toBeNull()
})

it('keeps a class deletion unconfirmed when access changes and no row is deleted', async () => {
  mock.role = 'instructor'
  mock.sections = [{ id: 'section-owned', name: 'Thesis', code: 'CS101', section: 'A' }]
  mock.deleteReturnsRow = false
  const date = new Date()
  const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  mock.liveEvents = [{ id: 'class-1', kind: 'course-class', title: 'Studio session', date: dateKey, type: 'class', sectionId: 'section-owned' }]
  render(<MemoryRouter><AcademicCalendar /></MemoryRouter>)
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Delete Studio session' }).length).toBeGreaterThan(0))
  const agenda = screen.getByRole('heading', { name: /Selected day/i }).closest('section')!
  fireEvent.click(within(agenda).getByRole('button', { name: 'Studio session' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete Event' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm Delete' }))
  await waitFor(() => expect(mock.deletedEvent).toEqual({ table: 'course_calendar_events', id: 'class-1' }))
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm Delete' })).toBeTruthy()
})

it('clears delete confirmation when closing details before opening another event', () => {
  mock.role = 'admin'
  const date = new Date()
  const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  mock.liveEvents = [
    { id: 'campus-1', kind: 'event', title: 'First lecture', date: dateKey, type: 'class' },
    { id: 'campus-2', kind: 'event', title: 'Second lecture', date: dateKey, type: 'class' },
  ]
  render(<MemoryRouter><AcademicCalendar showDelete /></MemoryRouter>)
  const agenda = screen.getByRole('heading', { name: /Selected day/i }).closest('section')!
  fireEvent.click(within(agenda).getByRole('button', { name: 'First lecture' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete Event' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close event details' }))
  fireEvent.click(within(agenda).getByRole('button', { name: 'Second lecture' }))
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete Event' })).toBeTruthy()
  expect(within(screen.getByRole('dialog')).queryByRole('button', { name: 'Confirm Delete' })).toBeNull()
})

it('lets a nested delete button receive keyboard activation without opening event details', () => {
  mock.role = 'admin'
  const date = new Date()
  const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  mock.liveEvents = [{ id: 'campus-1', kind: 'event', title: 'Campus lecture', date: dateKey, type: 'class' }]
  render(<MemoryRouter><AcademicCalendar showDelete /></MemoryRouter>)
  const deleteButton = screen.getByRole('button', { name: 'Delete Campus lecture' })
  deleteButton.focus()
  expect(fireEvent.keyDown(deleteButton, { key: 'Enter' })).toBe(true)
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(deleteButton)
  expect(screen.getByRole('dialog').textContent).toContain('Campus lecture')
})

it('shows unavailable calendar events with a retry instead of presenting an empty date as fact', () => {
  mock.calendarError = 'Network unavailable'
  render(<MemoryRouter><AcademicCalendar /></MemoryRouter>)
  expect(screen.getByRole('alert').textContent).toContain('Network unavailable')
  fireEvent.click(screen.getByRole('button', { name: 'Retry calendar events' }))
  expect(mock.refreshCalendar).toHaveBeenCalledOnce()
})

it('requires an instructor section and creates a class only for that section', async () => {
  mock.role = 'instructor'
  mock.sections = [{ id: 'section-a', name: 'Project Management', code: 'PM101', section: 'A' }]
  render(<MemoryRouter><AcademicCalendar /></MemoryRouter>)

  fireEvent.click(screen.getByRole('button', { name: 'Add Class' }))
  expect(screen.getByRole('dialog').textContent).toContain('Course section')
  const section = await screen.findByRole('combobox', { name: /Course section/ })
  fireEvent.change(section, { target: { value: 'section-a' } })
  fireEvent.change(screen.getByRole('textbox', { name: /Title/ }), { target: { value: 'Studio session' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create Class' }))

  await waitFor(() => expect(mock.insertedEvent).toMatchObject({
    table: 'course_calendar_events',
    row: { section_id: 'section-a', title: 'Studio session' },
  }))
})

it('reveals a newly created off-month class on its own day without losing the parent tab', async () => {
  mock.role = 'instructor'
  mock.tasks = []
  mock.sections = [{ id: 'section-a', name: 'Project Management', code: 'PM101', section: 'A' }]
  render(<MemoryRouter initialEntries={['/instructor-dashboard?tab=calendar&date=2026-10-16&view=month']}><AcademicCalendar /><HistoryProbe /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: 'Add Class' }))
  fireEvent.change(await screen.findByRole('combobox', { name: /Course section/ }), { target: { value: 'section-a' } })
  fireEvent.change(screen.getByRole('textbox', { name: /Title/ }), { target: { value: 'Future studio session' } })
  fireEvent.change(within(screen.getByRole('dialog')).getByLabelText('Date'), { target: { value: '2027-01-15' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create Class' }))
  await waitFor(() => expect(screen.getByTestId('calendar-location').textContent).toContain('date=2027-01-15'))
  expect(screen.getByTestId('calendar-location').textContent).toContain('view=day')
  expect(screen.getByTestId('calendar-location').textContent).toContain('tab=calendar')
  expect(mock.insertedEvent?.row.event_date).toBe('2027-01-15')
})

it('rejects an event whose end time is before its start time', () => {
  mock.role = 'admin'
  render(<MemoryRouter><AcademicCalendar /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: 'Add Event' }))
  fireEvent.change(screen.getByRole('textbox', { name: /Title/ }), { target: { value: 'Exam' } })
  fireEvent.change(screen.getByLabelText('Start Time'), { target: { value: '10:00' } })
  fireEvent.change(screen.getByLabelText('End Time'), { target: { value: '09:00' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create Event' }))
  expect(screen.getByText('End time must be after start time.')).toBeTruthy()
  expect(mock.insertedEvent).toBeNull()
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
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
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
  render(<MemoryRouter initialEntries={['/calendar?date=2026-10-01&view=month']}><AcademicCalendar /></MemoryRouter>)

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
  render(<MemoryRouter initialEntries={['/calendar?date=2026-10-01&view=month']}><AcademicCalendar /></MemoryRouter>)

  expect(screen.getByLabelText('Saved locally; syncs when online.')).toBeTruthy()
})

  it('removes a calendar due-date override after its queued change is discarded', async () => {
  mock.date = '2026-10-01'
  mock.tasks = [newTask()]
  mock.update.mockResolvedValue({ ...newTask(), due_date: '2026-10-02' })
  render(<MemoryRouter initialEntries={['/calendar?date=2026-10-01&view=month']}><AcademicCalendar /></MemoryRouter>)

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
    render(<MemoryRouter initialEntries={['/calendar?date=2026-10-01&view=month']}><AcademicCalendar /></MemoryRouter>)

    await act(async () => {
      await mock.dragEnd?.({ active: { id: 'new' }, over: { id: '2026-10-02' } })
    })
    expect(screen.getByTitle('Calendar QA').closest('.calendar-day-cell')?.textContent).toContain('2Calendar QA')

    act(() => window.dispatchEvent(new Event('devsched-offline-sync-updated')))

    await waitFor(() => {
      expect(screen.getByTitle('Calendar QA').closest('.calendar-day-cell')?.textContent).toContain('1Calendar QA')
    })
  })
