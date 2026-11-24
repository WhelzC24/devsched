// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ user: null as { id: string; role: string; email: string } | null, admission: { state: 'active' }, admissionLoading: false, online: true, lookup: vi.fn(), context: vi.fn(), join: vi.fn() }))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: mock.user, admission: mock.admission, loading: false, profileLoading: false, admissionLoading: mock.admissionLoading, needsOnboarding: false }) }))
vi.mock('../../hooks/useOnlineStatus', () => ({ default: () => mock.online }))
vi.mock('./courseJoinService', () => ({ lookupCourseForJoining: mock.lookup, getCourseJoinContext: mock.context }))
vi.mock('../courses/courseRosterService', () => ({ joinApprovedCourse: mock.join }))
import JoinCourseScreen from './JoinCourseScreen'
import { readCourseJoinIntent, saveCourseJoinIntent } from './courseJoinIntent'
const target = { courseId: '10000000-0000-4000-8000-000000000001', code: 'ABC123', name: 'Capstone', instructorName: 'Teacher One' }
beforeEach(() => {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) })
  vi.clearAllMocks(); mock.user = null; mock.online = true; mock.admissionLoading = false; mock.admission = { state: 'active' }; mock.lookup.mockResolvedValue(target); mock.context.mockResolvedValue(target); mock.join.mockResolvedValue(target.courseId)
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })
const show = (path = '/auth/join-course') => render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/auth/join-course" element={<JoinCourseScreen />} /><Route path="/auth" element={<p>Authentication screen</p>} /><Route path="/courses/:id" element={<p>Exact course workspace</p>} /><Route path="/account-status" element={<p>Student setup</p>} /></Routes></MemoryRouter>)
it('confirms the course before showing authentication and never enrolls a signed-out visitor', async () => {
  mock.admissionLoading = true
  show(); fireEvent.change(screen.getByLabelText('Class code'), { target: { value: 'abc123' } }); fireEvent.click(screen.getByRole('button', { name: 'Find course' }))
  await screen.findByText('Capstone'); expect(screen.getByText('Teacher One')).toBeTruthy()
  expect(mock.join).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Sign in to join' }))
  await screen.findByText('Authentication screen')
  expect(readCourseJoinIntent()?.courseId).toBe(target.courseId)
})
it('clears the pending class code when the visitor cancels', async () => {
  saveCourseJoinIntent(target)
  show()
  fireEvent.click(screen.getByRole('link', { name: 'Cancel course join' }))
  await screen.findByText('Authentication screen')
  expect(readCourseJoinIntent()).toBeNull()
})
it('resumes a pending join only after authenticated student readiness and clears it after success', async () => {
  saveCourseJoinIntent(target); mock.user = { id: 'student', role: 'student', email: 'student@bisu.edu.ph' }
  show(); await screen.findByText('Exact course workspace')
  expect(mock.join).toHaveBeenCalledWith('ABC123', target.courseId)
  expect(readCourseJoinIntent()).toBeNull()
})
it('keeps a roster denial visible with Retry instead of joining through the old endpoint', async () => {
  saveCourseJoinIntent(target); mock.user = { id: 'student', role: 'student', email: 'student@bisu.edu.ph' }; mock.join.mockRejectedValueOnce(new Error('Not on approved roster'))
  show(); await screen.findByText('Not on approved roster')
  expect(mock.join).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: 'Retry joining' }))
  await screen.findByText('Exact course workspace')
})
it('preserves a course recovered from an activation email while student setup is pending', async () => {
  mock.user = { id: 'student', role: 'student', email: 'student@bisu.edu.ph' }; mock.admission = { state: 'setup_required' }
  show(`/auth/join-course?course=${target.courseId}`)
  await screen.findByText('Capstone')
  expect(mock.join).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Complete student setup' }))
  await screen.findByText('Student setup')
  expect(readCourseJoinIntent()?.courseId).toBe(target.courseId)
})
it('does not attempt course joining while offline or for an instructor identity', async () => {
  saveCourseJoinIntent(target); mock.user = { id: 'teacher', role: 'instructor', email: 'teacher@bisu.edu.ph' }
  show(); expect((await screen.findByRole('alert')).textContent).toMatch(/student account/i)
  expect(mock.join).not.toHaveBeenCalled()
  cleanup(); mock.online = false; mock.user = { id: 'student', role: 'student', email: 'student@bisu.edu.ph' }
  show(); await waitFor(() => expect(mock.join).not.toHaveBeenCalled())
  expect(screen.getByText(/Connect to join/)).toBeTruthy()
})
