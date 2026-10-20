// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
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
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('uses the cached workload count rather than an independent network result', () => {
  render(<MemoryRouter initialEntries={['/tasks']}><Layout /></MemoryRouter>)
  expect(screen.getByText('3 tasks in your workload')).toBeTruthy()
})

it('does not report an unavailable first load as a confirmed empty workload', () => {
  mock.tasks = []
  mock.error = 'Offline cache unavailable'
  render(<MemoryRouter initialEntries={['/tasks']}><Layout /></MemoryRouter>)
  expect(screen.queryByText('0 tasks in your workload')).toBeNull()
  expect(screen.getByText('Task count unavailable')).toBeTruthy()
})

it('provides a keyboard skip link targeting the main content', () => {
  render(<MemoryRouter initialEntries={['/tasks']}><Layout /></MemoryRouter>)
  const link = screen.getByRole('link', { name: 'Skip to main content' })
  const main = screen.getByRole('main')
  expect(link.getAttribute('href')).toBe(`#${main.id}`)
  expect(main.tabIndex).toBe(-1)
})

it('counts instructor personal tasks without counting visible course or project tasks', () => {
  mock.tasks[1].section_id = 'course'
  mock.tasks[2].project_id = 'project'
  render(<MemoryRouter initialEntries={['/tasks']}><Layout /></MemoryRouter>)
  expect(screen.getByText('1 task in your workload')).toBeTruthy()
})
