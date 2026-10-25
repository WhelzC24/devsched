// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  user: { id: 'teacher', role: 'instructor' },
  rows: {} as Record<string, Array<Record<string, unknown>>>,
  failure: '',
  refresh: undefined as undefined | (() => void | Promise<void>),
}))
vi.mock('../hooks/useAuth', () => ({ default: () => ({ user: mock.user }) }))
vi.mock('../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: ({ onRefresh }: { onRefresh: () => void }) => { mock.refresh = onRefresh } }))
vi.mock('../hooks/useTasks', () => ({ default: () => ({
  tasks: [{ effectiveStatus: 'completed', status: 'completed', project_id: 'project', title: 'Done' }],
  loading: false, error: null, refresh: vi.fn(),
}) }))
vi.mock('./instructor/DashboardTab', () => ({ default: ({ stats }: { stats: Array<{ label: string; value: string }> }) => <>{stats.map(s => <output key={s.label} aria-label={s.label}>{s.value}</output>)}</> }))
vi.mock('./instructor/StudentsTab', () => ({ default: () => null }))
vi.mock('./instructor/CalendarTab', () => ({ default: () => null }))
vi.mock('./instructor/ScheduleTab', () => ({ default: () => null }))
vi.mock('../lib/profilePii', () => ({ getProfiles: async () => new Map() }))
vi.mock('../lib/supabase', () => ({ supabase: { from: (table: string) => {
  let rows = [...(mock.rows[table] ?? [])]
  let limit = Infinity
  let offset = 0
  const query = {
    select: () => query,
    eq: (key: string, value: unknown) => { rows = rows.filter(r => r[key] === value); return query },
    in: (key: string, values: unknown[]) => { rows = rows.filter(r => values.includes(r[key])); return query },
    is: (key: string, value: unknown) => { rows = rows.filter(r => (r[key] ?? null) === value); return query },
    not: (key: string, _operator: string, value: unknown) => { rows = rows.filter(r => r[key] !== value); return query },
    gte: (key: string, value: string) => { rows = rows.filter(r => String(r[key]) >= value); return query },
    lt: (key: string, value: string) => { rows = rows.filter(r => String(r[key]) < value); return query },
    order: () => query,
    limit: (value: number) => { limit = value; return query },
    range: (from: number, to: number) => { offset = from; limit = to - from + 1; return query },
    then: (resolve: (value: unknown) => unknown) => Promise.resolve({
      data: mock.failure === table ? null : rows.slice(offset, offset + limit),
      count: mock.failure === table ? null : rows.length,
      error: mock.failure === table ? { message: 'Service unavailable' } : null,
    }).then(resolve),
  }
  return query
} } }))

import InstructorDashboard from './InstructorDashboard'
import Progress from './Progress'
import OverviewTab from './admin/OverviewTab'
import ProjectsOversightTab from './admin/ProjectsOversightTab'

beforeEach(() => {
  mock.failure = ''
  mock.rows = {
    course_sections: [{ id: 'a', instructor_id: 'teacher' }, { id: 'b', instructor_id: 'teacher' }],
    enrollments: [
      { id: '1', student_id: 'one', section_id: 'a' }, { id: '2', student_id: 'two', section_id: 'a' },
      { id: '3', student_id: 'one', section_id: 'b' }, { id: '4', student_id: 'two', section_id: 'b' },
    ],
    projects: [{ id: 'project', section_id: 'b' }],
    tasks: [
      { id: 'assignment', section_id: 'a', project_id: null, status: 'todo', created_by: 'teacher' },
      { id: 'project-task', section_id: 'b', project_id: 'project', status: 'under_review', created_by: 'student' },
      { id: 'done', section_id: 'a', status: 'completed', created_by: 'teacher' },
      { id: 'cancelled', section_id: 'a', status: 'cancelled', created_by: 'teacher' },
      { id: 'private', section_id: null, project_id: null, status: 'todo', created_by: 'teacher' },
      { id: 'other-course', section_id: 'other', status: 'todo', created_by: 'other' },
    ],
    institutional_events: [
      { id: 'before', event_date: '2026-09-30' }, { id: 'first', event_date: '2026-10-01' },
      { id: 'last', event_date: '2026-10-31' }, { id: 'next', event_date: '2026-11-01' },
    ],
    notifications: [{ id: 'n1', read: false }, { id: 'n2', read: false }, { id: 'n3', read: true }],
  }
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 9, 20, 12))
})
afterEach(() => { cleanup(); vi.useRealTimers() })

