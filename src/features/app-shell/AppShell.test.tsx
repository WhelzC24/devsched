// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { PageTitle } from '@/components/ui/page-heading'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  user: { id: 'instructor', role: 'instructor', full_name: 'Teacher' },
  tasks: [] as Array<{ id: string; created_by: string; assigned_to: string | null; project_id: string | null; section_id: string | null }>,
  loading: false,
  error: null as string | null,
}))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: mock.user, loading: false, signOut: vi.fn() }) }))
vi.mock('../../hooks/useTasks', () => ({ default: () => ({ tasks: mock.tasks, loading: mock.loading, error: mock.error }) }))
vi.mock('../../hooks/useNotifications', () => ({ default: () => ({ unreadCount: 0 }) }))
vi.mock('../guidance/useGuidance', () => ({ useGuidance: () => ({ isGuidanceVisible: false }) }))
vi.mock('../../lib/profilePii', () => ({ getCurrentProfile: vi.fn(async () => null) }))
vi.mock('../../lib/supabase', () => ({ supabase: { from: () => ({ select: () => Promise.resolve({ data: [], error: null }) }) } }))
import Layout from './AppShell'

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  mock.tasks = ['one', 'two', 'three'].map(id => ({ id, created_by: 'instructor', assigned_to: null, project_id: null, section_id: null }))
  mock.loading = false
  mock.error = null
  mock.user.role = 'instructor'
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('describes the two task views without mixing personal rows with academic aggregate cards', () => {
  render(<MemoryRouter initialEntries={['/tasks']}><Layout /></MemoryRouter>)
  expect(screen.getByRole('heading', { name: 'My Tasks' })).toBeTruthy()
  expect(screen.getByText('Course assignments and projects')).toBeTruthy()
  expect(screen.queryByText('3 tasks in your workload')).toBeNull()
})

it('does not report an unavailable first load as a confirmed empty workload', () => {
  mock.tasks = []
  mock.error = 'Offline cache unavailable'
  render(<MemoryRouter initialEntries={['/tasks']}><Layout /></MemoryRouter>)
  expect(screen.queryByText('0 tasks in your workload')).toBeNull()
  expect(screen.getByText('Course assignments and projects')).toBeTruthy()
})

it('provides a keyboard skip link targeting the main content', () => {
  render(<MemoryRouter initialEntries={['/tasks']}><Layout /></MemoryRouter>)
  const link = screen.getByRole('link', { name: 'Skip to main content' })
  const main = screen.getByRole('main')
  expect(link.getAttribute('href')).toBe(`#${main.id}`)
  expect(main.tabIndex).toBe(-1)
})

it.each(['/courses', '/courses/course-id', '/projects/project-id'])('keeps a route-owned page title inside main without a duplicate at %s', path => {
  render(<MemoryRouter initialEntries={[path]}>
    <Routes><Route element={<Layout />}><Route path={path} element={<PageTitle>Workspace name</PageTitle>} /></Route></Routes>
  </MemoryRouter>)
  const main = screen.getByRole('main')
  expect(within(main).getByRole('heading', { level: 1, name: 'Workspace name' })).toBeTruthy()
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
})

it('keeps task row counts out of the academic board header', () => {
  mock.tasks[1].section_id = 'course'
  mock.tasks[2].project_id = 'project'
  render(<MemoryRouter initialEntries={['/tasks']}><Layout /></MemoryRouter>)
  expect(screen.queryByText('1 task in your workload')).toBeNull()
  expect(screen.getByText('Course assignments and projects')).toBeTruthy()
})

it('expands the same desktop rail and keeps it open across route clicks while hovered', async () => {
  render(<MemoryRouter initialEntries={['/tasks']}><Layout /></MemoryRouter>)
  const rail = screen.getByRole('complementary', { name: 'Primary navigation' })
  const calendar = within(rail).getByRole('link', { name: 'Calendar' })
  fireEvent.pointerEnter(rail)
  expect(rail.classList.contains('is-open')).toBe(true)
  fireEvent.click(calendar, { detail: 1 })
  await screen.findByRole('heading', { name: 'Academic Calendar' })
  expect(within(rail).getByRole('link', { name: 'Calendar' })).toBe(calendar)
  expect(rail.classList.contains('is-open')).toBe(true)
})

it('collapses the desktop rail with Escape and keeps the focused link', () => {
  render(<MemoryRouter initialEntries={['/tasks']}><Layout /></MemoryRouter>)
  const rail = screen.getByRole('complementary', { name: 'Primary navigation' })
  const calendar = within(rail).getByRole('link', { name: 'Calendar' })
  act(() => calendar.focus())
  expect(rail.classList.contains('is-open')).toBe(true)
  fireEvent.keyDown(calendar, { key: 'Escape' })
  expect(rail.classList.contains('is-open')).toBe(false)
  expect(document.activeElement).toBe(calendar)
})

it('closes the mobile drawer and restores focus after a route change', async () => {
  render(<MemoryRouter initialEntries={['/tasks']}><Layout /></MemoryRouter>)
  const trigger = await screen.findByRole('button', { name: 'Open navigation menu' })
  trigger.focus()
  fireEvent.click(trigger)
  const drawer = await screen.findByRole('dialog', { name: 'Primary navigation' })
  fireEvent.click(within(drawer).getByRole('link', { name: 'Calendar' }))
  await screen.findByRole('heading', { name: 'Academic Calendar' })
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Primary navigation' })).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(trigger))
})

it('returns focus to More when that button opened the mobile drawer', async () => {
  render(<MemoryRouter initialEntries={['/tasks']}><Layout /></MemoryRouter>)
  const trigger = await screen.findByRole('button', { name: 'More navigation options' })
  trigger.focus()
  fireEvent.click(trigger)
  const drawer = await screen.findByRole('dialog', { name: 'Primary navigation' })
  fireEvent.click(within(drawer).getByRole('button', { name: 'Close navigation menu' }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Primary navigation' })).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(trigger))
})

it.each(['student', 'instructor', 'admin'])('keeps navigation scoped to the %s role', role => {
  mock.user.role = role
  render(<MemoryRouter initialEntries={['/tasks']}><Layout /></MemoryRouter>)
  const rail = screen.getByRole('complementary', { name: 'Primary navigation' })
  if (role === 'admin') {
    expect(within(rail).getByRole('link', { name: /Course Oversight/ })).toBeTruthy()
    expect(within(rail).queryByRole('link', { name: 'My Tasks' })).toBeNull()
  } else {
    expect(within(rail).getByRole('link', { name: /My Tasks/ })).toBeTruthy()
    expect(within(rail).getByRole('link', { name: 'Projects' }).getAttribute('href')).toBe('/projects')
    expect(within(rail).queryByRole('link', { name: /Course Oversight/ })).toBeNull()
  }
})

it('marks only the selected instructor workspace section as the current page', () => {
  render(<MemoryRouter initialEntries={['/instructor-dashboard?tab=students']}><Layout /></MemoryRouter>)
  expect(screen.getByRole('heading', { level: 1, name: 'My Students' })).toBeTruthy()
  const rail = screen.getByRole('complementary', { name: 'Primary navigation' })
  const active = within(rail).getAllByRole('link', { current: 'page' })
  expect(active).toHaveLength(1)
  expect(active[0].textContent).toContain('My Students')
})
