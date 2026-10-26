import { beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ rpc: vi.fn(), mutations: vi.fn(), counts: { completed: 1002, cancelled: 3, open: 1 }, failure: null as null | { message: string }, selections: [] as unknown[] }))
vi.mock('../../lib/offline/offlineStore', () => ({ offlineStore: { listMutations: mock.mutations } }))
vi.mock('../../lib/supabase', () => ({ supabase: { rpc: mock.rpc, from: () => {
  let status = 'open'
  const query = { select: (_value: string, options: unknown) => { mock.selections.push(options); return query }, eq: (key: string, value: string) => { if (key === 'status') status = value; return query }, not: () => query,
    then: (resolve: (result: unknown) => unknown) => Promise.resolve({ count: mock.counts[status as keyof typeof mock.counts], data: null, error: mock.failure }).then(resolve) }
  return query
} } }))
import { getProjectSubmissionReadiness, hasPendingProjectTaskChanges, transitionProjectSubmission } from './projectSubmissionService'
beforeEach(() => { mock.rpc.mockReset(); mock.mutations.mockReset().mockResolvedValue([]); mock.failure = null; mock.selections = [] })
it('loads exact server counts even when completed work exceeds a page of tasks', async () => {
  expect(await getProjectSubmissionReadiness('project')).toEqual({ completed: 1002, cancelled: 3, open: 1 })
  expect(mock.selections).toHaveLength(3)
  expect(mock.selections.every(value => JSON.stringify(value) === JSON.stringify({ count: 'exact', head: true }))).toBe(true)
})
it('preserves operation and revision identity and returns current state for an old retry', async () => {
  const current = { project_id: 'project', submission_state: 'in_progress', submission_revision: 2, submitted_by: null, submitted_at: null, completed_tasks: 3, cancelled_tasks: 0, open_tasks: 0, replayed: true, outcome: { id: 'event', submission_revision: 1 } }
  mock.rpc.mockResolvedValue({ data: current, error: null })
  expect(await transitionProjectSubmission('project', 'submit', 0, 'same-operation')).toEqual(current)
  expect(mock.rpc).toHaveBeenCalledWith('set_project_submission', { p_project_id: 'project', p_action: 'submit', p_expected_revision: 0, p_operation_id: 'same-operation' })
})
it('preserves a revision conflict without automatically retrying or queueing a transition', async () => {
  mock.rpc.mockResolvedValue({ data: null, error: { code: 'PT409', message: 'Refresh before trying again' } })
  await expect(transitionProjectSubmission('project', 'submit', 0, 'operation')).rejects.toMatchObject({ code: 'PT409' })
  expect(mock.rpc).toHaveBeenCalledTimes(1)
})
it('blocks only this project task work, including a pending deletion missing from the visible board', async () => {
  const unrelated = [{ kind: 'project-task', payload: { projectId: 'another' }, state: 'pending' }, { kind: 'project-comment', payload: { projectId: 'project' }, state: 'pending' }, { kind: 'personal-task', payload: {}, state: 'needs-attention' }]
  mock.mutations.mockResolvedValue(unrelated)
  expect(await hasPendingProjectTaskChanges('account', 'project')).toBe(false)
  mock.mutations.mockResolvedValue([...unrelated, { kind: 'project-task', operation: 'delete', payload: { projectId: 'project' }, state: 'needs-attention' }])
  expect(await hasPendingProjectTaskChanges('account', 'project')).toBe(true)
  expect(mock.mutations).toHaveBeenCalledWith('account')
})
it('reports unavailable counts instead of presenting an empty ready project', async () => {
  mock.failure = { message: 'Connection unavailable' }
  await expect(getProjectSubmissionReadiness('project')).rejects.toMatchObject({ message: 'Connection unavailable' })
})