it('counts unique students and only unfinished coursework without duplicating project tasks', async () => {
  render(<MemoryRouter><InstructorDashboard /></MemoryRouter>)
  await waitFor(() => expect(screen.getByLabelText('Total Students').textContent).toBe('2'))
  expect(screen.getByLabelText('Active Tasks').textContent).toBe('2')
  expect(screen.getByLabelText('Institutional Events').textContent).toBe('2')
})

it('counts date-only institutional events in the current month and refreshes on changes', async () => {
  render(<MemoryRouter><Progress /></MemoryRouter>)
  await waitFor(() => expect(screen.getByText('Events').previousElementSibling?.textContent).toBe('2'))
  mock.rows.institutional_events.push({ id: 'new', event_date: '2026-10-20' })
  await mock.refresh?.()
  await waitFor(() => expect(screen.getByText('Events').previousElementSibling?.textContent).toBe('3'))
})

it('handles December to January without counting events in the wrong month', async () => {
  vi.setSystemTime(new Date(2026, 11, 31, 12))
  mock.rows.institutional_events = [{ id: 'dec', event_date: '2026-12-01' }, { id: 'jan', event_date: '2027-01-01' }]
  render(<MemoryRouter><Progress /></MemoryRouter>)
  await waitFor(() => expect(screen.getByText('Events').previousElementSibling?.textContent).toBe('1'))
})

it('reports returned query errors and allows retry instead of reporting zero students', async () => {
  mock.failure = 'enrollments'
  render(<MemoryRouter><InstructorDashboard /></MemoryRouter>)
  const retry = await screen.findByRole('button', { name: /retry/i })
  expect(screen.getByRole('alert').textContent).toContain('unavailable')
  mock.failure = ''
  fireEvent.click(retry)
  await waitFor(() => expect(screen.getByLabelText('Total Students').textContent).toBe('2'))
})

it('describes unread notifications without claiming they await delivery', async () => {
  render(<MemoryRouter><OverviewTab switchTab={vi.fn()} /></MemoryRouter>)
  const label = await screen.findByText('Unread Notifications')
  await waitFor(() => expect(label.parentElement?.textContent).toContain('2 unread'))
  expect(screen.queryByText(/pending/)).toBeNull()
})

it('shows unavailable notification counts on returned database errors', async () => {
  mock.failure = 'notifications'
  render(<MemoryRouter><OverviewTab switchTab={vi.fn()} /></MemoryRouter>)
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('unavailable'))
  expect(screen.queryByText('0 unread')).toBeNull()
})

it('keeps cached admin counts offline without reporting live database health', async () => {
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
  try {
    const first = render(<MemoryRouter><OverviewTab switchTab={vi.fn()} /></MemoryRouter>)
    await screen.findByText('2 unread')
    first.unmount()
    online.mockReturnValue(false)
    render(<MemoryRouter><OverviewTab switchTab={vi.fn()} /></MemoryRouter>)
    await screen.findByText('2 unread (saved)')
    expect(screen.getByRole('status').textContent).toContain('Offline. Showing last saved dashboard values.')
    expect(screen.getByText('2 unread (saved)').style.color).not.toBe('var(--color-emerald)')
    online.mockReturnValue(true)
    act(() => window.dispatchEvent(new Event('online')))
    await screen.findByText('2 unread')
    expect(screen.queryByText(/Offline\. Showing/)).toBeNull()
  } finally {
    online.mockRestore()
  }
})

it('does not show completed or cancelled task deadlines as the next project action', async () => {
  mock.rows.projects = [{ id: 'project', name: 'Finished project', created_by: 'teacher', due_date: '2026-10-31', course_sections: null }]
  mock.rows.tasks = [{ id: 'closed', project_id: 'project', status: 'completed', due_date: '2026-10-01' }]
  render(<MemoryRouter><ProjectsOversightTab /></MemoryRouter>)
  expect(await screen.findByText('All tasks closed')).toBeTruthy()
  expect(screen.queryByText(/Next due:/)).toBeNull()
})

it('selects an open task deadline instead of an earlier completed task', async () => {
  mock.rows.projects = [{ id: 'project', name: 'Open project', created_by: 'teacher', due_date: '2026-10-31', course_sections: null }]
  mock.rows.tasks = [
    { project_id: 'project', status: 'completed', due_date: '2026-10-01' },
    { project_id: 'project', status: 'cancelled', due_date: '2026-10-02' },
    { project_id: 'project', status: 'todo', due_date: '2026-10-20' },
  ]
  render(<MemoryRouter><ProjectsOversightTab /></MemoryRouter>)
  expect(await screen.findByText('Next due: Oct 20, 2026')).toBeTruthy()
})
