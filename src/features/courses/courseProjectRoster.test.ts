import { beforeEach, expect, it, vi } from 'vitest'
const rpc = vi.hoisted(() => vi.fn())
vi.mock('../../lib/supabase', () => ({ supabase: { rpc } }))
import { createCourseProjectWithRoster, createIndividualCourseProjects } from './courseProjectRoster'
beforeEach(() => rpc.mockReset())
it('passes a stable operation identity for a group project and returns its exact id', async () => {
  rpc.mockResolvedValue({ data: ['project-a'], error: null })
  const result = await createCourseProjectWithRoster({ operationId: 'operation-a', sectionId: 'course', name: 'Group', projectType: 'group', dueDate: null, memberIds: ['student'], leaderId: 'student' })
  expect(rpc).toHaveBeenCalledWith('create_course_projects_once', { p_operation_id: 'operation-a', p_section_id: 'course', p_request: { kind: 'group', name: 'Group', projectType: 'group', dueDate: null, memberIds: ['student'], leaderId: 'student' } })
  expect(result).toBe('project-a')
})
it('preserves the operation identity and ordered results for individual batches', async () => {
  rpc.mockResolvedValue({ data: ['project-b', 'project-a'], error: null })
  expect(await createIndividualCourseProjects({ operationId: 'operation-b', sectionId: 'course', names: ['B', 'A'], studentIds: ['b', 'a'], dueDate: null })).toEqual(['project-b', 'project-a'])
  expect(rpc).toHaveBeenCalledWith('create_course_projects_once', { p_operation_id: 'operation-b', p_section_id: 'course', p_request: { kind: 'individual', names: ['B', 'A'], studentIds: ['b', 'a'], dueDate: null } })
})
