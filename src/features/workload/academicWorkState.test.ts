import { expect, it } from 'vitest'
import { deriveAcademicWork, groupAcademicPriority } from './academicWorkState'
import type { AcademicWorkSnapshot } from './academicWorkTypes'
const now = new Date('2026-11-02T08:00:00Z')
const base = (): AcademicWorkSnapshot => ({
  actor: { id: 'student', role: 'student' },
  courses: [{ id: 'course', name: 'Capstone', instructorId: 'teacher', archivedAt: null }],
  enrollments: [{ courseId: 'course', studentId: 'student' }, { courseId: 'course', studentId: 'peer' }],
  assignments: [{ id: 'assignment', courseId: 'course', title: 'Report', priority: 'high', dueAt: '2026-11-01T08:00:00Z', cancelled: false }],
  submissions: [], projects: [],
})
it('uses the current student submission instead of the shared assignment task status', () => {
  const input = base()
  expect(deriveAcademicWork(input, now)[0]).toMatchObject({ state: 'todo', flags: ['overdue'], href: '/courses/course#assignment-assignment' })
  input.submissions.push({ assignmentId: 'assignment', studentId: 'peer', status: 'graded', grade: 100, updatedAt: '2026-11-01' })
  expect(deriveAcademicWork(input, now)[0].state).toBe('todo')
  input.submissions.push({ assignmentId: 'assignment', studentId: 'student', status: 'submitted', grade: null, updatedAt: '2026-11-02' })
  expect(deriveAcademicWork(input, now)[0]).toMatchObject({ state: 'submitted', flags: [] })
  input.submissions[1] = { ...input.submissions[1], status: 'graded', grade: 0 }
  expect(deriveAcademicWork(input, now)[0].state).toBe('completed')
  input.submissions[1] = { ...input.submissions[1], status: 'returned' }
  expect(deriveAcademicWork(input, now)[0]).toMatchObject({ state: 'todo', flags: expect.arrayContaining(['needs_revision', 'overdue']) })
})
it('does not mark all instructor work completed while a required student is missing', () => {
  const input = base(); input.actor = { id: 'teacher', role: 'instructor' }
  input.submissions.push({ assignmentId: 'assignment', studentId: 'student', status: 'graded', grade: 0, updatedAt: '2026-11-02' })
  expect(deriveAcademicWork(input, now)[0]).toMatchObject({ state: 'waiting', flags: ['needs_follow_up'], counts: { required: 2, received: 1, graded: 1, missing: 1 } })
  input.submissions.push({ assignmentId: 'assignment', studentId: 'peer', status: 'submitted', grade: null, updatedAt: '2026-11-02' })
  expect(deriveAcademicWork(input, now)[0]).toMatchObject({ state: 'needs_action', counts: { awaitingReview: 1 } })
  input.submissions[1] = { ...input.submissions[1], status: 'graded', grade: 5 }
  expect(deriveAcademicWork(input, now)[0]).toMatchObject({ state: 'completed', flags: [] })
})
it('never completes an assignment for an empty roster or counts approved but unenrolled students', () => {
  const input = base(); input.actor = { id: 'teacher', role: 'instructor' }; input.enrollments = []
  expect(deriveAcademicWork(input, now)[0]).toMatchObject({ state: 'waiting', counts: { required: 0 } })
})
it('counts returned and missing students independently of ready-for-review submissions', () => {
  const input = base(); input.actor = { id: 'teacher', role: 'instructor' }
  input.enrollments.push({ courseId: 'course', studentId: 'third' })
  input.submissions.push({ assignmentId: 'assignment', studentId: 'student', status: 'submitted', grade: null, updatedAt: '' }, { assignmentId: 'assignment', studentId: 'peer', status: 'returned', grade: null, updatedAt: '' })
  expect(deriveAcademicWork(input, now)[0]).toMatchObject({ state: 'needs_action', flags: ['needs_follow_up'], counts: { missing: 1, returned: 1, awaitingReview: 1 } })
})
it('scopes current enrollments, instructor assignment, archived and cancelled records', () => {
  const input = base()
  input.actor.id = 'outsider'; expect(deriveAcademicWork(input, now)).toEqual([])
  input.actor = { id: 'other-teacher', role: 'instructor' }; expect(deriveAcademicWork(input, now)).toEqual([])
  input.actor.id = 'teacher'; input.courses[0].archivedAt = '2026-11-02'; expect(deriveAcademicWork(input, now)).toEqual([])
  input.courses[0].archivedAt = null; input.assignments[0].cancelled = true; expect(deriveAcademicWork(input, now)).toEqual([])
})
it('deduplicates cards, enrollments and stale submission rows', () => {
  const input = base(); input.actor = { id: 'teacher', role: 'instructor' }
  input.assignments.push(input.assignments[0]); input.enrollments.push(input.enrollments[0])
  input.submissions.push({ assignmentId: 'assignment', studentId: 'student', status: 'graded', grade: 0, updatedAt: '2026-11-02' }, { assignmentId: 'assignment', studentId: 'student', status: 'submitted', grade: null, updatedAt: '2026-11-01' })
  const cards = deriveAcademicWork(input, now)
  expect(cards).toHaveLength(1); expect(cards[0]).toMatchObject({ state: 'waiting', counts: { required: 2, received: 1, graded: 1 } })
})
it('uses explicit revision-bound project review for every group member', () => {
  const input = base(); input.assignments = []
  input.projects.push({ id: 'project', courseId: 'course', title: 'Group work', dueAt: '2026-11-01', priority: null, archivedAt: null, inactive: false, ownerId: 'peer', memberIds: ['student', 'peer'], submissionState: 'submitted', submissionRevision: 1, review: null })
  expect(deriveAcademicWork(input, now)[0]).toMatchObject({ state: 'submitted', flags: [] })
  input.projects[0].review = { outcome: 'accepted', revision: 1 }
  expect(deriveAcademicWork(input, now)[0].state).toBe('completed')
  input.actor.id = 'peer'; expect(deriveAcademicWork(input, now)[0].state).toBe('completed')
  input.projects[0].submissionRevision = 2; input.projects[0].submissionState = 'in_progress'
  expect(deriveAcademicWork(input, now)[0].state).toBe('todo')
  input.projects[0].review = { outcome: 'returned', revision: 2 }
  expect(deriveAcademicWork(input, now)[0].flags).toContain('needs_revision')
  input.projects[0].submissionState = 'submitted'; input.projects[0].submissionRevision = 3
  input.actor = { id: 'teacher', role: 'instructor' }
  expect(deriveAcademicWork(input, now)[0].state).toBe('needs_action')
})
it('does not expose a project to a nonmember or use subtask completion as acceptance', () => {
  const input = base(); input.assignments = []
  input.projects.push({ id: 'project', courseId: 'course', title: 'Other project', dueAt: null, priority: null, archivedAt: null, inactive: false, ownerId: 'peer', memberIds: ['peer'], submissionState: 'in_progress', submissionRevision: 0, review: null })
  expect(deriveAcademicWork(input, now)).toEqual([])
  input.projects[0].memberIds.push('student')
  expect(deriveAcademicWork(input, now)[0].state).toBe('todo')
})
it('keeps date-only deadlines through the end of the Manila day and invalid dates non-overdue', () => {
  const input = base(); input.assignments[0].dueAt = '2026-11-02'
  expect(deriveAcademicWork(input, new Date('2026-11-02T15:59:00Z'))[0].flags).toEqual([])
  expect(deriveAcademicWork(input, new Date('2026-11-02T16:00:00Z'))[0].flags).toEqual(['overdue'])
  input.assignments[0].dueAt = 'invalid'; expect(deriveAcademicWork(input, now)[0].flags).toEqual([])
})
it('sorts critical before high and uses stable keys for source navigation', () => {
  const input = base(); input.assignments.push({ ...input.assignments[0], id: 'critical', priority: 'critical' })
  expect(deriveAcademicWork(input, now).map(card => card.key)).toEqual(['assignment:critical', 'assignment:assignment'])
})

