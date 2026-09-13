import { expect, it } from 'vitest'
import { deriveProjectStatus } from './projectStatus'
const now = new Date('2026-09-12T04:00:00Z')
const open = { status: 'todo', due_date: null }
const base = { status: 'active', archivedAt: null, dueDate: '2026-09-20', tasks: [open] }
it('does not let 75 percent completion hide overdue open work', () => {
  expect(deriveProjectStatus({ ...base, dueDate: '2026-09-01', tasks: [open, ...Array.from({ length: 3 }, () => ({ ...open, status: 'completed' }))] }, now).label).toBe('Delayed')
})
it.each([
  [base, 'On Track'],
  [{ ...base, dueDate: '2026-09-11' }, 'Delayed'],
  [{ ...base, tasks: [{ ...open, due_date: '2026-09-11' }] }, 'Delayed'],
  [{ ...base, dueDate: '2026-09-11', tasks: [{ ...open, status: 'completed' }] }, 'Completed'],
  [{ ...base, tasks: [{ ...open, status: 'cancelled' }] }, 'Completed'],
  [{ ...base, tasks: [] }, 'On Track'],
  [{ ...base, dueDate: '2026-09-11', tasks: [] }, 'Delayed'],
  [{ ...base, dueDate: null }, 'No deadline'],
  [{ ...base, status: 'at_risk' }, 'At Risk'],
  [{ ...base, status: 'delayed' }, 'Delayed'],
  [{ ...base, dueDate: '2026-09-12' }, 'At Risk'],
  [{ ...base, dueDate: '2026-09-15' }, 'At Risk'],
  [{ ...base, dueDate: '2026-09-16' }, 'On Track'],
  [{ ...base, archivedAt: '2026-09-01' }, 'Archived'],
  [{ ...base, status: 'inactive' }, 'Inactive'],
])('derives health from deadlines and lifecycle: %j', (project, label) => {
  expect(deriveProjectStatus(project, now).label).toBe(label)
})
it('honors Manila date boundaries and actual timestamp deadlines', () => {
  const project = { ...base, dueDate: '2026-09-12' }
  expect(deriveProjectStatus(project, new Date('2026-09-12T15:59:59Z')).label).toBe('At Risk')
  expect(deriveProjectStatus(project, new Date('2026-09-12T16:00:00Z')).label).toBe('Delayed')
  expect(deriveProjectStatus({ ...base, dueDate: '2026-09-12T03:00:00Z' }, now).label).toBe('Delayed')
})
