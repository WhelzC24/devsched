import { beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('../../lib/supabase', () => ({ supabase: { rpc: mock.rpc } }))
import { checkCourseJoinEligibility, importCourseRoster, listCourseRoster, saveCourseRosterEntry, joinApprovedCourse } from './courseRosterService'
beforeEach(() => mock.rpc.mockReset())
it('preserves selection and operation identity on import', async () => {
  mock.rpc.mockResolvedValue({ data: { added: 2, skipped: 1 }, error: null })
  expect(await importCourseRoster({ sourceCourseId: 'source', destinationCourseId: 'target', rosterEntryIds: ['entry'], operationId: 'retry-id' })).toEqual({ added: 2, skipped: 1 })
  expect(mock.rpc).toHaveBeenCalledWith('import_course_roster', { p_source_course_id: 'source', p_destination_course_id: 'target', p_entry_ids: ['entry'], p_operation_id: 'retry-id' })
})
it('never turns missing roster/eligibility data into an empty roster or approval', async () => {
  mock.rpc.mockResolvedValue({ data: null, error: null })
  await expect(listCourseRoster('course')).rejects.toThrow(/unavailable/i)
  await expect(checkCourseJoinEligibility('course')).rejects.toThrow(/unavailable/i)
})
it('propagates authorization failures without a legacy joining fallback', async () => {
  mock.rpc.mockResolvedValue({ data: null, error: { message: 'Not approved on roster', code: '42501' } })
  await expect(joinApprovedCourse(' CLASS ')).rejects.toMatchObject({ code: '42501' })
  expect(mock.rpc).toHaveBeenCalledTimes(1)
  expect(mock.rpc).toHaveBeenCalledWith('join_approved_course', { p_class_code: 'CLASS' })
})
it('normalizes email while leaving identity proof to the server', async () => {
  mock.rpc.mockResolvedValue({ data: { id: 'entry' }, error: null })
  await saveCourseRosterEntry('course', { email: ' STUDENT@BISU.EDU.PH ', fullName: ' Student ', studentId: '123456' })
  expect(mock.rpc).toHaveBeenCalledWith('save_course_roster_entry', { p_course_id: 'course', p_email: 'student@bisu.edu.ph', p_full_name: 'Student', p_student_id: '123456' })
})
