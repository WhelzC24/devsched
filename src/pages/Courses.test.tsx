// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import 'fake-indexeddb/auto'
import { offlineStore } from '../lib/offline/offlineStore'

const mock = vi.hoisted(() => ({
  isOnline: false,
  user: { id: 'student-1', role: 'student' },
  rows: [] as Record<string, unknown>[],
  error: null as { message: string } | null,
  rpc: vi.fn(async () => ({ error: null, data: null as unknown })),
}))

vi.mock('../hooks/useAuth', () => ({ default: () => ({ user: mock.user }) }))
vi.mock('../hooks/useOnlineStatus', () => ({ default: () => mock.isOnline }))
vi.mock('../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: () => undefined }))
vi.mock('../lib/profilePii', () => ({ getProfiles: async () => new Map(), profileName: () => 'Instructor' }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('../lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      const response = () => ({ data: mock.error ? null : mock.rows, error: mock.error })
      if (table === 'enrollments') return { select: () => ({ eq: async () => ({ ...response(), data: mock.error ? null : mock.rows.map(course_sections => ({ course_sections })) }) }) }
      if (table === 'course_sections') {
        return { select: () => ({ order: () => Object.assign(Promise.resolve(response()), { eq: async () => response() }) }), insert: async () => ({ error: null }) }
      }
      throw new Error(`Unexpected table: ${table}`)
    },
    rpc: mock.rpc,
  },
}))

import Courses from './Courses'

HTMLDialogElement.prototype.showModal = function () { this.open = true }
HTMLDialogElement.prototype.close = function () { this.open = false }
HTMLElement.prototype.scrollIntoView = () => undefined

afterEach(async () => {
  cleanup()
  mock.isOnline = false
  mock.user = { id: 'student-1', role: 'student' }
  mock.rows = []
  mock.error = null
  await Promise.all(['student-1', 'student-2', 'instructor-1', 'admin-1'].map(async id => {
    await offlineStore.purgeAccount(id)
    offlineStore.allowAccountWrites(id)
  }))
  vi.restoreAllMocks()
  mock.rpc.mockReset().mockResolvedValue({ error: null, data: null })
})

const savedCourse = { id: 'course-1', code: 'CS101', name: 'Private course', year_level: '3rd Year', section: 'Block A', source: 'instructor', instructor_id: 'instructor-1', enrollments: [{ id: 'enrollment-1' }], archived_at: null, management_revision: 0 }

