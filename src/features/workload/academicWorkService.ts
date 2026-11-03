import { supabase } from '../../lib/supabase'
import { loadAllCourseworkRows } from '../courses/courseworkPagination'
import type { AcademicActor, AcademicPriority, AcademicWorkSnapshot } from './academicWorkTypes'

type CourseRow = { id: string; name: string; instructor_id: string; archived_at: string | null }
type EnrollmentRow = { id: string; section_id: string; student_id: string }
type AssignmentRow = { id: string; section_id: string; title: string; priority: AcademicPriority; due_date: string | null; status: string }
type SubmissionRow = { id: string; task_id: string; student_id: string; status: 'submitted' | 'returned' | 'graded'; grade: number | null; updated_at: string }
type ProjectRow = { id: string; section_id: string; name: string; due_date: string | null; archived_at: string | null; status: string; submission_state: 'in_progress' | 'submitted'; submission_revision: number; review_outcome: 'accepted' | 'returned' | null; review_revision: number | null }
type MemberRow = { id: string; project_id: string; user_id: string }

// Keep URL filters bounded as well as paging rows. Every page has a stable ID order.
async function loadRelated<T>(ids: string[], read: (ids: string[], start: number, end: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = []
  for (let start = 0; start < ids.length; start += 100) {
    rows.push(...await loadAllCourseworkRows((from, to) => read(ids.slice(start, start + 100), from, to)))
  }
  return rows
}

export async function loadAcademicWorkSnapshot(actor: AcademicActor): Promise<AcademicWorkSnapshot> {
  async function courses() {
    const rows = await loadAllCourseworkRows<CourseRow>((start, end) => {
      const query = supabase.from('course_sections').select('id,name,instructor_id,archived_at').is('archived_at', null)
      return (actor.role === 'instructor' ? query.eq('instructor_id', actor.id) : query).order('id').range(start, end)
    })
    return rows
  }
  async function enrollments(ids: string[]) {
    return loadRelated<EnrollmentRow>(ids, (batch, start, end) => {
      const query = supabase.from('enrollments').select('id,section_id,student_id').in('section_id', batch)
      return (actor.role === 'student' ? query.eq('student_id', actor.id) : query).order('id').range(start, end)
    })
  }
  const initialCourses = await courses()
  const initialEnrollments = await enrollments(initialCourses.map(course => course.id))
  const ids = initialCourses.filter(course => actor.role === 'instructor' || initialEnrollments.some(row => row.section_id === course.id)).map(course => course.id)
  const [assignments, projects] = await Promise.all([
    loadRelated<AssignmentRow>(ids, (batch, start, end) => supabase.from('tasks').select('id,section_id,title,priority,due_date,status').in('section_id', batch).is('project_id', null).order('id').range(start, end)),
    loadRelated<ProjectRow>(ids, (batch, start, end) => supabase.from('projects').select('id,section_id,name,due_date,archived_at,status,submission_state,submission_revision,review_outcome,review_revision').in('section_id', batch).order('id').range(start, end)),
  ])
  const submissions = await loadRelated<SubmissionRow>(assignments.map(row => row.id), (batch, start, end) => {
    const query = supabase.from('assignment_submissions').select('id,task_id,student_id,status,grade,updated_at').in('task_id', batch)
    return (actor.role === 'student' ? query.eq('student_id', actor.id) : query).order('id').range(start, end)
  })
  // Recheck authority after multi-page reads. Never cache a course or membership
  // that was withdrawn while its earlier requests were in flight.
  const currentCourses = await courses()
  const currentEnrollments = await enrollments(currentCourses.map(course => course.id))
  const allowedCourses = currentCourses.filter(course => actor.role === 'instructor' || currentEnrollments.some(row => row.section_id === course.id))
  const allowedIds = new Set(allowedCourses.map(course => course.id))
  const currentProjects = projects.filter(row => allowedIds.has(row.section_id))
  const members = await loadRelated<MemberRow>(currentProjects.map(row => row.id), (batch, start, end) => supabase.from('project_members').select('id,project_id,user_id').in('project_id', batch).order('id').range(start, end))
  const allowedAssignments = assignments.filter(row => allowedIds.has(row.section_id))
  const assignmentIds = new Set(allowedAssignments.map(row => row.id))
  return {
    actor,
    courses: allowedCourses.map(row => ({ id: row.id, name: row.name, instructorId: row.instructor_id, archivedAt: row.archived_at })),
    enrollments: currentEnrollments.filter(row => allowedIds.has(row.section_id)).map(row => ({ courseId: row.section_id, studentId: row.student_id })),
    assignments: allowedAssignments.map(row => ({ id: row.id, courseId: row.section_id, title: row.title, priority: row.priority, dueAt: row.due_date, cancelled: row.status === 'cancelled' })),
    submissions: submissions.filter(row => assignmentIds.has(row.task_id)).map(row => ({ assignmentId: row.task_id, studentId: row.student_id, status: row.status, grade: row.grade, updatedAt: row.updated_at })),
    projects: currentProjects.filter(row => actor.role === 'instructor' || members.some(member => member.project_id === row.id && member.user_id === actor.id))
      .map(row => ({ id: row.id, courseId: row.section_id, title: row.name, priority: null, dueAt: row.due_date, archivedAt: row.archived_at, inactive: row.status === 'inactive', ownerId: null, memberIds: members.filter(member => member.project_id === row.id).map(member => member.user_id), submissionState: row.submission_state, submissionRevision: row.submission_revision, review: row.review_outcome && row.review_revision !== null ? { outcome: row.review_outcome, revision: row.review_revision } : null })),
  }
}
