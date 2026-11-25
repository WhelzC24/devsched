// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router-dom'
import Tasks from './Tasks'

vi.mock('../hooks/useTasks', () => ({ default: () => ({ tasks: [], loading: false }) }))
vi.mock('../hooks/useAuth', () => ({ default: () => ({ user: { id: 'student', role: 'student' } }) }))
vi.mock('../features/workload/useAcademicWork', () => ({ useAcademicWork: () => ({ cards: [], courses: [], loading: false, error: null, available: true, cached: false, offline: false, retry: vi.fn() }) }))

afterEach(cleanup)

function CurrentTaskLocation() {
  const location = useLocation()
  return <output aria-label="Task URL">{location.pathname}{location.search}</output>
}

it.each(['?view=personal', '?new=1', '?task=old'])('redirects retired task links to coursework: %s', search => {
  render(<MemoryRouter initialEntries={['/tasks' + search]}><Tasks /><CurrentTaskLocation /></MemoryRouter>)
  expect(screen.getByLabelText('Task URL').textContent).toBe('/tasks')
  expect(screen.getByRole('radio', { name: 'Workflow' })).toBeTruthy()
  expect(screen.queryByRole('radio', { name: 'Personal' })).toBeNull()
})
