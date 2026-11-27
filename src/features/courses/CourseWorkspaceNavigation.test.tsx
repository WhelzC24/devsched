// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({ user: { id: 'student', role: 'student' }, enrollments: [{ id: 'enrollment', student_id: 'student' }], instructionFiles: [] as Array<Record<string, unknown>>, archived: false, refresh: null as null | (() => Promise<void>), create: vi.fn(), projects: [] as Array<{ id: string; name: string; project_type: string; status: string }>,
  read: vi.fn<(resource: string) => void | Promise<void>>(),
}))
vi.mock('../chat/ChatWorkspace', () => ({ ChatWorkspace: ({ scope }: { scope: { kind: string; id: string } }) => <div><h2>{scope.kind === 'course' ? 'Course chat' : 'Group chat'}</h2><textarea aria-label="Chat draft" /></div> }))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: mock.user }) }))
vi.mock('../../hooks/useOnlineStatus', () => ({ default: () => true }))
vi.mock('../../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: (options: { onRefresh: () => Promise<void> }) => { mock.refresh = options.onRefresh } }))
vi.mock('../../lib/profilePii', () => ({ getProfiles: async () => new Map([['student', { full_name: 'Student', email: 'student@example.test' }]]) }))
vi.mock('../../lib/supabase', () => ({ supabase: {
  from: (table: string) => {
    const data = table === 'tasks' ? [{ id: 'assignment-a', title: 'Assignment A', description: 'Instructions', status: 'todo', priority: 'medium', due_date: null, created_by: 'teacher', updated_at: '2026-10-25T00:00:00Z', max_points: 100 }]
      : table === 'enrollments' ? mock.enrollments : table === 'assignment_uploads' ? mock.instructionFiles : table === 'projects' ? mock.projects : []
    const query = { select: () => query, eq: () => query, in: () => query, not: () => query, or: () => query, order: () => query, range: () => query,
      maybeSingle: async () => ({ data: { id: 'section', name: 'Course', code: 'QA', instructor_id: 'teacher', archived_at: mock.archived ? '2026-10-26' : null }, error: null }),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve(mock.read(table)).then(() => resolve({ data, error: null })) }
    return query
  },
  rpc: async (name: string, args: unknown) => {
    if (name === 'create_course_projects_once') return mock.create(args)
    await mock.read(name)
    return { data: 'ABCDEF', error: null }
  },
} }))
import CourseWorkspace from './CourseWorkspaceScreen'

function HistoryControls() {
  const location = useLocation()
  const navigate = useNavigate()
  return <><output aria-label="Current course URL">{location.pathname}{location.search}{location.hash}</output><button onClick={() => navigate(-1)}>History back</button><button onClick={() => navigate(1)}>History forward</button></>
}
function show(url = '/courses/section') {
  return render(<MemoryRouter initialEntries={[url]}><HistoryControls /><Routes><Route path="/courses/:courseId" element={<CourseWorkspace />} /></Routes></MemoryRouter>)
}
beforeEach(() => {
  mock.user = { id: 'student', role: 'student' }
  mock.enrollments = [{ id: 'enrollment', student_id: 'student' }]
  mock.instructionFiles = []; mock.archived = false; mock.projects = []; mock.read.mockReset()
  mock.create.mockReset().mockResolvedValue({ data: null, error: { message: 'Failed to fetch' } })
  HTMLElement.prototype.scrollIntoView = vi.fn()
})
afterEach(cleanup)

it('starts independent course reads while class code and submissions are pending', async () => {
  mock.user = { id: 'teacher', role: 'instructor' }
  mock.projects = [{ id: 'project-a', name: 'Project A', project_type: 'group', status: 'active' }]
  let releaseClassCode!: () => void
  let releaseSubmissions!: () => void
  const classCode = new Promise<void>(resolve => { releaseClassCode = resolve })
  const submissions = new Promise<void>(resolve => { releaseSubmissions = resolve })
  mock.read.mockImplementation(resource => {
    if (resource === 'get_course_class_code') return classCode
    if (resource === 'assignment_submissions') return submissions
  })

  show()
  try {
    await waitFor(() => {
      expect(mock.read).toHaveBeenCalledWith('get_course_class_code')
      expect(mock.read).toHaveBeenCalledWith('course_posts')
      expect(mock.read).toHaveBeenCalledWith('projects')
    })
    releaseClassCode()
    await waitFor(() => {
      expect(mock.read).toHaveBeenCalledWith('assignment_submissions')
      expect(mock.read).toHaveBeenCalledWith('assignment_uploads')
      expect(mock.read).toHaveBeenCalledWith('project_members')
      expect(mock.read).toHaveBeenCalledWith('project_activity')
    })
  } finally {
    releaseClassCode()
    releaseSubmissions()
  }
  expect(await screen.findByRole('heading', { name: 'Course Stream' })).toBeTruthy()
})

it.each(['student', 'instructor', 'admin'])('keeps published activity sheets readable in archives for %s', async role => {
  mock.user = { id: role === 'instructor' ? 'teacher' : role, role }
  mock.archived = true
  mock.instructionFiles = [{ id: 'guide', task_id: 'assignment-a', student_id: 'teacher', submission_id: null, purpose: 'instruction', instruction_attached_at: '2026-10-26', original_name: 'guide.pdf', size_bytes: 8 }]
  show('/courses/section?section=assignments')
  expect(await screen.findByRole('button', { name: /Download guide\.pdf/ })).toBeTruthy()
  if (role === 'student') {
    expect(screen.queryByRole('button', { name: 'Manage Activity Sheets' })).toBeNull()
    expect(mock.read).not.toHaveBeenCalledWith('get_course_class_code')
  }
  else expect((screen.getByRole('button', { name: 'Manage Activity Sheets' }) as HTMLButtonElement).disabled).toBe(true)
  expect(screen.queryByRole('button', { name: 'Submit work' })).toBeNull()
})

it('reuses a group creation operation after an unrelated enrollment refresh', async () => {
  mock.user = { id: 'teacher', role: 'instructor' }
  show('/courses/section?section=projects')
  const title = await screen.findByPlaceholderText('Project title')
  expect(title.closest('details')?.open).toBe(false)
  fireEvent.click(screen.getByText('Create a project manually'))
  expect(title.closest('details')?.open).toBe(true)
  fireEvent.change(title, { target: { value: 'Unchanged group' } })
  fireEvent.click(screen.getByLabelText('Student', { exact: true }))
  fireEvent.change(screen.getByRole('combobox', { name: 'Group Leader' }), { target: { value: 'student' } })
  fireEvent.click(screen.getByRole('button', { name: 'Preview Group' }))
  expect(within(screen.getByRole('region', { name: 'Group preview' })).getByText('Student (Group Leader)')).toBeTruthy()
  expect(mock.create).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Create Group Project' }))
  await waitFor(() => expect(mock.create).toHaveBeenCalledTimes(1))
  mock.enrollments = [...mock.enrollments, { id: 'extra-enrollment', student_id: 'extra' }]
  await act(async () => { await mock.refresh!() })
  fireEvent.click(screen.getByRole('button', { name: 'Create Group Project' }))
  await waitFor(() => expect(mock.create).toHaveBeenCalledTimes(2))
  expect(mock.create.mock.calls[1][0]).toEqual(mock.create.mock.calls[0][0])
})

it('shows one focused course section instead of the entire scrolling workspace', async () => {
  show()
  await screen.findByRole('heading', { name: 'Course Stream' })
  const navigation = screen.getByRole('navigation', { name: 'Course sections' })
  expect(navigation).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Assignment A' })).toBeNull()
  fireEvent.click(screen.getByRole('link', { name: /^Assignments/ }))
  await screen.findByRole('heading', { name: 'Assignment A' })
  expect(screen.queryByRole('heading', { name: 'Course Stream' })).toBeNull()
  expect(screen.queryByRole('heading', { name: 'Materials' })).toBeNull()
})

it('retains an unsent assignment draft through category and history navigation', async () => {
  show('/courses/section?section=assignments&from=calendar')
  await screen.findByRole('heading', { name: 'Assignment A' })
  fireEvent.change(screen.getByLabelText('Assignment submission'), { target: { value: 'Keep my answer' } })
  fireEvent.click(screen.getByRole('link', { name: /^Materials/ }))
  await screen.findByRole('heading', { name: 'Materials' })
  expect(screen.queryByRole('heading', { name: 'Assignment A' })).toBeNull()
  expect(screen.getByLabelText('Current course URL').textContent).toBe('/courses/section?section=materials&from=calendar')
  fireEvent.click(screen.getByRole('button', { name: 'History back' }))
  await screen.findByRole('heading', { name: 'Assignment A' })
  expect((screen.getByLabelText('Assignment submission') as HTMLTextAreaElement).value).toBe('Keep my answer')
  fireEvent.click(screen.getByRole('button', { name: 'History forward' }))
  await screen.findByRole('heading', { name: 'Materials' })
})

it('opens legacy assignment links and clears the target when another section is chosen', async () => {
  show('/courses/section#assignment-assignment-a')
  await screen.findByRole('heading', { name: 'Assignment A' })
  await waitFor(() => expect(document.activeElement?.id).toBe('assignment-assignment-a'))
  expect(screen.getByRole('link', { name: /^Assignments/ }).getAttribute('aria-current')).toBe('page')
  fireEvent.click(screen.getByRole('link', { name: /^Grades/ }))
  await screen.findByRole('heading', { name: 'Assignment gradesheet' })
  expect(screen.getByLabelText('Current course URL').textContent).toBe('/courses/section?section=grades')
  expect(screen.queryByRole('heading', { name: 'Assignment A' })).toBeNull()
})

it('does not expose instructor creation controls to a student through categories', async () => {
  show('/courses/section?section=assignments')
  await screen.findByRole('heading', { name: 'Assignment A' })
  expect(screen.queryByRole('button', { name: 'Create Assignment' })).toBeNull()
})

it('opens the owning assignment when its score is selected from Grades', async () => {
  show('/courses/section?section=grades')
  await screen.findByRole('heading', { name: 'Assignment gradesheet' })
  const score = screen.getAllByRole('link').find(link => link.getAttribute('href') === '#assignment-assignment-a')
  expect(score).toBeTruthy()
  fireEvent.click(score!)
  await screen.findByRole('heading', { name: 'Assignment A' })
  await waitFor(() => expect(document.activeElement?.id).toBe('assignment-assignment-a'))
})

it('retains authorized instructor creation controls inside Assignments', async () => {
  mock.user = { id: 'teacher', role: 'instructor' }
  show('/courses/section?section=assignments')
  expect(await screen.findByRole('button', { name: 'Create Assignment' })).toBeTruthy()
  expect(within(screen.getByRole('region', { name: 'Course assignments' })).getByLabelText('Assignment attachments')).toBeTruthy()
  fireEvent.click(screen.getByRole('link', { name: /^Overview/ }))
  await screen.findByRole('heading', { name: 'Course Stream' })
  expect(within(screen.getByRole('region', { name: 'Course overview' })).queryByLabelText('Assignment attachments')).toBeNull()
})

it('opens course chat as its own focused category and preserves its draft across sections', async () => {
  show()
  await screen.findByRole('heading', { name: 'Course Stream' })
  fireEvent.click(screen.getByRole('link', { name: /^Chat/ }))
  await screen.findByRole('heading', { name: 'Course chat' })
  fireEvent.change(screen.getByLabelText('Chat draft'), { target: { value: 'Keep my class discussion draft' } })
  fireEvent.click(screen.getByRole('link', { name: /^Materials/ }))
  expect(screen.queryByRole('heading', { name: 'Course chat' })).toBeNull()
  fireEvent.click(screen.getByRole('link', { name: /^Chat/ }))
  expect((screen.getByLabelText('Chat draft') as HTMLTextAreaElement).value).toBe('Keep my class discussion draft')
})
