import { beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ rows: {} as Record<string, Record<string, unknown>[]>, failure: '', afterRead: null as null | ((table: string) => void) }))
vi.mock('../../lib/supabase', () => ({ supabase: { from: (table: string) => {
  const filters: ((row: Record<string, unknown>) => boolean)[] = []
  const query = {
    select: () => query,
    eq: (key: string, value: unknown) => { filters.push(row => row[key] === value); return query },
    in: (key: string, values: unknown[]) => { filters.push(row => values.includes(row[key])); return query },
    is: (key: string, value: unknown) => { filters.push(row => row[key] === value); return query },
    order: () => query,
    range: async (start: number, end: number) => {
      const data = (mock.rows[table] ?? []).filter(row => filters.every(filter => filter(row))).slice(start, end + 1)
      mock.afterRead?.(table)
      return { data, error: table === mock.failure ? { message: 'Source unavailable' } : null }
    },
  }
  return query
} } }))
import { loadAcademicWorkSnapshot } from './academicWorkService'
const teacher = { id: 'teacher', role: 'instructor' as const }
beforeEach(() => {
  mock.failure = ''; mock.afterRead = null
  mock.rows = {
    course_sections: [{ id: 'course', name: 'Course', instructor_id: 'teacher', archived_at: null }],
    enrollments: [{ id: 'e', section_id: 'course', student_id: 'student' }],
    tasks: [{ id: 'assignment', section_id: 'course', project_id: null, title: 'Assignment', status: 'todo', due_date: null, priority: 'high' }],
    assignment_submissions: [{ id: 's', task_id: 'assignment', student_id: 'student', status: 'graded', grade: 0, updated_at: '2026-11-03T00:00:00Z' }],
    projects: [{ id: 'project', name: 'Project', section_id: 'course', created_by: 'teacher', archived_at: null, status: 'active', submission_state: 'submitted', submission_revision: 2, review_outcome: 'accepted', review_revision: 2 }],
    project_members: [{ id: 'm', project_id: 'project', user_id: 'student' }],
  }
})
it('loads every page without truncating instructor counts or zero grades', async () => {
  mock.rows.enrollments = Array.from({ length: 1001 }, (_, i) => ({ id: `e${i}`, section_id: 'course', student_id: `s${i}` }))
  const result = await loadAcademicWorkSnapshot(teacher)
  expect(result.enrollments).toHaveLength(1001)
  expect(result.submissions[0].grade).toBe(0)
  expect(result.projects[0].review).toEqual({ outcome: 'accepted', revision: 2 })
})
it('never returns a partial snapshot when one source fails', async () => {
  mock.failure = 'assignment_submissions'
  await expect(loadAcademicWorkSnapshot(teacher)).rejects.toThrow('Source unavailable')
})
it('rechecks handled courses after loading to remove reassigned or archived work', async () => {
  mock.afterRead = table => { if (table === 'assignment_submissions') mock.rows.course_sections[0].instructor_id = 'other' }
  const result = await loadAcademicWorkSnapshot(teacher)
  expect(result.courses).toEqual([])
  expect(result.assignments).toEqual([])
  expect(result.projects).toEqual([])
})
it('removes withdrawn student enrollment and project membership before publishing a snapshot', async () => {
  mock.afterRead = table => { if (table === 'assignment_submissions') { mock.rows.enrollments = []; mock.rows.project_members = [] } }
  const result = await loadAcademicWorkSnapshot({ id: 'student', role: 'student' })
  expect(result.courses).toEqual([])
  expect(result.projects).toEqual([])
})
it('loads student-private submissions and excludes project subtasks from assignments', async () => {
  mock.rows.tasks.push({ ...mock.rows.tasks[0], id: 'subtask', project_id: 'project' })
  mock.rows.assignment_submissions.push({ ...mock.rows.assignment_submissions[0], id: 'other', student_id: 'other' })
  const result = await loadAcademicWorkSnapshot({ id: 'student', role: 'student' })
  expect(result.assignments.map(row => row.id)).toEqual(['assignment'])
  expect(result.submissions.map(row => row.studentId)).toEqual(['student'])
})
it('does not persist project details after membership is removed during loading', async () => {
  mock.afterRead = table => { if (table === 'assignment_submissions') mock.rows.project_members = [] }
  const result = await loadAcademicWorkSnapshot({ id: 'student', role: 'student' })
  expect(result.courses).toHaveLength(1)
  expect(result.projects).toEqual([])
})
