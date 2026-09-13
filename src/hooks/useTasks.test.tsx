// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({ user: { id: 'a', role: 'student' }, submission: 'graded', failed: false, filter: '', refresh: () => {}, calls: [] as string[], deferTasks: false, releaseTasks: () => {}, created: false }))
vi.mock('./useAuth', () => ({ default: () => ({ user: mock.user, loading: false }) }))
vi.mock('./useRealtimeRefresh', () => ({ useRealtimeRefresh: (options: { onRefresh: () => void }) => { mock.refresh = options.onRefresh } }))
vi.mock('../lib/supabase', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: mock.user.id } } } }) }, from: (table: string) => {
  mock.calls.push(table)
  const builder = {
    select: () => builder, order: () => builder, in: () => builder,
    insert: () => { mock.created = true; return builder },
    single: async () => ({ data: { id: 'personal', title: 'New task', status: 'todo', section_id: null, project_id: null }, error: null }),
    eq: (key: string, value: string) => { if (key === 'student_id') mock.filter = value; return builder },
    then: (resolve: (v: unknown) => void) => {
      const result = table === 'tasks'
        ? { data: [{ id: 'assignment', status: 'todo', section_id: 'course', project_id: null }, ...(mock.created ? [{ id: 'personal', status: 'todo', section_id: null, project_id: null }] : [])], error: null }
        : { data: mock.filter === 'a' ? [{ task_id: 'assignment', status: mock.submission }] : [], error: mock.failed ? { message: 'Submission unavailable' } : null }
      if (table === 'tasks' && mock.deferTasks) { mock.deferTasks = false; mock.releaseTasks = () => resolve(result) }
      else resolve(result)
    },
  }
  return builder
} } }))
import useTasks from './useTasks'
beforeEach(() => { mock.user = { id: 'a', role: 'student' }; mock.failed = false; mock.submission = 'graded'; mock.calls = []; mock.deferTasks = false; mock.created = false })
afterEach(cleanup)

it('finishes loading when a task is created before the initial list arrives', async () => {
  mock.deferTasks = true
  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(mock.calls).toContain('tasks'))
  await act(async () => { await result.current.createTask('New task'); mock.releaseTasks() })
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.tasks.filter(t => t.id === 'personal')).toHaveLength(1)
  expect(result.current.tasks.find(t => t.id === 'assignment')?.effectiveStatus).toBe('completed')
})

it('isolates student grades and updates derived status after realtime refresh', async () => {
  const { result, rerender } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.tasks[0]?.effectiveStatus).toBe('completed'))
  expect(result.current.tasks[0].status).toBe('todo')
  mock.submission = 'returned'
  await act(async () => mock.refresh())
  expect(result.current.tasks[0].effectiveStatus).toBe('todo')
  mock.user = { id: 'b', role: 'student' }; rerender()
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.tasks[0].submissionStatus).toBe(null)
  expect(mock.filter).toBe('b')
})

it('does not show misleading raw statuses if enrichment fails', async () => {
  mock.failed = true
  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.error).toBe('Submission unavailable'))
  expect(result.current.tasks).toEqual([])
})

it('does not fetch student submissions for instructors', async () => {
  mock.user = { id: 'teacher', role: 'instructor' }
  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.tasks.length).toBe(1))
  expect(mock.calls).not.toContain('assignment_submissions')
})
