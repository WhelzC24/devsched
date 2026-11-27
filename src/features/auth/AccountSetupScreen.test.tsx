// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({
  submit: vi.fn(), refresh: vi.fn(),
  auth: { user: { id: 'applicant', email: 'faculty@bisu.edu.ph', full_name: 'Faculty' }, loading: false,
    admission: { state: 'setup_required', request: null }, admissionLoading: false, admissionError: '', logout: vi.fn() },
}))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ ...mock.auth, refreshAdmission: mock.refresh }) }))
vi.mock('./accountAdmission', () => ({ submitInstructorRequest: mock.submit, completeStudentSetup: vi.fn(), withdrawInstructorRequest: vi.fn() }))
import AccountSetupScreen from './AccountSetupScreen'
import { saveCourseJoinIntent } from './courseJoinIntent'
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.unstubAllGlobals() })
beforeEach(() => {
  Object.assign(mock.auth, { user: { id: 'applicant', email: 'faculty@bisu.edu.ph', full_name: 'Faculty' }, loading: false,
    admission: { state: 'setup_required', request: null }, admissionLoading: false, admissionError: '' })
})
it('shows account status without starting an instructor application for an active student', () => {
  const before = { ...mock.auth }
  Object.assign(mock.auth, { user: { id: 'student', role: 'student', email: 'student@bisu.edu.ph' }, admission: { state: 'active', request: null } })
  render(<MemoryRouter><AccountSetupScreen /></MemoryRouter>)
  expect(screen.getByRole('heading', { level: 1, name: 'Account status' })).toBeTruthy()
  expect(screen.queryByLabelText('Department')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Request instructor access' }))
  expect(screen.getByLabelText('Department')).toBeTruthy()
  Object.assign(mock.auth, before)
})
it('uses a section heading when embedded in Preferences', () => {
  render(<MemoryRouter><h1>Preferences</h1><AccountSetupScreen inline /></MemoryRouter>)
  expect(screen.getByRole('heading', { level: 2, name: 'Set up your account' })).toBeTruthy()
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
})
it('continues the remembered course after completing student setup', async () => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) })
  saveCourseJoinIntent({ courseId: '10000000-0000-4000-8000-000000000001', name: 'Capstone', instructorName: 'Teacher', code: 'ABC123' })
  render(<MemoryRouter initialEntries={['/account-status']}><Routes><Route path="/account-status" element={<AccountSetupScreen />} /><Route path="/auth/join-course" element={<p>Resume course joining</p>} /></Routes></MemoryRouter>)
  fireEvent.change(screen.getByLabelText('Student ID'), { target: { value: '123456' } })
  fireEvent.click(screen.getByRole('button', { name: 'Complete student setup' }))
  await screen.findByText('Resume course joining')
})
it('submits an active students explicit instructor application', async () => {
  Object.assign(mock.auth, { user: { id: 'student', role: 'student', email: 'student@bisu.edu.ph', full_name: 'Student' }, admission: { state: 'active', request: null } })
  render(<MemoryRouter><AccountSetupScreen /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: 'Request instructor access' }))
  fireEvent.change(screen.getByLabelText('Department'), { target: { value: 'Computer Science' } })
  fireEvent.click(screen.getByRole('button', { name: 'Submit instructor request' }))
  await waitFor(() => expect(mock.submit).toHaveBeenCalledWith('Student', 'Computer Science'))
})
it.each(['pending', 'rejected'])('keeps a genuine %s instructor request visible', status => {
  Object.assign(mock.auth, { admission: { state: 'instructor_pending', request: { id: 'request', version: 1, status, submittedAt: '2026-10-01T00:00:00Z', reason: status === 'rejected' ? 'Check department' : null } } })
  render(<MemoryRouter><AccountSetupScreen /></MemoryRouter>)
  expect(screen.getByRole('heading', { name: `Instructor request: ${status}` })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Back to portal' })).toBeNull()
  if (status === 'pending') expect(screen.queryByRole('button', { name: 'Submit instructor request' })).toBeNull()
  else expect(screen.getByRole('button', { name: 'Submit instructor request' })).toBeTruthy()
})
it('does not require a student ID when requesting instructor access', async () => {
  mock.submit.mockResolvedValue({ state: 'instructor_pending', request: null })
  render(<MemoryRouter><AccountSetupScreen /></MemoryRouter>)
  fireEvent.click(screen.getByRole('radio', { name: 'Instructor' }))
  expect(screen.queryByLabelText('Student ID')).toBeNull()
  fireEvent.change(screen.getByLabelText('Department'), { target: { value: 'Computer Science' } })
  fireEvent.click(screen.getByRole('button', { name: 'Submit instructor request' }))
  await waitFor(() => expect(mock.submit).toHaveBeenCalledWith('Faculty', 'Computer Science'))
})
it('keeps retry and sign out available when account status fails', () => {
  const before = { ...mock.auth }
  Object.assign(mock.auth, { admission: null, admissionError: 'Account status is unavailable.' })
  render(<MemoryRouter><AccountSetupScreen /></MemoryRouter>)
  expect(screen.getByRole('alert').textContent).toContain('unavailable')
  expect(screen.getByRole('button', { name: 'Check status' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy()
  Object.assign(mock.auth, before)
})
it('clears another accounts form draft on an account switch', () => {
  const { rerender } = render(<MemoryRouter><AccountSetupScreen /></MemoryRouter>)
  fireEvent.click(screen.getByRole('radio', { name: 'Instructor' }))
  fireEvent.change(screen.getByLabelText('Department'), { target: { value: 'Private draft' } })
  mock.auth.user = { id: 'other-applicant', email: 'other@bisu.edu.ph', full_name: 'Other Faculty' }
  rerender(<MemoryRouter><AccountSetupScreen /></MemoryRouter>)
  fireEvent.click(screen.getByRole('radio', { name: 'Instructor' }))
  expect((screen.getByLabelText('Department') as HTMLInputElement).value).toBe('')
  expect((screen.getByLabelText('Full name') as HTMLInputElement).value).toBe('Other Faculty')
})
