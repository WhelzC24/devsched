// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({
  submit: vi.fn(), refresh: vi.fn(),
  auth: { user: { id: 'applicant', email: 'faculty@bisu.edu.ph', full_name: 'Faculty' }, loading: false,
    admission: { state: 'setup_required', request: null }, admissionLoading: false, admissionError: '', logout: vi.fn() },
}))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ ...mock.auth, refreshAdmission: mock.refresh }) }))
vi.mock('./accountAdmission', () => ({ submitInstructorRequest: mock.submit, completeStudentSetup: vi.fn(), withdrawInstructorRequest: vi.fn() }))
import AccountSetupScreen from './AccountSetupScreen'
afterEach(() => { cleanup(); vi.clearAllMocks() })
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
