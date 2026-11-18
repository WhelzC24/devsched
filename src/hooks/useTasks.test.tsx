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
  writeError: false,
  offlinePersistenceError: false,
  offlineResources: new Map<string, { value: unknown }>(),
  savedResources: [] as Array<{ accountId: string; resourceKey: string; value: unknown }>,
  atomicWrites: [] as Array<{ accountId: string; resourceKey: string; value: unknown; mutation: Record<string, unknown> }>,
  offlineMutations: [] as Array<Record<string, unknown>>,
  taskRows: [] as Array<Record<string, unknown>>,
  projectRows: [] as Array<{ id: string; section_id: string | null; created_by: string }>,
  profileRows: [] as Array<{ id: string; full_name: string | null; email: string | null; role: string }>,
}))
vi.mock('./useAuth', () => ({ default: () => ({ user: mock.user, loading: false }) }))
vi.mock('./useRealtimeRefresh', () => ({ useRealtimeRefresh: (options: { onRefresh: () => void }) => { mock.refresh = options.onRefresh } }))
vi.mock('../lib/offline/offlineStore', () => ({ offlineStore: {
  transactResourceAndMutations: async (accountId: string, resourceKey: string, apply: (
    cached: unknown, mutations: Record<string, unknown>[], createMutation: (input: Record<string, unknown>) => Record<string, unknown>,
  ) => { value?: unknown; putMutations?: Record<string, unknown>[]; removeMutationIds?: string[]; result: unknown }) => {
    if (mock.offlinePersistenceError) throw new Error('IndexedDB unavailable')
    const cached = mock.offlineResources.get(`${accountId}:${resourceKey}`)?.value
    const change = apply(cached, mock.offlineMutations.filter(mutation => mutation.accountId === accountId), input => ({
      ...input, state: 'pending', retryCount: 0, createdAt: Date.now(), updatedAt: Date.now(), queueOrder: mock.offlineMutations.length,
    }))
    if (change.value !== undefined) mock.offlineResources.set(`${accountId}:${resourceKey}`, { value: change.value })
    mock.offlineMutations = mock.offlineMutations.filter(mutation => !change.removeMutationIds?.includes(mutation.id as string))
    for (const mutation of change.putMutations ?? []) {
      mock.offlineMutations = mock.offlineMutations.filter(existing => existing.id !== mutation.id)
      mock.offlineMutations.push(mutation)
      mock.atomicWrites.push({ accountId, resourceKey, value: change.value, mutation })
    }
    return change.result
  },
  getAccountWriteGeneration: () => 0,
  assertAccountWriteGeneration: () => {},
  loadResource: async (accountId: string, resourceKey: string) => mock.offlineResources.get(`${accountId}:${resourceKey}`),
  saveResource: async (accountId: string, resourceKey: string, value: unknown) => {
    const resource = { accountId, resourceKey, value }
    mock.offlineResources.set(`${accountId}:${resourceKey}`, resource)
    mock.savedResources.push(resource)
    return resource
  },
  saveResourceWithMutations: async (accountId: string, resourceKey: string, value: unknown, apply: (value: unknown, mutations: Record<string, unknown>[], cached?: unknown) => unknown) => {
    const cached = mock.offlineResources.get(`${accountId}:${resourceKey}`)?.value
    const resource = { accountId, resourceKey, value: apply(value, mock.offlineMutations, cached) }
    mock.offlineResources.set(`${accountId}:${resourceKey}`, resource)
    mock.savedResources.push(resource)
    return resource
  },
  saveResourceAndEnqueueMutation: async (accountId: string, resourceKey: string, value: unknown, mutation: Record<string, unknown>, mergeCached?: (cached: unknown) => unknown) => {
    if (mock.offlinePersistenceError) throw new Error('IndexedDB unavailable')
    const cached = mock.offlineResources.get(`${accountId}:${resourceKey}`)?.value
    const resource = { accountId, resourceKey, value: cached && mergeCached ? mergeCached(cached) : value }
    const stored = { ...mutation, state: 'pending', retryCount: 0, createdAt: Date.now(), updatedAt: Date.now(), queueOrder: mock.offlineMutations.length }
    mock.offlineResources.set(`${accountId}:${resourceKey}`, resource)
    mock.atomicWrites.push({ accountId, resourceKey, value, mutation: stored })
    mock.offlineMutations.push(stored)
    return stored
  },
  enqueueMutation: async (_accountId: string, mutation: Record<string, unknown>) => {
    const stored = { ...mutation, state: 'pending', retryCount: 0, createdAt: Date.now(), updatedAt: Date.now(), queueOrder: mock.offlineMutations.length }
    mock.offlineMutations.push(stored)
    return stored
  },
  listMutations: async (_accountId: string, state?: string) => state ? mock.offlineMutations.filter(mutation => mutation.state === state) : mock.offlineMutations,
  updateMutation: async (_accountId: string, id: string, update: Record<string, unknown>) => {
    const mutation = mock.offlineMutations.find(candidate => candidate.id === id)
    if (mutation) Object.assign(mutation, update)
    return mutation
  },
  removeMutation: async (_accountId: string, id: string) => {
    mock.offlineMutations = mock.offlineMutations.filter(mutation => mutation.id !== id)
  },
} }))
vi.mock('../lib/supabase', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: mock.user.id } } } }) }, rpc: async () => ({ data: mock.profileRows, error: null }), from: (table: string) => {
  mock.calls.push(table)
  const builder = {
    select: () => builder, order: () => builder, in: () => builder,
    insert: () => { mock.created = true; return builder },
    update: () => builder,
    delete: () => builder,
    single: async () => mock.writeError
      ? ({ data: null, error: new TypeError('Failed to fetch') })
      : ({ data: { id: 'personal', title: 'New task', status: 'todo', section_id: null, project_id: null, created_by: mock.user.id }, error: null }),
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
import useTasks, { type Task } from './useTasks'
beforeEach(() => {
  mock.user = { id: 'a', role: 'student' }
  mock.failed = false
  mock.submission = 'graded'
  mock.calls = []
  mock.deferTasks = false
  mock.created = false
  mock.writeError = false
  mock.offlinePersistenceError = false
  mock.offlineResources.clear()
  mock.savedResources = []
  mock.atomicWrites = []
  mock.offlineMutations = []
  mock.taskRows = [{ id: 'assignment', status: 'todo', section_id: 'course', project_id: null, assigned_to: null }]
  mock.projectRows = []
  mock.profileRows = []
})
afterEach(() => {
  cleanup()
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
})

it('finishes loading when a task is created before the initial list arrives', async () => {
  mock.deferTasks = true
  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(mock.calls).toContain('tasks'))
  await act(async () => { await result.current.createTask('New task'); mock.releaseTasks() })
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.tasks.filter(t => t.title === 'New task')).toHaveLength(1)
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

it('keeps a cached task snapshot visible when the refreshed request fails', async () => {
  mock.failed = true
  mock.offlineResources.set('a:tasks:all:student', {
    value: {
      tasks: [{ id: 'cached', status: 'todo', section_id: null, project_id: null, assigned_to: null, created_by: 'a' }],
      submissions: {},
    },
  })

  const { result } = renderHook(() => useTasks())

  await waitFor(() => expect(result.current.tasks.map(task => task.id)).toEqual(['cached']))
  expect(result.current.error).toBe('Submission unavailable')
})

it('keeps a local draft visible after a successful server refresh without queueing it', async () => {
  mock.taskRows = []
  mock.offlineResources.set('a:tasks:all:student', {
    value: {
      tasks: [{ id: 'local-draft', title: 'Saved copy', status: 'todo', priority: 'medium', section_id: null, project_id: null, assigned_to: null, created_by: 'a', offlineMutationState: 'draft' }],
      submissions: {},
    },
  })

  const { result } = renderHook(() => useTasks(undefined, { includeLocalDrafts: true }))

  await waitFor(() => expect(result.current.tasks).toMatchObject([{ id: 'local-draft', offlineMutationState: 'draft' }]))
  await act(async () => mock.refresh())
  expect(result.current.tasks).toMatchObject([{ id: 'local-draft', offlineMutationState: 'draft' }])
  expect(mock.offlineMutations).toEqual([])
})

it('shows queued project edits and creates in the shared task views', async () => {
  mock.taskRows = [{
    id: 'project-task-1', project_id: 'project-1', title: 'Server title', status: 'todo', priority: 'medium',
    section_id: null, assigned_to: 'a', created_by: 'a', updated_at: 'server-revision',
  }]
  mock.projectRows = [{ id: 'project-1', section_id: 'course-1', created_by: 'a' }]
  mock.offlineMutations = [
    { kind: 'project-task', operation: 'update', resourceId: 'project-task-1', resourceKey: 'project-workspace:project-1',
      payload: { projectId: 'project-1', updates: { title: 'Saved offline' } }, state: 'pending', createdAt: Date.now() },
    { kind: 'project-task', operation: 'create', resourceId: 'project-task-2', resourceKey: 'project-workspace:project-1',
      payload: { projectId: 'project-1', task: { id: 'project-task-2', title: 'Created offline', description: null,
        status: 'todo', priority: 'high', due_date: null, assigned_to: 'a', created_by: 'a', updated_at: 'local-revision' } },
      state: 'pending', createdAt: Date.now() },
  ]

  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.loading).toBe(false))

  expect(result.current.tasks).toMatchObject([
    { id: 'project-task-2', project_id: 'project-1', title: 'Created offline', offlineMutationState: 'pending' },
    { id: 'project-task-1', title: 'Saved offline', offlineMutationState: 'pending' },
  ])
})

