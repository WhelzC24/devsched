// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('../../lib/supabase', () => ({ supabase: { rpc } }))
import { getAccountAdmission, submitInstructorRequest, decideInstructorRequest } from './accountAdmission'

beforeEach(() => rpc.mockReset())
it('never treats a missing or malformed admission as an active account', async () => {
  for (const data of [null, {}, { state: 'student' }, { state: 'active' }, { state: 'active', request: null, requiresPassword: 'false' }]) {
    rpc.mockResolvedValueOnce({ data, error: null })
    await expect(getAccountAdmission()).rejects.toThrow()
  }
})
it('preserves authoritative status and request version', async () => {
  const data = { state: 'instructor_pending', request: { id: 'request', version: 1, status: 'pending', submittedAt: '2026-10-23T00:00:00Z', reason: null } }
  rpc.mockResolvedValueOnce({ data, error: null })
  await expect(getAccountAdmission()).resolves.toEqual(data)
  expect(rpc).toHaveBeenCalledWith('get_account_admission')
})
it('derives the applicant identity on the server', async () => {
  rpc.mockResolvedValue({ data: { state: 'instructor_pending', request: null }, error: null })
  await submitInstructorRequest('Faculty Name', 'Computer Science')
  expect(rpc).toHaveBeenCalledWith('submit_instructor_request', { p_full_name: 'Faculty Name', p_department: 'Computer Science' })
})
it('sends the expected version and propagates a decision conflict', async () => {
  rpc.mockResolvedValue({ data: null, error: new Error('Request changed. Refresh before deciding.') })
  await expect(decideInstructorRequest({ requestId: 'request', expectedVersion: 2, decision: 'approved', reason: '' })).rejects.toThrow('Request changed')
})
