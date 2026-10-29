// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ list: vi.fn(), decide: vi.fn(), resolve: vi.fn(), auth: { user: { id: 'admin', role: 'admin' }, admission: { state: 'active' } } }))
vi.mock('../../lib/supabase', () => ({ supabase: {} }))
vi.mock('../auth/accountAdmission', async importOriginal => {
  const actual = await importOriginal<typeof import('../auth/accountAdmission')>()
  return { ...actual, listInstructorRequests: mock.list, decideInstructorRequest: mock.decide, resolveInstructorAccountType: mock.resolve }
})
vi.mock('../../hooks/useAuth', () => ({ default: () => mock.auth }))
import InstructorRequestsPanel from './InstructorRequestsPanel'
afterEach(() => { cleanup(); vi.clearAllMocks() })
const request = { id: 'request', userId: 'applicant', version: 1, status: 'pending', submittedAt: '2026-10-23T00:00:00Z', fullName: 'Faculty Applicant', email: 'faculty@bisu.edu.ph', department: 'CS', reason: null, conflicts: [], evidenceSource: 'confirmed_institutional_email', history: [] }
it('requires deliberate confirmation before approval', async () => {
  mock.list.mockResolvedValue([request]); mock.decide.mockResolvedValue({ status: 'approved' })
  render(<InstructorRequestsPanel />)
  fireEvent.click(await screen.findByRole('button', { name: 'Approve Faculty Applicant' }))
  expect(mock.decide).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm approval' }))
  await waitFor(() => expect(mock.decide).toHaveBeenCalledWith({ requestId: 'request', expectedVersion: 1, decision: 'approved', reason: '' }))
})
it('shows a load failure with retry instead of claiming an empty queue', async () => {
  mock.list.mockRejectedValue(new Error('Unavailable'))
  render(<InstructorRequestsPanel />)
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(screen.queryByText('No instructor requests.')).toBeNull()
  expect(screen.getByRole('button', { name: 'Refresh requests' })).toBeTruthy()
})
it('shows promotion conflicts and requires a reason for rejection', async () => {
  mock.list.mockResolvedValue([{ ...request, conflicts: ['Course enrollments must be resolved.'] }])
  render(<InstructorRequestsPanel />)
  expect(await screen.findByText('Course enrollments must be resolved.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Reject Faculty Applicant' }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm rejection' }))
  expect(mock.decide).not.toHaveBeenCalled()
})
it('requires administrator confirmation and a reason to allow student setup', async () => {
  mock.list.mockResolvedValue([{ ...request, status: 'withdrawn', version: 2 }]);mock.resolve.mockResolvedValue({ status: 'student_setup_allowed' })
  render(<InstructorRequestsPanel />)
  fireEvent.click(await screen.findByRole('button', { name: 'Allow student setup' }))
  expect(mock.resolve).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText('Resolution reason'), { target: { value: 'Applicant requested a student account.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Confirm student setup' }))
  await waitFor(() => expect(mock.resolve).toHaveBeenCalledWith('request', 2, 'Applicant requested a student account.'))
})
it('closes a stale confirmation when a refreshed decision has won', async () => {
  mock.list.mockResolvedValueOnce([request]).mockResolvedValue([{ ...request, status: 'rejected', version: 2 }])
  render(<InstructorRequestsPanel />)
  fireEvent.click(await screen.findByRole('button', { name: 'Approve Faculty Applicant' }))
  fireEvent.click(screen.getByRole('button', { name: 'Refresh requests' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Confirm approval' })).toBeNull())
})

it('keeps a failed approval confirmation available for explicit retry',async()=>{
 mock.list.mockResolvedValue([request]);mock.decide.mockRejectedValueOnce(new Error('Server unavailable')).mockResolvedValueOnce({status:'approved'});
 render(<InstructorRequestsPanel/>);fireEvent.click(await screen.findByRole('button',{name:'Approve Faculty Applicant'}));
 fireEvent.click(screen.getByRole('button',{name:'Confirm approval'}));
 expect((await screen.findByRole('alert')).textContent).toContain('Your request could not be saved.');
 expect(screen.getByRole('form',{name:'Confirm instructor decision'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Confirm approval'}));
 await waitFor(()=>expect(mock.decide).toHaveBeenCalledTimes(2));
})
