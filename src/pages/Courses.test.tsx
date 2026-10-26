// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  isOnline: false,
  user: { id: 'student-1', role: 'student' },
}))

vi.mock('../hooks/useAuth', () => ({ default: () => ({ user: mock.user }) }))
vi.mock('../hooks/useOnlineStatus', () => ({ default: () => mock.isOnline }))
vi.mock('../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: () => undefined }))
vi.mock('../lib/profilePii', () => ({ getProfiles: async () => new Map() }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('../lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'enrollments') return { select: () => ({ eq: async () => ({ data: [] }) }) }
      if (table === 'course_sections') {
        return { select: () => ({ order: () => ({ eq: async () => ({ data: [] }) }) }), insert: async () => ({ error: null }) }
      }
      throw new Error(`Unexpected table: ${table}`)
    },
    rpc: async () => ({ error: null }),
  },
}))

import Courses from './Courses'

afterEach(() => {
  cleanup()
  mock.isOnline = false
  mock.user = { id: 'student-1', role: 'student' }
  vi.restoreAllMocks()
})

function CourseLocation() {
  const location = useLocation()
  return <output aria-label="Course URL">{location.pathname}</output>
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
