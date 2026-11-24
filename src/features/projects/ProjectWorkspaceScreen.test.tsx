// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { offlineStore } from '../../lib/offline/offlineStore'

const mock = vi.hoisted(() => ({
  user: { id: 'teacher', role: 'instructor' },
  project: {} as Record<string, unknown>,
  rows: {} as Record<string, unknown[]>,
  profiles: new Map<string, Record<string, unknown>>(),
  inserts: [] as Array<{ table: string; value: unknown }>,
  updates: [] as Array<{ table: string; value: unknown }>,
  updateOptions: [] as Array<{ table: string; options: unknown }>,
  filters: [] as Array<{ table: string; column: string; value: unknown }>,
  updateCount: 1,
  projectLoad: null as Promise<{ data: Record<string, unknown> | null; error: unknown }> | null,
  isOnline: true,
  toastError: vi.fn(),
  refresh: null as null | (() => Promise<void>),
  rpc: vi.fn(),
}))

vi.mock('../chat/ChatWorkspace', () => ({ ChatWorkspace: ({ scope }: { scope: { kind: string; id: string } }) => <div><h2>{scope.kind === 'course' ? 'Course chat' : 'Group chat'}</h2><textarea aria-label="Chat draft" /></div> }))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: mock.user }) }))
vi.mock('../../hooks/useOnlineStatus', () => ({ default: () => mock.isOnline }))
vi.mock('../../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: (options: { onRefresh: () => Promise<void> }) => { mock.refresh = options.onRefresh } }))
vi.mock('../../lib/profilePii', () => ({ getProfiles: async () => mock.profiles }))
vi.mock('sonner', () => ({ toast: { error: mock.toastError, success: vi.fn() } }))
vi.mock('../../lib/supabase', () => ({ supabase: { rpc: mock.rpc, from: (table: string) => {
  let head = false
  let status = 'open'
  const builder = {
    select: (_fields?: string, options?: { head?: boolean }) => { head = Boolean(options?.head); return builder },
    eq: (column: string, value: unknown) => {
      mock.filters.push({ table, column, value })
      if (column === 'status') status = String(value)
      return builder
    },
    not: () => builder,
    order: () => builder,
    limit: () => builder,
    insert: async (value: unknown) => { mock.inserts.push({ table, value }); return { error: null } },
    update: (value: unknown, options?: unknown) => {
      mock.updates.push({ table, value })
      mock.updateOptions.push({ table, options })
      return builder
    },
    delete: () => builder,
    single: () => table === 'projects'
      ? mock.projectLoad ?? Promise.resolve({ data: mock.project, error: null })
      : Promise.resolve({ data: { id: 'changed' }, error: null }),
    maybeSingle: () => Promise.resolve({ data: mock.updateCount === 1 ? { id: 'changed' } : null, error: null }),
    then: (resolve: (value: unknown) => void) => resolve({ data: mock.rows[table] ?? [], error: null, count: head ? (mock.rows.tasks ?? []).filter(task => status === 'open' ? !['completed', 'cancelled'].includes(String((task as { status: string }).status)) : (task as { status: string }).status === status).length : mock.updateCount }),
  }
  return builder
} } }))

import ProjectWorkspace from './ProjectWorkspaceScreen'

HTMLDialogElement.prototype.showModal = function () { this.open = true }
HTMLDialogElement.prototype.close = function () { this.open = false }

function profile(id: string, name: string, role: string) {
  return { id, full_name: name, email: `${id}@example.com`, role, avatar_url: null }
}

function workspaceTree(url = '/projects/project-1?section=board') {
  return <MemoryRouter initialEntries={[url]}><Routes><Route path="/projects/:projectId" element={<ProjectWorkspace />} /></Routes></MemoryRouter>
}

function renderWorkspace(url?: string) {
  return render(workspaceTree(url))
}

it('keeps a confirmed review over a late older snapshot and allows a newer unsubmit to reopen it', async () => {
  mock.project = { ...mock.project, submission_state: 'submitted', submission_revision: 1, submitted_by: 'leader', submitted_at: '2026-11-02T08:00:00Z' }
  mock.rpc.mockImplementation(async (name: string) => name === 'review_course_project' ? { data: { project_id: 'project-1', submission_state: 'submitted', submission_revision: 2, submitted_by: 'leader', submitted_at: '2026-11-02T08:00:00Z', review_outcome: 'accepted', review_revision: 2, review_feedback: 'Accepted work', reviewed_by: 'teacher', reviewed_at: '2026-11-02T09:00:00Z', replayed: false, outcome: { id: 'review-1', applied_revision: 2 } }, error: null } : { data: null, error: null })
  renderWorkspace('/projects/project-1?section=overview')
  fireEvent.click(await screen.findByRole('button', { name: 'Accept project' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save acceptance' }))
  await screen.findByText('Accepted by course staff')
  await waitFor(async () => expect((await offlineStore.loadResource<{ project: { review_revision: number } }>('teacher', 'project-workspace:project-1'))?.value.project.review_revision).toBe(2))
  mock.project = { ...mock.project, submission_state: 'in_progress', submission_revision: 3, review_outcome: 'accepted', review_revision: 2 }
  await act(async () => mock.refresh?.())
  await screen.findByText('Not submitted for review')
  expect(screen.queryByText('Accepted by course staff')).toBeNull()
})

it('updates submission controls through realtime and freezes task controls while retaining comments', async () => {
  mock.user = { id: 'leader', role: 'student' }
  renderWorkspace()
  await screen.findByRole('button', { name: 'Add Task' })
  expect(await screen.findByRole('button', { name: 'Submit Project' })).toBeTruthy()
  mock.project = { ...mock.project, submission_state: 'submitted', submission_revision: 1, submitted_by: 'leader', submitted_at: '2026-10-25T08:00:00Z' }
  mock.rows.project_submission_events = [{ id: 'submission-event', project_id: 'project-1', action: 'submit', actor_id: 'leader', created_at: '2026-10-25T08:00:00Z', submission_revision: 1 }]
  await act(async () => { await mock.refresh!() })
  expect(screen.getByRole('button', { name: 'Unsubmit Project' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Add Task' })).toBeNull()
  expect(screen.queryByRole('button', { name: /^Edit task:/ })).toBeNull()
  expect(screen.queryByRole('combobox', { name: /^Status for / })).toBeNull()
  expect(screen.getByText('Submission history')).toBeTruthy()
  fireEvent.click(screen.getByRole('link', { name: /^Comments/ }))
  expect(screen.getByRole('textbox', { name: 'Project comment' })).toBeTruthy()
})

it('shows submitted state to an instructor without offering student transition actions', async () => {
  mock.project = { ...mock.project, submission_state: 'submitted', submission_revision: 1, submitted_by: 'leader', submitted_at: '2026-10-25T08:00:00Z' }
  renderWorkspace()
  await screen.findByRole('heading', { name: 'Capstone' })
  expect(screen.getByText(/^Submitted by/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Submit Project' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Unsubmit Project' })).toBeNull()
})
it('retains an open edit draft but disables saving while another session submits', async () => {
  mock.user = { id: 'leader', role: 'student' }
  renderWorkspace()
  await screen.findByRole('heading', { name: 'Capstone' })
  fireEvent.click(within(screen.getByRole('article', { name: 'Leader task' })).getByRole('button', { name: 'Edit task: Leader task' }))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Preserve this edit draft' } })
  mock.project = { ...mock.project, submission_state: 'submitted', submission_revision: 1 }
  await act(async () => { await mock.refresh!() })
  expect((screen.getByRole('button', { name: 'Save task' }) as HTMLButtonElement).disabled).toBe(true)
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Preserve this edit draft')
  mock.project = { ...mock.project, submission_state: 'in_progress', submission_revision: 2 }
  await act(async () => { await mock.refresh!() })
  expect((screen.getByRole('button', { name: 'Save task' }) as HTMLButtonElement).disabled).toBe(false)
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Preserve this edit draft')
})

it('preserves a confirmed submission when the next refresh falls back to an older saved workspace', async () => {
  mock.user = { id: 'leader', role: 'student' }
  mock.rows.tasks = mock.rows.tasks.map(task => ({ ...(task as object), status: 'completed' }))
  mock.project = { ...mock.project, submission_state: 'in_progress', submission_revision: 0 }
  renderWorkspace()
  const trigger = await screen.findByRole('button', { name: 'Submit Project' })
  await waitFor(() => expect((trigger as HTMLButtonElement).disabled).toBe(false))
  mock.rpc.mockImplementation(async () => {
    const saved = await offlineStore.loadResource<{ tasks: Array<{ id: string; title: string }>; comments: Array<{ id: string; body: string }> }>('leader', 'project-workspace:project-1')
    await offlineStore.saveResource('leader', 'project-workspace:project-1', {
      ...saved!.value,
      tasks: saved!.value.tasks.map(task => ({ ...task, title: 'Latest locally saved task draft' })),
      comments: [{ id: 'local-comment', body: 'Latest locally saved comment draft' }],
    })
    mock.projectLoad = Promise.resolve({ data: null, error: new TypeError('Failed to fetch') })
    return { data: { project_id: 'project-1', submission_state: 'submitted', submission_revision: 1, submitted_by: 'leader', submitted_at: '2026-10-25T08:00:00Z', outcome: { id: 'event', action: 'submit', actor_id: 'leader', submission_revision: 1, created_at: '2026-10-25T08:00:00Z' } }, error: null }
  })
  const cachedRead = vi.spyOn(offlineStore, 'loadResource')
  fireEvent.click(trigger)
  await screen.findByText('2 completed tasks')
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Submit' }))
  // The RPC fixture reads once before writing; wait for the later failed-refresh fallback too.
  await waitFor(() => expect(cachedRead.mock.calls.filter(args => args[0] === 'leader' && args[1] === 'project-workspace:project-1').length).toBeGreaterThanOrEqual(2))
  await act(async () => { await Promise.all(cachedRead.mock.results.map(result => result.value)) })
  expect(screen.getByRole('button', { name: 'Unsubmit Project' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Add Task' })).toBeNull()
  expect((await offlineStore.loadResource<{ project: { submission_state: string; submission_revision: number } }>('leader', 'project-workspace:project-1'))?.value.project).toMatchObject({ submission_state: 'submitted', submission_revision: 1 })
  const saved = await offlineStore.loadResource<{ tasks: Array<{ title: string }>; comments: Array<{ body: string }> }>('leader', 'project-workspace:project-1')
  expect(saved?.value.tasks.every(task => task.title === 'Latest locally saved task draft')).toBe(true)
  expect(saved?.value.comments).toEqual([{ id: 'local-comment', body: 'Latest locally saved comment draft' }])
  cachedRead.mockRestore()
})

it('keeps project task and comment drafts in separate focused sections', async () => {
  mock.user = { id: 'leader', role: 'student' }
  renderWorkspace('/projects/project-1')
  await screen.findByRole('heading', { name: 'Capstone' })
  expect(screen.getByRole('navigation', { name: 'Project sections' })).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Project tasks' })).toBeNull()
  fireEvent.click(screen.getByRole('link', { name: /^Tasks/ }))
  fireEvent.click(await screen.findByRole('button', { name: 'Add Task' }))
  fireEvent.change(screen.getByLabelText('Task title'), { target: { value: 'Keep task draft' } })
  fireEvent.click(screen.getByRole('link', { name: /^Comments/ }))
  fireEvent.change(await screen.findByRole('textbox', { name: 'Project comment' }), { target: { value: 'Keep discussion draft' } })
  expect(screen.queryByRole('button', { name: 'Save Task' })).toBeNull()
  fireEvent.click(screen.getByRole('link', { name: /^Tasks/ }))
  expect((screen.getByLabelText('Task title') as HTMLInputElement).value).toBe('Keep task draft')
  fireEvent.click(screen.getByRole('link', { name: /^Comments/ }))
  expect((screen.getByRole('textbox', { name: 'Project comment' }) as HTMLTextAreaElement).value).toBe('Keep discussion draft')
})

it('opens and focuses a linked task outside the default filter', async () => {
  mock.user = { id: 'member', role: 'student' }
  mock.rows.tasks.push({ id: 'other', title: 'Unassigned task', status: 'todo', priority: 'medium', assigned_to: null, due_date: null })
  function WorkspaceUrl() {
    return <output aria-label="Workspace URL">{useLocation().search}</output>
  }
  render(<MemoryRouter initialEntries={['/projects/project-1?section=comments&task=other']}>
    <Routes><Route path="/projects/:projectId" element={<ProjectWorkspace />} /></Routes>
    <WorkspaceUrl />
  </MemoryRouter>)
  const linkedTask = await screen.findByRole('article', { name: 'Unassigned task' })
  expect(linkedTask.id).toBe('project-task-other')
  expect(document.activeElement).toBe(linkedTask)
  expect(screen.getByRole('link', { name: /^Tasks/ }).getAttribute('aria-current')).toBe('page')
  expect(screen.queryByRole('textbox', { name: 'Project comment' })).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'My tasks' }))
  expect(screen.queryByRole('article', { name: 'Unassigned task' })).toBeNull()
  expect(screen.getByLabelText('Workspace URL').textContent).toBe('?section=board')
  expect(screen.getByRole('link', { name: /^Tasks/ }).getAttribute('aria-current')).toBe('page')
})

it('retains one main landmark when composed within the application shell target', async () => {
  render(<><a href="#main-content">Skip to main content</a><main id="main-content" tabIndex={-1}>{workspaceTree()}</main></>)
  await screen.findByRole('heading', { name: 'Project tasks' })
  expect(screen.getAllByRole('main')).toHaveLength(1)
  expect(screen.getByRole('link', { name: 'Skip to main content' }).getAttribute('href')).toBe(`#${screen.getByRole('main').id}`)
})

beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn()
  for (const accountId of ['teacher', 'leader', 'member', 'admin']) offlineStore.allowAccountWrites(accountId)
  vi.clearAllMocks()
  mock.rpc.mockReset().mockResolvedValue({ error: null })
  mock.inserts = []
  mock.updates = []
  mock.updateOptions = []
  mock.filters = []
  mock.updateCount = 1
  mock.projectLoad = null
  mock.isOnline = true
  mock.user = { id: 'teacher', role: 'instructor' }
  mock.project = {
    id: 'project-1', name: 'Capstone', description: null, status: 'active', due_date: null, archived_at: null,
    project_type: 'group', section_id: 'section-1', created_by: 'teacher',
    course_sections: { id: 'section-1', name: 'Software Engineering', code: 'SE', year_level: '4', section: 'A', instructor_id: 'teacher' },
  }
  mock.rows = {
    project_members: [
      { id: 'bad', project_id: 'project-1', user_id: 'teacher', role: 'owner', joined_at: '' },
      { id: 'leader-row', project_id: 'project-1', user_id: 'leader', role: 'manager', joined_at: '' },
      { id: 'member-row', project_id: 'project-1', user_id: 'member', role: 'member', joined_at: '' },
    ],
    tasks: [
      { id: 'owned', title: 'Leader task', description: null, status: 'todo', priority: 'medium', due_date: null, assigned_to: 'member', created_by: 'leader', updated_at: '' },
      { id: 'historical', title: 'Historical instructor task', description: null, status: 'todo', priority: 'medium', due_date: null, assigned_to: 'member', created_by: 'teacher', updated_at: '' },
    ],
    project_comments: [], project_activity: [], project_leader_transfer_requests: [],
  }
  mock.profiles = new Map([
    ['teacher', profile('teacher', 'Teacher', 'instructor')],
    ['leader', profile('leader', 'Student Leader', 'student')],
    ['member', profile('member', 'Student Member', 'student')],
  ])
})
afterEach(async () => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  cleanup()
  await Promise.all(['teacher', 'leader', 'member', 'admin'].map(accountId => offlineStore.purgeAccount(accountId)))
})

it('gives a responsible instructor view-only oversight and comments', async () => {
  renderWorkspace()
  expect(await screen.findByRole('heading', { name: 'Project tasks' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Add Task' })).toBeNull()
  expect(screen.queryByRole('button', { name: /group leader/i })).toBeNull()
  expect(screen.queryByRole('button', { name: /invite/i })).toBeNull()
  expect(screen.queryByRole('button', { name: /archive project/i })).toBeNull()
  expect(screen.queryByRole('button', { name: /delete project/i })).toBeNull()
  expect(screen.queryByRole('combobox', { name: /^Status for / })).toBeNull()
  expect(screen.getByText('Instructor: Teacher')).toBeTruthy()
  fireEvent.click(screen.getByRole('link', { name: /^Comments/ }))
  expect(screen.getByRole('textbox', { name: 'Project comment' }).hasAttribute('disabled')).toBe(false)
})

it('lets a student leader create, edit, assign to students, and request transfer', async () => {
  mock.user = { id: 'leader', role: 'student' }
  renderWorkspace()
  fireEvent.click(await screen.findByRole('button', { name: 'Add Task' }))
  const assignee = screen.getByLabelText('Assignee')
  expect(within(assignee).getAllByRole('option').map(option => option.textContent)).toEqual(['Unassigned', 'Student Leader', 'Student Member'])
  expect(screen.getByRole('button', { name: 'Edit task: Leader task' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Edit task: Historical instructor task' })).toBeNull()
  expect(screen.queryByRole('button', { name: /invite/i })).toBeNull()
  expect(screen.getByRole('combobox', { name: 'Status for Leader task' })).toBeTruthy()
  expect(screen.queryByRole('combobox', { name: 'Status for Historical instructor task' })).toBeNull()
  fireEvent.click(screen.getByRole('link', { name: /^Members/ }))
  expect(screen.getByRole('button', { name: 'Request Transfer' })).toBeTruthy()
})

it('lets a standalone group leader add a student member', async () => {
  mock.user = { id: 'leader', role: 'student' }
  mock.project = { ...mock.project, section_id: null, created_by: 'leader', course_sections: null }
  mock.rows.profiles = [{ id: 'outsider', role: 'student' }]
  mock.profiles.set('outsider', profile('outsider', 'Available Student', 'student'))

  renderWorkspace()
  fireEvent.click(await screen.findByRole('link', { name: /^Members/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Invite' }))
  fireEvent.change(screen.getByLabelText('Student to invite'), { target: { value: 'outsider' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add Member' }))

  await waitFor(() => expect(mock.inserts).toContainEqual({
    table: 'project_members',
    value: { project_id: 'project-1', user_id: 'outsider', role: 'member' },
  }))
})

it('lets an administrator repair standalone project lifecycle', async () => {
  mock.user = { id: 'admin', role: 'admin' }
  mock.project = { ...mock.project, section_id: null, created_by: 'leader', course_sections: null }

  renderWorkspace()

  expect(await screen.findByRole('button', { name: 'Archive Project' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Delete Project' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Add Task' })).toBeNull()
})

it('lets a regular member move only their assigned tasks without creation controls', async () => {
  mock.user = { id: 'member', role: 'student' }
  renderWorkspace()
  await screen.findByRole('heading', { name: 'Project tasks' })
  expect(screen.queryByRole('button', { name: 'Add Task' })).toBeNull()
  expect(screen.getByRole('combobox', { name: 'Status for Leader task' })).toBeTruthy()
  expect(screen.getByRole('combobox', { name: 'Status for Historical instructor task' })).toBeTruthy()
})


it('defaults a student member to their tasks and filters open work by deadlines', async () => {
  mock.user = { id: 'member', role: 'student' }
  vi.setSystemTime(new Date('2026-11-23T04:00:00Z'))
  mock.rows.tasks.push(
    { id: 'soon', title: 'Upcoming task', assigned_to: null, status: 'in_progress', priority: 'medium', due_date: '2026-11-24' },
    { id: 'late', title: 'Overdue task', assigned_to: null, status: 'todo', priority: 'medium', due_date: '2026-11-22' },
    { id: 'done', title: 'Finished task', assigned_to: null, status: 'completed', priority: 'medium', due_date: '2026-11-22' },
  )
  renderWorkspace()

  expect((await screen.findByRole('button', { name: 'My tasks' })).getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByRole('article', { name: 'Leader task' })).toBeTruthy()
  expect(screen.queryByRole('article', { name: 'Upcoming task' })).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Due soon' }))
  expect(screen.getByRole('article', { name: 'Upcoming task' })).toBeTruthy()
  expect(screen.queryByRole('article', { name: 'Overdue task' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Overdue' }))
  expect(screen.getByRole('article', { name: 'Overdue task' })).toBeTruthy()
  expect(screen.queryByRole('article', { name: 'Finished task' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'All tasks' }))
  expect(screen.getAllByRole('article')).toHaveLength(5)
  expect(screen.queryByRole('combobox', { name: 'Status for Upcoming task' })).toBeNull()
})

it('lets the assignee start, finish and reopen their task without submitting the project', async () => {
  mock.user = { id: 'member', role: 'student' }
  mock.isOnline = false
  renderWorkspace()

  fireEvent.click(await screen.findByRole('button', { name: 'Start task: Leader task' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Mark done: Leader task' }))
  await waitFor(() => expect((screen.getByRole('combobox', { name: 'Status for Leader task' }) as HTMLSelectElement).value).toBe('completed'))
  const statusPicker = screen.getByRole('combobox', { name: 'Status for Leader task' })
  statusPicker.focus()
  fireEvent.change(statusPicker, { target: { value: 'under_review' } })
  await waitFor(() => {
    expect(statusPicker).toHaveProperty('value', 'under_review')
    expect(document.activeElement).toBe(statusPicker)
  })
  expect(mock.rpc).not.toHaveBeenCalled()
})

it('shows upcoming deadlines and unassigned open work in the instructor overview', async () => {
  vi.setSystemTime(new Date('2026-11-23T04:00:00Z'))
  mock.project.due_date = '2026-11-28'
  mock.rows.tasks = [
    { id: 'next', title: 'Finalize notes', assigned_to: null, status: 'todo', priority: 'medium', due_date: '2026-11-24' },
    { id: 'late', title: 'Late work', assigned_to: null, status: 'in_progress', priority: 'medium', due_date: '2026-11-22' },
    { id: 'closed', title: 'Finished work', assigned_to: null, status: 'completed', priority: 'medium', due_date: '2026-11-22' },
  ]
  renderWorkspace('/projects/project-1')

  const overview = await screen.findByRole('region', { name: 'Project overview' })
  expect(within(overview).getByText('Finalize notes')).toBeTruthy()
  expect(within(overview).getByText('Overdue').nextElementSibling?.textContent).toBe('1')
  expect(within(overview).getByText('Unassigned').nextElementSibling?.textContent).toBe('2')
  expect(within(overview).getByText('Completed').nextElementSibling?.textContent).toBe('1')
})

it('omits the project deadline from upcoming work after submission', async () => {
  vi.setSystemTime(new Date('2026-11-23T04:00:00Z'))
  mock.project.due_date = '2026-11-28'
  mock.project.submission_state = 'submitted'
  mock.rows.tasks = []
  renderWorkspace('/projects/project-1')

  const overview = await screen.findByRole('region', { name: 'Project overview' })
  expect(within(overview).getByText('No upcoming deadlines')).toBeTruthy()
})

it('saves supported project workspace writes locally while offline', async () => {
  mock.user = { id: 'leader', role: 'student' }
  mock.isOnline = false
  renderWorkspace()

  expect(await screen.findByText(/Project task and comment changes will be saved locally/)).toBeTruthy()
  expect((screen.getByRole('button', { name: 'Add Task' }) as HTMLButtonElement).disabled).toBe(false)
  expect(screen.getByRole('combobox', { name: 'Status for Leader task' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Start task: Leader task' }))
  await waitFor(() => expect(offlineStore.listMutations('leader')).resolves.toMatchObject([{ kind: 'project-task', operation: 'status' }]))
  expect(mock.updates).toEqual([])
})

it('limits an individual owner assignee choices to the owner and hides transfer', async () => {
  mock.user = { id: 'leader', role: 'student' }
  mock.project = { ...mock.project, project_type: 'individual', section_id: null, created_by: 'leader', course_sections: null }
  mock.rows.project_members = [{ id: 'owner', project_id: 'project-1', user_id: 'leader', role: 'owner', joined_at: '' }]
  renderWorkspace()
  fireEvent.click(await screen.findByRole('button', { name: 'Add Task' }))
  expect(within(screen.getByLabelText('Assignee')).getAllByRole('option').map(option => option.textContent)).toEqual(['Unassigned', 'Student Leader'])
  expect(screen.queryByRole('button', { name: 'Request Transfer' })).toBeNull()
})

it('does not queue a duplicate status change when a pending task is filtered out and back in', async () => {
  mock.user = { id: 'leader', role: 'student' }
  mock.isOnline = false
  const save = offlineStore.saveResourceAndEnqueueMutation.bind(offlineStore)
  let resume = () => {}
  const pending = new Promise<void>(resolve => { resume = resolve })
  const saveSpy = vi.spyOn(offlineStore, 'saveResourceAndEnqueueMutation')
    .mockImplementationOnce(async (...args) => {
      await pending
      return save(...args)
    })

  try {
    renderWorkspace()
    fireEvent.click(await screen.findByRole('button', { name: 'Start task: Leader task' }))
    await waitFor(() => expect(saveSpy).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('button', { name: 'Overdue' }))
    expect(screen.queryByRole('article', { name: 'Leader task' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'All tasks' }))
    const start = screen.getByRole('button', { name: 'Start task: Leader task' })
    expect(start.getAttribute('aria-disabled')).toBe('true')
    expect(screen.getByRole('combobox', { name: 'Status for Leader task' })).toHaveProperty('disabled', true)
    fireEvent.click(start)
    expect(saveSpy).toHaveBeenCalledTimes(1)
  } finally {
    resume()
  }
  await waitFor(() => expect(offlineStore.listMutations('leader')).resolves.toHaveLength(1))
})

it('persists permitted task moves and edits through the offline queue', async () => {
  mock.user = { id: 'leader', role: 'student' }
  renderWorkspace()

  fireEvent.click(await screen.findByRole('button', { name: 'Start task: Leader task' }))
  await waitFor(() => expect(offlineStore.listMutations('leader')).resolves.toMatchObject([{ kind: 'project-task', operation: 'status' }]))
  await new Promise(resolve => setTimeout(resolve, 25))
  expect(mock.toastError).not.toHaveBeenCalled()

  fireEvent.click(screen.getByRole('button', { name: 'Edit task: Leader task' }))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Renamed leader task' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save task' }))
  await waitFor(() => expect(offlineStore.listMutations('leader')).resolves.toMatchObject([
    { kind: 'project-task', operation: 'status' },
    { kind: 'project-task', operation: 'update', payload: expect.objectContaining({ updates: expect.objectContaining({ title: 'Renamed leader task' }) }) },
  ]))
  await new Promise(resolve => setTimeout(resolve, 25))
  expect(mock.updates).toEqual([])
  expect(mock.toastError).not.toHaveBeenCalled()
})

it('falls back to the server when online project persistence cannot use IndexedDB', async () => {
  mock.user = { id: 'leader', role: 'student' }
  vi.spyOn(offlineStore, 'saveResourceAndEnqueueMutation').mockRejectedValueOnce(new DOMException('Storage is unavailable', 'QuotaExceededError'))
  renderWorkspace()

  fireEvent.click(await screen.findByRole('button', { name: 'Add Task' }))
  fireEvent.change(screen.getByLabelText('Task title'), { target: { value: 'Server fallback task' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save Task' }))

  await waitFor(() => expect(mock.inserts).toContainEqual({
    table: 'tasks',
    value: expect.objectContaining({ project_id: 'project-1', created_by: 'leader', title: 'Server fallback task' }),
  }))
  expect(mock.toastError).not.toHaveBeenCalled()
})

it('does not restore cached workspace data after project access is revoked', async () => {
  const firstView = renderWorkspace()
  expect(await screen.findByText('Capstone')).toBeTruthy()
  await waitFor(async () => expect(await offlineStore.loadResource('teacher', 'project-workspace:project-1')).toBeDefined())
  firstView.unmount()

  mock.projectLoad = Promise.resolve({
    data: null,
    error: { code: 'PGRST116', status: 406, message: 'The result contains 0 rows' },
  })
  renderWorkspace()

  await waitFor(() => expect(mock.toastError).toHaveBeenCalledWith(
    'Project workspace failed to load',
    expect.objectContaining({ description: 'This project is no longer available.' }),
  ))
  expect(screen.queryByText('Capstone')).toBeNull()
  await expect(offlineStore.loadResource('teacher', 'project-workspace:project-1')).resolves.toBeUndefined()
})

it('restores cached workspace data after a transient project load failure', async () => {
  const firstView = renderWorkspace()
  expect(await screen.findByText('Capstone')).toBeTruthy()
  await waitFor(async () => expect(await offlineStore.loadResource('teacher', 'project-workspace:project-1')).toBeDefined())
  firstView.unmount()

  mock.projectLoad = Promise.resolve({
    data: null,
    error: { code: '', status: 0, message: 'TypeError: Failed to fetch' },
  })
  renderWorkspace()

  expect(await screen.findByText('Capstone')).toBeTruthy()
  expect(mock.toastError).not.toHaveBeenCalled()
})

it('keeps the cached workspace during a temporary server outage', async () => {
  const firstView = renderWorkspace()
  expect(await screen.findByText('Capstone')).toBeTruthy()
  await waitFor(async () => expect(await offlineStore.loadResource('teacher', 'project-workspace:project-1')).toBeDefined())
  firstView.unmount()

  mock.projectLoad = Promise.resolve({
    data: null,
    error: { code: 'XX000', message: 'Database unavailable' },
    status: 503,
  })
  renderWorkspace()

  expect(await screen.findByText('Capstone')).toBeTruthy()
  expect(mock.toastError).not.toHaveBeenCalled()
  await expect(offlineStore.loadResource('teacher', 'project-workspace:project-1')).resolves.toBeDefined()
})

it('keeps the task revision predicate when an online status fallback bypasses IndexedDB', async () => {
  mock.user = { id: 'leader', role: 'student' }
  mock.rows.tasks = (mock.rows.tasks as Array<Record<string, unknown>>).map(task => task.id === 'owned'
    ? { ...task, updated_at: '2026-10-11T00:00:00.000Z' }
    : task)
  vi.spyOn(offlineStore, 'saveResourceAndEnqueueMutation').mockRejectedValueOnce(new DOMException('Storage is unavailable', 'QuotaExceededError'))
  renderWorkspace()

  fireEvent.click(await screen.findByRole('button', { name: 'Start task: Leader task' }))

  await waitFor(() => expect(mock.filters).toContainEqual({
    table: 'tasks', column: 'updated_at', value: '2026-10-11T00:00:00.000Z',
  }))
})

it('does not restore a signed-out account cache after its workspace unmounts', async () => {
  let releaseProject: ((result: { data: Record<string, unknown>; error: null }) => void) | undefined
  mock.projectLoad = new Promise(resolve => { releaseProject = resolve })
  const saveResource = vi.spyOn(offlineStore, 'saveResourceWithMutations')
  const view = renderWorkspace()

  await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
  await act(async () => {
    view.unmount()
    releaseProject?.({ data: mock.project, error: null })
    await new Promise(resolve => setTimeout(resolve, 25))
  })
  expect(saveResource).not.toHaveBeenCalledWith('teacher', 'project-workspace:project-1', expect.anything())
})

it('refreshes an open workspace after resolved offline project changes', async () => {
  renderWorkspace()
  expect(await screen.findByText('Leader task')).toBeTruthy()

  mock.rows.tasks = (mock.rows.tasks as Array<Record<string, unknown>>).map(task => task.id === 'owned'
    ? { ...task, title: 'Refreshed after retry' }
    : task)
  act(() => window.dispatchEvent(new Event('devsched-offline-sync-updated')))
  expect(await screen.findByText('Refreshed after retry')).toBeTruthy()

  mock.rows.tasks = (mock.rows.tasks as Array<Record<string, unknown>>).map(task => task.id === 'owned'
    ? { ...task, title: 'Restored after discard' }
    : task)
  act(() => window.dispatchEvent(new Event('devsched-offline-sync-discarded')))
  expect(await screen.findByText('Restored after discard')).toBeTruthy()
})

it('closes a task editor after saving an optimistic project task edit', async () => {
  mock.user = { id: 'leader', role: 'student' }
  renderWorkspace()

  fireEvent.click(await screen.findByRole('button', { name: 'Edit task: Leader task' }))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Renamed leader task' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save task' }))

  await waitFor(() => expect(screen.queryByRole('button', { name: 'Save task' })).toBeNull())
  await expect(offlineStore.listMutations('leader')).resolves.toMatchObject([
    { kind: 'project-task', operation: 'update' },
  ])
})

it('offers group chat alongside retained project comments', async () => {
  mock.user = { id: 'leader', role: 'student' }
  renderWorkspace()
  await screen.findByRole('heading', { name: 'Capstone' })
  fireEvent.click(screen.getByRole('link', { name: /^Chat/ }))
  expect(await screen.findByRole('heading', { name: 'Group chat' })).toBeTruthy()
  expect(screen.getByRole('link', { name: /^Comments/ })).toBeTruthy()
})
it('does not expose chat for an individual project, including a guessed section URL', async () => {
  mock.user = { id: 'leader', role: 'student' }
  mock.project = { ...mock.project, project_type: 'individual' }
  renderWorkspace('/projects/project-1?section=chat')
  await screen.findByRole('heading', { name: 'Capstone' })
  expect(screen.queryByRole('link', { name: /^Chat/ })).toBeNull()
  expect(screen.queryByRole('heading', { name: 'Group chat' })).toBeNull()
  expect(screen.getByRole('region', { name: 'Project overview' })).toBeTruthy()
})
