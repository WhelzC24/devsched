// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({ user: { id: 'student', role: 'student' } }))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: mock.user }) }))
vi.mock('../../hooks/useOnlineStatus', () => ({ default: () => true }))
vi.mock('../../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: () => {} }))
vi.mock('../../lib/profilePii', () => ({ getProfiles: async () => new Map([['student', { full_name: 'Student', email: 'student@example.test' }]]) }))
vi.mock('../../lib/supabase', () => ({ supabase: {
  from: (table: string) => {
    const data = table === 'tasks' ? [{ id: 'assignment-a', title: 'Assignment A', description: 'Instructions', status: 'todo', priority: 'medium', due_date: null, created_by: 'teacher', updated_at: '2026-10-25T00:00:00Z', max_points: 100 }]
      : table === 'enrollments' ? [{ id: 'enrollment', student_id: 'student' }] : []
    const query = { select: () => query, eq: () => query, in: () => query, not: () => query, order: () => query, range: () => query,
      maybeSingle: async () => ({ data: { id: 'section', name: 'Course', code: 'QA', instructor_id: 'teacher' }, error: null }),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data, error: null }).then(resolve) }
    return query
  },
  rpc: async () => ({ data: 'ABCDEF', error: null }),
} }))
import CourseWorkspace from './CourseWorkspaceScreen'

function HistoryControls() {
  const location = useLocation()
  const navigate = useNavigate()
  return <><output aria-label="Current course URL">{location.pathname}{location.search}{location.hash}</output><button onClick={() => navigate(-1)}>History back</button><button onClick={() => navigate(1)}>History forward</button></>
}
function show(url = '/courses/section') {
  return render(<MemoryRouter initialEntries={[url]}><HistoryControls /><Routes><Route path="/courses/:courseId" element={<CourseWorkspace />} /></Routes></MemoryRouter>)
}
beforeEach(() => {
  mock.user = { id: 'student', role: 'student' }
  HTMLElement.prototype.scrollIntoView = vi.fn()
})
afterEach(cleanup)

it('shows one focused course section instead of the entire scrolling workspace', async () => {
  show()
  await screen.findByRole('heading', { name: 'Course Stream' })
  const navigation = screen.getByRole('navigation', { name: 'Course sections' })
  expect(navigation).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Assignment A' })).toBeNull()
  fireEvent.click(screen.getByRole('link', { name: /^Assignments/ }))
  await screen.findByRole('heading', { name: 'Assignment A' })
  expect(screen.queryByRole('heading', { name: 'Course Stream' })).toBeNull()
  expect(screen.queryByRole('heading', { name: 'Materials' })).toBeNull()
})

it('retains an unsent assignment draft through category and history navigation', async () => {
  show('/courses/section?section=assignments&from=calendar')
  await screen.findByRole('heading', { name: 'Assignment A' })
  fireEvent.change(screen.getByLabelText('Assignment submission'), { target: { value: 'Keep my answer' } })
  fireEvent.click(screen.getByRole('link', { name: /^Materials/ }))
  await screen.findByRole('heading', { name: 'Materials' })
  expect(screen.queryByRole('heading', { name: 'Assignment A' })).toBeNull()
  expect(screen.getByLabelText('Current course URL').textContent).toBe('/courses/section?section=materials&from=calendar')
  fireEvent.click(screen.getByRole('button', { name: 'History back' }))
  await screen.findByRole('heading', { name: 'Assignment A' })
  expect((screen.getByLabelText('Assignment submission') as HTMLTextAreaElement).value).toBe('Keep my answer')
  fireEvent.click(screen.getByRole('button', { name: 'History forward' }))
  await screen.findByRole('heading', { name: 'Materials' })
})

it('opens legacy assignment links and clears the target when another section is chosen', async () => {
  show('/courses/section#assignment-assignment-a')
  await screen.findByRole('heading', { name: 'Assignment A' })
  expect(document.activeElement?.id).toBe('assignment-assignment-a')
  expect(screen.getByRole('link', { name: /^Assignments/ }).getAttribute('aria-current')).toBe('page')
  fireEvent.click(screen.getByRole('link', { name: /^Grades/ }))
  await screen.findByRole('heading', { name: 'Assignment gradesheet' })
  expect(screen.getByLabelText('Current course URL').textContent).toBe('/courses/section?section=grades')
  expect(screen.queryByRole('heading', { name: 'Assignment A' })).toBeNull()
})

it('does not expose instructor creation controls to a student through categories', async () => {
  show('/courses/section?section=assignments')
  await screen.findByRole('heading', { name: 'Assignment A' })
  expect(screen.queryByRole('button', { name: 'Create Assignment' })).toBeNull()
})

it('opens the owning assignment when its score is selected from Grades', async () => {
  show('/courses/section?section=grades')
  await screen.findByRole('heading', { name: 'Assignment gradesheet' })
  const score = screen.getAllByRole('link').find(link => link.getAttribute('href') === '#assignment-assignment-a')
  expect(score).toBeTruthy()
  fireEvent.click(score!)
  await screen.findByRole('heading', { name: 'Assignment A' })
  expect(document.activeElement?.id).toBe('assignment-assignment-a')
})

it('retains authorized instructor creation controls inside Assignments', async () => {
  mock.user = { id: 'teacher', role: 'instructor' }
  show('/courses/section?section=assignments')
  expect(await screen.findByRole('button', { name: 'Create Assignment' })).toBeTruthy()
})
