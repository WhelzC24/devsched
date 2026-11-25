// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { format } from 'date-fns'

const data = vi.hoisted(() => ({ role: 'instructor', queried: [] as string[], failTable: null as string | null }))
function thisWeekMonday() {
  const date = new Date()
  date.setDate(date.getDate() + (date.getDay() === 0 ? -6 : 1 - date.getDay()))
  return format(date, 'yyyy-MM-dd')
}
vi.mock('../../lib/supabase', () => ({ supabase: {
  from: (table: string) => {
    data.queried.push(table)
    const rows = table === 'course_calendar_events'
      ? [{ id: 'class-1', title: 'Section class', event_date: thisWeekMonday(),
        start_time: '08:00:00', end_time: '09:00:00', location: 'Lab 2',
        course_sections: { code: 'PM101', name: 'Project Management', section: 'A' } }]
      : table === 'institutional_events'
        ? [{ id: 'legacy-1', title: 'Legacy class', event_date: thisWeekMonday(),
          event_type: 'class', start_time: '10:00:00', end_time: '11:00:00', location: 'Campus', description: 'Campus event' }]
        : []
    const query = {
      select: () => query, gte: () => query, lte: () => query, eq: () => query,
      order: () => query, limit: () => query,
      then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
        Promise.resolve({ data: table === data.failTable ? null : rows, error: table === data.failTable ? { message: 'Network unavailable' } : null }).then(resolve, reject),
    }
    return query
  },
} }))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: { role: data.role } }) }))
vi.mock('../../features/academic-calendar/AcademicCalendar', () => ({ default: () => <h2>Calendar grid</h2> }))
import AcademicCalendarPage from '../AcademicCalendarPage'
import ScheduleTab from './ScheduleTab'

afterEach(() => { cleanup(); data.role = 'instructor'; data.queried = []; data.failTable = null })

it('shows section classes alongside legacy campus classes in the weekly schedule', async () => {
  render(<MemoryRouter><ScheduleTab /></MemoryRouter>)
  await waitFor(() => expect(screen.getAllByText('Section class').length).toBeGreaterThan(0))
  expect(screen.getAllByText('Legacy class').length).toBeGreaterThan(0)
  expect(screen.getAllByText('PM101 - Project Management (A)').length).toBeGreaterThan(0)
  expect(screen.getAllByText('Section class')[0].compareDocumentPosition(screen.getAllByText('Legacy class')[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(data.queried).toContain('course_calendar_events')
})

it('keeps legacy classes and deadlines visible when section classes fail to load', async () => {
  data.failTable = 'course_calendar_events'
  render(<MemoryRouter><ScheduleTab /></MemoryRouter>)
  await waitFor(() => expect(screen.getAllByText('Legacy class').length).toBeGreaterThan(0))
  expect(screen.getByRole('alert').textContent).toContain('Course classes')
  expect(screen.queryByText('No classes scheduled this week')).toBeNull()
  expect(screen.getAllByText('Legacy class').length).toBeGreaterThan(0)
  data.failTable = null
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
  await waitFor(() => expect(screen.getAllByText('Section class').length).toBeGreaterThan(0))
  expect(screen.queryByRole('alert')).toBeNull()
})

it('keeps previously loaded section classes visible when a retry fails', async () => {
  render(<MemoryRouter><ScheduleTab /></MemoryRouter>)
  await waitFor(() => expect(screen.getAllByText('Section class').length).toBeGreaterThan(0))
  data.failTable = 'course_calendar_events'
  fireEvent.click(screen.getByRole('button', { name: 'This Week' }))
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Course classes'))
  expect(screen.getAllByText('Section class').length).toBeGreaterThan(0)
  expect(screen.getAllByText('Legacy class').length).toBeGreaterThan(0)
})

it('opens the weekly schedule within Calendar and returns to the calendar grid', async () => {
  render(<MemoryRouter initialEntries={['/calendar?view=week']}><AcademicCalendarPage /></MemoryRouter>)
  expect(screen.getByRole('heading', { name: 'Calendar grid' })).toBeTruthy()
  fireEvent.click(screen.getByRole('radio', { name: 'Course Schedule' }))
  expect(await screen.findByText('Section class')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Add Schedule' }))
  expect(screen.getByRole('heading', { name: 'Calendar grid' })).toBeTruthy()
})

it('preserves administrator access through a direct schedule link', async () => {
  data.role = 'admin'
  render(<MemoryRouter initialEntries={['/calendar?tab=schedule']}><AcademicCalendarPage /></MemoryRouter>)
  expect(await screen.findByText('Section class')).toBeTruthy()
})