it.each(['student', 'instructor', 'admin'])('keeps failed first %s load unavailable until Retry succeeds', async role => {
  mock.user = { id: `${role}-1`, role }
  mock.isOnline = true
  mock.error = { message: 'Service unavailable' }
  render(<MemoryRouter><Courses /></MemoryRouter>)
  expect((await screen.findByRole('alert')).textContent).toContain('unavailable')
  expect(screen.queryByText('No active courses yet')).toBeNull()
  expect(screen.queryByText(/^0 active/)).toBeNull()
  expect(screen.getByRole('button', { name: 'Active Courses' })).toBeTruthy()
  mock.error = null
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
  expect(await screen.findByText('No active courses yet')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Active Courses (0)' })).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
})

it('shows an explicitly saved course after failed refresh and isolates the next account', async () => {
  mock.isOnline = true
  mock.rows = [savedCourse]
  render(<MemoryRouter><Courses /></MemoryRouter>)
  await screen.findByText('Private course')
  cleanup()
  mock.error = { message: 'Service unavailable' }
  const cachedView = render(<MemoryRouter><Courses /></MemoryRouter>)
  expect(await screen.findByText('Private course')).toBeTruthy()
  expect((await screen.findByRole('alert')).textContent).toContain('Showing last saved courses')
  mock.user = { id: 'student-2', role: 'student' }
  cachedView.rerender(<MemoryRouter><Courses /></MemoryRouter>)
  expect(screen.queryByText('Private course')).toBeNull()
  await screen.findByRole('alert')
  expect(screen.queryByText('No active courses yet')).toBeNull()
})

it('labels offline saved data and excludes the previous role cache', async () => {
  mock.isOnline = true
  mock.rows = [savedCourse]
  render(<MemoryRouter><Courses /></MemoryRouter>)
  await screen.findByText('Private course')
  cleanup()
  mock.isOnline = false
  const view = render(<MemoryRouter><Courses /></MemoryRouter>)
  await screen.findByText('Private course')
  expect(screen.getByText(/Showing last saved courses/)).toBeTruthy()
  mock.user = { id: 'student-1', role: 'admin' }
  view.rerender(<MemoryRouter><Courses /></MemoryRouter>)
  expect(screen.queryByText('Private course')).toBeNull()
  await screen.findByRole('alert')
  expect(screen.queryByText('No active courses yet')).toBeNull()
})

it('keeps an archived course in the archived view and saved cache', async () => {
  mock.user = { id: 'instructor-1', role: 'instructor' }
  mock.isOnline = true
  mock.rows = [savedCourse]
  mock.rpc.mockResolvedValueOnce({ error: null, data: { course: { ...savedCourse, archived_at: '2026-10-30T00:00:00Z', management_revision: 1 } } })
  render(<MemoryRouter><Courses /></MemoryRouter>)
  await screen.findByText('Private course')
  fireEvent.click(screen.getByRole('button', { name: 'Archive Course' }))
  const dialog = screen.getByRole('dialog', { name: 'Archive Course' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Archive Course' }))
  await screen.findByRole('button', { name: 'Restore Course' })
  expect(screen.getByRole('button', { name: 'Archived Courses (1)' })).toBeTruthy()
  await waitFor(async () => {
    const saved = await offlineStore.loadResource<{ archivedAt: string }[]>('instructor-1', 'course-overviews:instructor')
    expect(saved?.value[0].archivedAt).toBe('2026-10-30T00:00:00Z')
  })
  // A realtime/reconnect response can still contain the older course revision.
  fireEvent(window, new Event('online'))
  await waitFor(() => expect(screen.queryByText(/Showing last saved courses/)).toBeNull())
  const saved = await offlineStore.loadResource<{ archivedAt: string }[]>('instructor-1', 'course-overviews:instructor')
  expect(saved?.value[0].archivedAt).toBe('2026-10-30T00:00:00Z')
})

it('does not claim an offline account without cached data has zero courses', async () => {
  render(<MemoryRouter><Courses /></MemoryRouter>)
  expect((await screen.findByRole('alert')).textContent).toContain('unavailable')
  expect(screen.queryByText('No active courses yet')).toBeNull()
  expect(screen.queryByText(/^0 active/)).toBeNull()
})

function CourseLocation() {
  const location = useLocation()
  return <output aria-label="Course URL">{location.pathname}{location.search}</output>
}

it('disables student enrollment while offline', async () => {
  render(<MemoryRouter><Courses /></MemoryRouter>)

  fireEvent.change(await screen.findByPlaceholderText('Class code'), { target: { value: 'ABC123' } })
  const button = screen.getByRole('button', { name: 'Join Course' })
  expect((button as HTMLButtonElement).disabled).toBe(true)
  expect(button.getAttribute('title')).toBe('Requires an internet connection to join a course.')
})

it('disables instructor course creation while offline', async () => {
  mock.user = { id: 'instructor-1', role: 'instructor' }
  render(<MemoryRouter><Courses /></MemoryRouter>)

  fireEvent.change(await screen.findByPlaceholderText('Course name'), { target: { value: 'Capstone' } })
  fireEvent.change(screen.getByLabelText('Section'), { target: { value: 'Block A' } })
  const button = screen.getByRole('button', { name: 'Create Course Workspace' })
  expect((button as HTMLButtonElement).disabled).toBe(true)
  expect(button.getAttribute('title')).toBe('Requires an internet connection to create a course workspace.')
})

it('opens the exact new instructor course after creation', async () => {
  mock.user = { id: 'instructor-1', role: 'instructor' }
  mock.isOnline = true
  vi.spyOn(crypto, 'randomUUID').mockReturnValue('00000000-0000-4000-8000-000000000001')
  render(<MemoryRouter initialEntries={['/courses']}><Courses /><CourseLocation /></MemoryRouter>)
  fireEvent.change(await screen.findByPlaceholderText('Course name'), { target: { value: 'New course' } })
  fireEvent.change(screen.getByLabelText('Section'), { target: { value: 'Block A' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create Course Workspace' }))
  await waitFor(() => expect(screen.getByLabelText('Course URL').textContent).toBe('/courses/00000000-0000-4000-8000-000000000001'))
})

it('offers roster import during creation and opens the new course People section', async () => {
  mock.user = { id: 'instructor-1', role: 'instructor' }
  mock.isOnline = true
  vi.spyOn(crypto, 'randomUUID').mockReturnValue('00000000-0000-4000-8000-000000000001')
  render(<MemoryRouter initialEntries={['/courses']}><Courses /><CourseLocation /></MemoryRouter>)
  fireEvent.change(await screen.findByPlaceholderText('Course name'), { target: { value: 'New course' } })
  fireEvent.change(screen.getByLabelText('Section'), { target: { value: 'Block A' } })
  fireEvent.click(screen.getByLabelText('Import a roster after creating this course'))
  fireEvent.click(screen.getByRole('button', { name: 'Create Course Workspace' }))
  await waitFor(() => expect(screen.getByLabelText('Course URL').textContent).toBe('/courses/00000000-0000-4000-8000-000000000001?section=people'))
})