it('places each student card in one actionable priority group and keeps submission states visible', () => {
  const input = base()
  const assignment = input.assignments[0]
  input.assignments.push(
    { ...assignment, id: 'revision' },
    { ...assignment, id: 'future-z', priority: 'medium', dueAt: '2026-11-04' },
    { ...assignment, id: 'future-a', priority: 'medium', dueAt: '2026-11-04' },
    { ...assignment, id: 'upcoming', priority: 'low', dueAt: '2026-11-03' },
    { ...assignment, id: 'later', dueAt: '2026-11-25' },
    { ...assignment, id: 'submitted' },
    { ...assignment, id: 'graded' },
  )
  input.submissions.push(
    { assignmentId: 'revision', studentId: 'student', status: 'returned', grade: null, updatedAt: '' },
    { assignmentId: 'submitted', studentId: 'student', status: 'submitted', grade: null, updatedAt: '' },
    { assignmentId: 'graded', studentId: 'student', status: 'graded', grade: 90, updatedAt: '' },
  )
  const groups = groupAcademicPriority(deriveAcademicWork(input, now), 'student', now)
  expect(groups.map(({ title, items }) => [title, items.map(card => card.sourceId)])).toEqual([
    ['Overdue', ['assignment']],
    ['Needs revision', ['revision']],
    ['Due in the next 7 days', ['upcoming', 'future-a', 'future-z']],
    ['Other coursework', ['later']],
    ['Submitted', ['submitted']],
    ['Completed', ['graded']],
  ])
})

it('prioritizes instructor grading, project review and follow-up separately from upcoming deadlines', () => {
  const input = base()
  input.actor = { id: 'teacher', role: 'instructor' }
  const assignment = input.assignments[0]
  input.assignments.push(
    { ...assignment, id: 'grading' },
    { ...assignment, id: 'upcoming', dueAt: '2026-11-04' },
    { ...assignment, id: 'completed', dueAt: '2026-11-04' },
  )
  input.submissions.push(
    { assignmentId: 'grading', studentId: 'student', status: 'submitted', grade: null, updatedAt: '' },
    { assignmentId: 'completed', studentId: 'student', status: 'graded', grade: 90, updatedAt: '' },
    { assignmentId: 'completed', studentId: 'peer', status: 'graded', grade: 80, updatedAt: '' },
  )
  input.projects.push({ id: 'project', courseId: 'course', title: 'Group work', dueAt: '2026-11-04', priority: null, archivedAt: null, inactive: false, ownerId: 'peer', memberIds: ['peer'], submissionState: 'submitted', submissionRevision: 1, review: null })
  const groups = groupAcademicPriority(deriveAcademicWork(input, now), 'instructor', now)
  expect(groups.map(({ title, items }) => [title, items.map(card => card.sourceId)])).toEqual([
    ['Ready to grade', ['grading']],
    ['Ready to review', ['project']],
    ['Needs follow-up', ['assignment']],
    ['Due in the next 7 days', ['upcoming']],
    ['Completed', ['completed']],
  ])
  expect(groups[0].items[0].flags).toContain('needs_follow_up')

  input.enrollments = []
  expect(groupAcademicPriority(deriveAcademicWork(input, now), 'instructor', now)
    .find(group => group.title === 'Due in the next 7 days')).toBeUndefined()
})
