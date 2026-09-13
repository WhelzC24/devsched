import { expect, it } from 'vitest'
import { deriveStudentTaskState, needsStudentAction, type SubmissionState } from './studentTaskState'

const assignment = { status: 'todo' as const, section_id: 'course', project_id: null }
it('includes returned work in attention, but excludes submitted and graded work', () => {
  for (const [submission, expected] of [['submitted', false], ['returned', true], ['graded', false]] as const) {
    expect(needsStudentAction({ ...assignment, ...deriveStudentTaskState(assignment, submission) })).toBe(expected)
  }
})
it.each<[SubmissionState | null, string]>([[null, 'todo'], ['submitted', 'under_review'], ['returned', 'todo'], ['graded', 'completed']])('maps %s for this student only', (submission, expected) => {
  expect(deriveStudentTaskState(assignment, submission).effectiveStatus).toBe(expected)
  expect(assignment.status).toBe('todo')
})
it('does not reinterpret cancelled, personal, or project work', () => {
  expect(deriveStudentTaskState({ ...assignment, status: 'cancelled' }, 'graded').effectiveStatus).toBe('cancelled')
  expect(deriveStudentTaskState({ ...assignment, section_id: null }, 'graded').effectiveStatus).toBe('todo')
  expect(deriveStudentTaskState({ ...assignment, project_id: 'project' }, 'graded').effectiveStatus).toBe('todo')
})