it('shows a newly queued project task in the shared board while fully offline', async () => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  mock.taskRows = []
  mock.offlineMutations = [{
    kind: 'project-task', operation: 'create', resourceId: 'offline-project-task',
    resourceKey: 'project-workspace:project-1', state: 'pending', createdAt: Date.now(),
    payload: { projectId: 'project-1', task: { id: 'offline-project-task', title: 'Created in workspace',
      description: null, status: 'todo', priority: 'high', due_date: null, assigned_to: 'a',
      created_by: 'a', updated_at: 'local-revision' } },
  }]

  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.loading).toBe(false))

  expect(result.current.tasks).toMatchObject([{
    id: 'offline-project-task', project_id: 'project-1', title: 'Created in workspace', offlineMutationState: 'pending',
  }])
})

it('keeps local drafts off other task views', async () => {
  mock.taskRows = []
  mock.offlineResources.set('a:tasks:all:student', {
    value: {
      tasks: [{ id: 'local-draft', title: 'Saved copy', status: 'todo', priority: 'medium', section_id: null, project_id: null, assigned_to: null, created_by: 'a', offlineMutationState: 'draft' }],
      submissions: {},
    },
  })

  const { result } = renderHook(() => useTasks())

  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.tasks).toEqual([])
})

it('replaces a cached task snapshot with a fresh response', async () => {
  mock.offlineResources.set('a:tasks:all:student', {
    value: {
      tasks: [{ id: 'cached', status: 'todo', section_id: null, project_id: null, assigned_to: null, created_by: 'a' }],
      submissions: {},
    },
  })
  mock.taskRows = [{ id: 'fresh', status: 'todo', section_id: null, project_id: null, assigned_to: null, created_by: 'a' }]

  const { result } = renderHook(() => useTasks())

  await waitFor(() => expect(result.current.tasks.map(task => task.id)).toEqual(['fresh']))
  expect(mock.savedResources).toContainEqual({
    accountId: 'a',
    resourceKey: 'tasks:all:student',
    value: expect.objectContaining({ tasks: expect.arrayContaining([expect.objectContaining({ id: 'fresh' })]) }),
  })
})

