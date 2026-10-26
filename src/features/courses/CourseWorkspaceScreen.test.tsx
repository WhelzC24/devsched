// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ online: true, course: vi.fn() }))
vi.mock('../chat/ChatWorkspace', () => ({ ChatWorkspace: ({ scope }: { scope: { kind: string; id: string } }) => <div><h2>{scope.kind === 'course' ? 'Course chat' : 'Group chat'}</h2><textarea aria-label="Chat draft" /></div> }))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: { id: 'instructor', role: 'instructor' } }) }))
vi.mock('../../hooks/useOnlineStatus', () => ({ default: () => mock.online }))
vi.mock('../../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: () => {} }))
vi.mock('../../lib/supabase', () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ single: mock.course, maybeSingle: mock.course }) }) }) } }))
import CourseWorkspace from './CourseWorkspaceScreen'
const show = () => render(<MemoryRouter initialEntries={['/courses/section']}><Routes><Route path="/courses/:courseId" element={<CourseWorkspace />} /></Routes></MemoryRouter>)
beforeEach(() => { mock.online = true; mock.course.mockReset() })
afterEach(cleanup)

it('distinguishes an offline course from a missing course', async () => {
  mock.online = false
  mock.course.mockResolvedValue({ data: null, error: new TypeError('Failed to fetch') })
  show()
  expect((await screen.findByRole('alert')).textContent).toMatch(/offline|connection/i)
  expect(screen.queryByText('Course not found')).toBeNull()
})

it('does not report not found for a server or network error', async () => {
  mock.course.mockResolvedValue({ data: null, error: { message: 'Server unavailable', code: '500' } })
  show()
  expect((await screen.findByRole('alert')).textContent).toMatch(/unavailable|load/i)
  expect(screen.queryByText('Course not found')).toBeNull()
})

it('reports a genuinely absent online course without a connection error', async () => {
  mock.course.mockResolvedValue({ data: null, error: null })
  show()
  await screen.findByText('Course not found')
  expect(screen.queryByRole('alert')).toBeNull()
})
