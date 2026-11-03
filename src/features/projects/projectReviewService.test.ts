import { beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('../../lib/supabase', () => ({ supabase: { rpc: mock.rpc } }))
import { reviewCourseProject } from './projectReviewService'
beforeEach(() => mock.rpc.mockReset())
it('preserves review revision, feedback and operation identity', async () => {
  const saved = { project_id: 'project', submission_revision: 2, review_outcome: 'accepted' }
  mock.rpc.mockResolvedValue({ data: saved, error: null })
  expect(await reviewCourseProject({ projectId: 'project', action: 'accept', expectedRevision: 1, operationId: 'same-operation', feedback: 'Accepted' })).toEqual(saved)
  expect(mock.rpc).toHaveBeenCalledWith('review_course_project', { p_project_id: 'project', p_action: 'accept', p_expected_revision: 1, p_operation_id: 'same-operation', p_feedback: 'Accepted' })
})
it('preserves conflicts and never automatically retries or queues assessment', async () => {
  mock.rpc.mockResolvedValue({ data: null, error: { code: 'PT409', message: 'Revision changed' } })
  await expect(reviewCourseProject({ projectId: 'project', action: 'return', expectedRevision: 1, operationId: 'operation', feedback: '' })).rejects.toMatchObject({ code: 'PT409' })
  expect(mock.rpc).toHaveBeenCalledTimes(1)
})
