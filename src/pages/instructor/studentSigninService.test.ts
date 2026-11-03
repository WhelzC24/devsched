import { beforeEach, expect, it, vi } from 'vitest'
const rpc = vi.hoisted(() => vi.fn())
vi.mock('../../lib/supabase', () => ({ supabase: { rpc } }))
import { loadStudentSignins } from './studentSigninService'
beforeEach(() => { rpc.mockReset() })
it('loads complete bounded batches and preserves an unknown timestamp', async () => {
  const ids = Array.from({ length: 101 }, (_, i) => `student-${i}`)
  rpc.mockImplementation(async (_name, args) => ({ data: args.p_student_ids.map((id: string) => ({ student_id: id, last_sign_in_at: null })), error: null }))
  const rows = await loadStudentSignins([...ids, ids[0]])
  expect(rpc.mock.calls.map(call => call[1].p_student_ids.length)).toEqual([100, 1])
  expect(rows.size).toBe(101)
  expect(rows.get(ids[0])).toBeNull()
})
it('rejects denied or incomplete reads instead of treating them as unknown sign-ins', async () => {
  rpc.mockResolvedValueOnce({ data: null, error: { message: 'Permission denied' } })
  await expect(loadStudentSignins(['student'])).rejects.toEqual({ message: 'Permission denied' })
  rpc.mockResolvedValueOnce({ data: [], error: null })
  await expect(loadStudentSignins(['student'])).rejects.toThrow(/incomplete/i)
})
