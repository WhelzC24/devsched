// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  user: { id: 'a', role: 'student' },
  submission: 'graded',
  failed: false,
  filter: '',
  refresh: () => {},
  calls: [] as string[],
  deferTasks: false,
  releaseTasks: () => {},
  created: false,
  taskRows: [] as Array<Record<string, unknown>>,
  projectRows: [] as Array<{ id: string; section_id: string | null; created_by: string }>,
  profileRows: [] as Array<{ id: string; full_name: string | null; email: string | null; role: string }>,
}))
vi.mock('./useAuth', () => ({ default: () => ({ user: mock.user, loading: false }) }))
vi.mock('./useRealtimeRefresh', () => ({ useRealtimeRefresh: (options: { onRefresh: () => void }) => { mock.refresh = options.onRefresh } }))
vi.mock('../lib/supabase', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: mock.user.id } } } }) }, rpc: async () => ({ data: mock.profileRows, error: null }), from: (table: string) => {
  mock.calls.push(table)
  const builder = {
    select: () => builder, order: () => builder, in: () => builder,
    insert: () => { mock.created = true; return builder },
    single: async () => ({ data: { id: 'personal', title: 'New task', status: 'todo', section_id: null, project_id: null, created_by: mock.user.id }, error: null }),
    eq: (key: string, value: string) => { if (key === 'student_id') mock.filter = value; return builder },
    then: (resolve: (v: unknown) => void) => {
      const result = table === 'tasks'
        ? { data: [...mock.taskRows, ...(mock.created ? [{ id: 'personal', status: 'todo', section_id: null, project_id: null, created_by: mock.user.id }] : [])], error: null }
        : table === 'projects'
          ? { data: mock.projectRows, error: null }
        : { data: mock.filter === 'a' ? [{ task_id: 'assignment', status: mock.submission }] : [], error: mock.failed ? { message: 'Submission unavailable' } : null }
      if (table === 'tasks' && mock.deferTasks) { mock.deferTasks = false; mock.releaseTasks = () => resolve(result) }
      else resolve(result)
    },
  }
  return builder
} } }))
import useTasks from './useTasks'
beforeEach(() => {
  mock.user = { id: 'a', role: 'student' }
  mock.failed = false
  mock.submission = 'graded'
  mock.calls = []
  mock.deferTasks = false
  mock.created = false
  mock.taskRows = [{ id: 'assignment', status: 'todo', section_id: 'course', project_id: null, assigned_to: null }]
  mock.projectRows = []
  mock.profileRows = []
})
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
  mock.taskRows = [{ id: 'personal', status: 'todo', section_id: null, project_id: null, assigned_to: null, created_by: 'teacher' }]
  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.tasks.length).toBe(1))
  expect(mock.calls).not.toContain('assignment_submissions')
})

it('keeps all RLS-visible instructor tasks for calendar and progress consumers', async () => {
  mock.user = { id: 'viewer', role: 'instructor' }
  mock.taskRows = [
    { id: 'own-personal', status: 'todo', section_id: null, project_id: null, assigned_to: null, created_by: 'viewer' },
    { id: 'course-task', status: 'todo', section_id: 'section-1', project_id: null, assigned_to: null, created_by: 'viewer' },
    { id: 'project-task', status: 'todo', section_id: null, project_id: 'project-1', assigned_to: 'student-1', created_by: 'student-1' },
  ]
  mock.projectRows = [{ id: 'project-1', section_id: 'section-1', created_by: 'student-1' }]

  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.loading).toBe(false))

  expect(result.current.tasks.map(task => task.id)).toEqual(['own-personal', 'course-task', 'project-task'])
  expect(mock.calls).toContain('projects')
  expect(mock.calls).not.toContain('assignment_submissions')
})

it('keeps all RLS-visible student tasks for shared consumers', async () => {
  mock.user = { id: 'viewer', role: 'student' }
  mock.taskRows = [
    { id: 'own-personal', status: 'todo', section_id: null, project_id: null, assigned_to: null, created_by: 'viewer' },
    { id: 'course-task', status: 'todo', section_id: 'section-1', project_id: null, assigned_to: null, created_by: 'teacher' },
    { id: 'owned-project', status: 'todo', section_id: null, project_id: 'project-1', assigned_to: 'student-1', created_by: 'viewer' },
    { id: 'assigned-project', status: 'todo', section_id: null, project_id: 'project-1', assigned_to: 'viewer', created_by: 'leader' },
    { id: 'foreign-project', status: 'todo', section_id: null, project_id: 'project-1', assigned_to: 'student-1', created_by: 'leader' },
  ]
  mock.projectRows = [{ id: 'project-1', section_id: 'section-1', created_by: 'leader' }]

  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.loading).toBe(false))

  expect(result.current.tasks.map(task => task.id)).toEqual([
    'own-personal', 'course-task', 'owned-project', 'assigned-project', 'foreign-project',
  ])
})

it('adds assignee presentation data and distinguishes personal projects', async () => {
  mock.taskRows = [
    { id: 'course-task', status: 'todo', section_id: null, project_id: 'course-project', assigned_to: 'a', created_by: 'student-2' },
    { id: 'personal-project-task', status: 'todo', section_id: null, project_id: 'personal-project', assigned_to: 'a', created_by: 'student-2' },
  ]
  mock.projectRows = [
    { id: 'course-project', section_id: 'section-1', created_by: 'teacher' },
    { id: 'personal-project', section_id: null, created_by: 'a' },
  ]
  mock.profileRows = [{ id: 'a', full_name: 'Alex Student', email: 'alex@example.com', role: 'student' }]

  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.tasks).toHaveLength(2))

  expect(result.current.tasks.find(task => task.id === 'course-task')).toMatchObject({
    assigneeName: 'Alex Student',
    projectSectionId: 'section-1',
    projectCreatedBy: 'teacher',
  })
  expect(result.current.tasks.find(task => task.id === 'personal-project-task')).toMatchObject({
    assigneeName: 'Alex Student',
    projectSectionId: null,
    projectCreatedBy: 'a',
  })
})
