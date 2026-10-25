// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
const rows = vi.hoisted(() => ({ projects: [
  { id: 'submitted', name: 'Submitted group', created_by: 'teacher', status: 'active', project_type: 'group', due_date: '2026-01-01', archived_at: null, section_id: null, course_sections: null, submission_state: 'submitted' },
  { id: 'closed', name: 'Closed task group', created_by: 'teacher', status: 'active', project_type: 'group', due_date: null, archived_at: null, section_id: null, course_sections: null, submission_state: 'in_progress' },
], tasks: [{ project_id: 'submitted', status: 'completed', due_date: null }, { project_id: 'closed', status: 'completed', due_date: null }] }))
vi.mock('../../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: () => {} }))
vi.mock('../../lib/profilePii', () => ({ getProfiles: async () => new Map() }))
vi.mock('../../lib/supabase', () => ({ supabase: { from: (table: string) => {
  const query = { select: () => query, order: () => query, not: () => query, then: (resolve: (result: unknown) => unknown) => Promise.resolve({ data: table === 'projects' ? rows.projects : table === 'tasks' ? rows.tasks : [], error: null }).then(resolve) }
  return query
} } }))
import ProjectsOversightTab from './ProjectsOversightTab'
afterEach(cleanup)
it('distinguishes a student submission from task completion in administrative oversight', async () => {
  render(<ProjectsOversightTab />, { wrapper: MemoryRouter })
  expect(await screen.findByText('Submitted', { exact: true })).toBeTruthy()
  expect(screen.getByText('All tasks closed', { exact: true })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /submit project|approve project/i })).toBeNull()
})