it('keeps the populated task board visible while a background refresh is pending', async () => {
  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.tasks.map(task => task.id)).toEqual(['assignment']))

  mock.deferTasks = true
  let refresh!: Promise<void>
  act(() => { refresh = result.current.refresh() })
  await waitFor(() => expect(mock.deferTasks).toBe(false))

  expect(result.current.loading).toBe(false)
  expect(result.current.tasks.map(task => task.id)).toEqual(['assignment'])
  await act(async () => { mock.releaseTasks(); await refresh })
})

it('does not show a previous account cached tasks after the account changes', async () => {
  mock.failed = true
  mock.offlineResources.set('a:tasks:all:student', {
    value: {
      tasks: [{ id: 'student-a-task', status: 'todo', section_id: null, project_id: null, assigned_to: null, created_by: 'a' }],
      submissions: {},
    },
  })

  const { result, rerender } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.tasks.map(task => task.id)).toEqual(['student-a-task']))

  mock.user = { id: 'b', role: 'student' }
  rerender()

  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.tasks).toEqual([])
})

it('creates a personal task locally when the browser is offline', async () => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  mock.taskRows = []
  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.loading).toBe(false))

  await act(async () => { await result.current.createTask('Queued locally') })

  expect(result.current.tasks).toMatchObject([{ title: 'Queued locally', offlineMutationState: 'pending' }])
  expect(mock.offlineMutations).toContainEqual(expect.objectContaining({ kind: 'personal-task', operation: 'create' }))
  expect(mock.atomicWrites).toContainEqual(expect.objectContaining({
    accountId: 'a',
    resourceKey: 'tasks:all:student',
    value: expect.objectContaining({ tasks: expect.arrayContaining([expect.objectContaining({ title: 'Queued locally' })]) }),
  }))
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
})

it('restores every queued personal create when the cached snapshot contains only the latest one', async () => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  mock.taskRows = []
  const first = { id: 'first', title: 'First offline task', description: null, status: 'todo', priority: 'medium', due_date: null,
    assigned_to: null, created_by: 'a', course: null, section_id: null, project_id: null, created_at: '2026-10-14T00:00:00Z', updated_at: '2026-10-14T00:00:00Z' }
  const second = { ...first, id: 'second', title: 'Second offline task' }
  mock.offlineResources.set('a:tasks:all:student', { value: { tasks: [second], submissions: {} } })
  mock.offlineMutations = [first, second].map((task, index) => ({
    id: `mutation-${index}`, accountId: 'a', kind: 'personal-task', operation: 'create', resourceId: task.id,
    resourceKey: 'tasks:all:student', payload: { task }, state: 'pending', queueOrder: index,
  }))

  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.loading).toBe(false))

  expect(result.current.tasks.map(task => task.title).sort()).toEqual([
    'First offline task', 'Second offline task',
  ])
})

it('persists an online personal task as one client command before attempting sync', async () => {
  mock.taskRows = []
  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.loading).toBe(false))

  const created = { task: undefined as Task | undefined }
  await act(async () => { created.task = await result.current.createTask('Durable online task') })

  expect(created.task?.offlineMutationState).toBe('pending')
  expect(mock.offlineMutations).toContainEqual(expect.objectContaining({
    kind: 'personal-task',
    operation: 'create',
    resourceId: created.task?.id,
  }))
  expect(mock.atomicWrites).toHaveLength(1)
  expect(mock.created).toBe(false)
})

it('falls back to the online task write when durable local storage is unavailable', async () => {
  mock.taskRows = []
  mock.offlinePersistenceError = true
  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.loading).toBe(false))

  const created = { task: undefined as Task | undefined }
  await act(async () => { created.task = await result.current.createTask('Save online') })

  expect(mock.created).toBe(true)
  expect(created.task).toMatchObject({ id: 'personal' })
  expect(created.task?.offlineMutationState).toBeUndefined()
})

it('queues a personal task update after a transient online write failure', async () => {
  mock.taskRows = [{ id: 'personal', title: 'Before', status: 'todo', priority: 'medium', section_id: null, project_id: null, assigned_to: null, created_by: 'a' }]
  mock.writeError = true
  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.tasks[0]?.id).toBe('personal'))

  await act(async () => { await result.current.updateTask('personal', { title: 'Saved locally' }) })

  expect(result.current.tasks).toMatchObject([{ id: 'personal', title: 'Saved locally', offlineMutationState: 'pending' }])
  expect(mock.offlineMutations).toContainEqual(expect.objectContaining({ kind: 'personal-task', operation: 'update' }))

  await act(async () => { mock.refresh() })

  expect(result.current.tasks).toMatchObject([{ id: 'personal', title: 'Saved locally', offlineMutationState: 'pending' }])
})

it('restores a rejected personal-task delete with an attention marker', async () => {
  mock.taskRows = [{ id: 'personal', title: 'Keep me', status: 'todo', priority: 'medium', section_id: null, project_id: null, assigned_to: null, created_by: 'a' }]
  const { result } = renderHook(() => useTasks())
  await waitFor(() => expect(result.current.tasks[0]?.id).toBe('personal'))

  await act(async () => { await result.current.deleteTask('personal') })
  expect(result.current.tasks).toEqual([])

  mock.offlineMutations[0].state = 'needs-attention'
  await act(async () => { mock.refresh() })

  await waitFor(() => expect(result.current.tasks).toMatchObject([
    { id: 'personal', title: 'Keep me', offlineMutationState: 'needs-attention' },
  ]))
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

it('adds assignee names and course scope to project tasks', async () => {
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
  })
  expect(result.current.tasks.find(task => task.id === 'personal-project-task')).toMatchObject({
    assigneeName: 'Alex Student',
    projectSectionId: null,
  })
})
