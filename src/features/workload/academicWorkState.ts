import { compareTaskPriority } from '../../lib/taskPriority'
import type { AcademicSubmission, AcademicWorkCard, AcademicWorkCounts, AcademicWorkSnapshot } from './academicWorkTypes'

function deadline(value: string | null) {
  if (!value) return Number.POSITIVE_INFINITY
  const parsed = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T23:59:59.999+08:00` : value)
  return Number.isFinite(parsed) ? parsed : Number.POSITIVE_INFINITY
}
export function deriveAcademicWork(snapshot: AcademicWorkSnapshot, now: Date): AcademicWorkCard[] {
  const { actor } = snapshot
  const roster = new Map<string, Set<string>>()
  for (const row of snapshot.enrollments) {
    if (!roster.has(row.courseId)) roster.set(row.courseId, new Set())
    roster.get(row.courseId)!.add(row.studentId)
  }
  const courses = new Map(snapshot.courses.filter(course => !course.archivedAt
    && (actor.role === 'instructor' ? course.instructorId === actor.id : roster.get(course.id)?.has(actor.id))).map(course => [course.id, course]))
  const submissions = new Map<string, Map<string, AcademicSubmission>>()
  for (const row of snapshot.submissions) {
    if (!submissions.has(row.assignmentId)) submissions.set(row.assignmentId, new Map())
    const current = submissions.get(row.assignmentId)!.get(row.studentId)
    if (!current || (Date.parse(row.updatedAt) || 0) > (Date.parse(current.updatedAt) || 0)) submissions.get(row.assignmentId)!.set(row.studentId, row)
  }
  const cards: AcademicWorkCard[] = []
  for (const assignment of new Map(snapshot.assignments.map(row => [row.id, row])).values()) {
    const course = courses.get(assignment.courseId)
    if (!course || assignment.cancelled) continue
    const overdue = deadline(assignment.dueAt) < now.getTime()
    const base = { key: `assignment:${assignment.id}`, sourceId: assignment.id, kind: 'assignment' as const, courseId: course.id, courseName: course.name, title: assignment.title, priority: assignment.priority, dueAt: assignment.dueAt, href: `/courses/${encodeURIComponent(course.id)}#assignment-${encodeURIComponent(assignment.id)}` }
    if (actor.role === 'student') {
      const status = submissions.get(assignment.id)?.get(actor.id)?.status
      const state = status === 'graded' ? 'completed' : status === 'submitted' ? 'submitted' : 'todo'
      const flags: AcademicWorkCard['flags'] = []
      if (status === 'returned') flags.push('needs_revision')
      if (overdue && state === 'todo') flags.push('overdue')
      cards.push({ ...base, role: 'student', state, flags, counts: null })
    } else {
      const students = roster.get(course.id) ?? new Set<string>()
      const counts: AcademicWorkCounts = { required: students.size, received: 0, awaitingReview: 0, graded: 0, returned: 0, missing: 0 }
      for (const id of students) {
        const status = submissions.get(assignment.id)?.get(id)?.status
        if (!status) { counts.missing++; continue }
        counts.received++
        if (status === 'submitted') counts.awaitingReview++
        else if (status === 'graded') counts.graded++
        else if (status === 'returned') counts.returned++
      }
      const state = counts.awaitingReview ? 'needs_action' : counts.required > 0 && counts.graded === counts.required ? 'completed' : 'waiting'
      cards.push({ ...base, role: 'instructor', state, flags: overdue && counts.missing + counts.returned > 0 ? ['needs_follow_up'] : [], counts })
    }
  }
  for (const project of new Map(snapshot.projects.map(row => [row.id, row])).values()) {
    const course = courses.get(project.courseId)
    if (!course || project.archivedAt || project.inactive) continue
    if (actor.role === 'student' && project.ownerId !== actor.id && !project.memberIds.includes(actor.id)) continue
    const review = project.review?.revision === project.submissionRevision ? project.review : null
    const accepted = project.submissionState === 'submitted' && review?.outcome === 'accepted'
    const returned = project.submissionState === 'in_progress' && review?.outcome === 'returned'
    const overdue = project.submissionState === 'in_progress' && deadline(project.dueAt) < now.getTime()
    const base = { key: `project:${project.id}`, sourceId: project.id, kind: 'project' as const, courseId: course.id, courseName: course.name, title: project.title, priority: project.priority, dueAt: project.dueAt, href: `/projects/${encodeURIComponent(project.id)}?section=overview`, counts: null, memberCount: new Set(project.memberIds).size }
    if (actor.role === 'student') {
      const flags: AcademicWorkCard['flags'] = []
      if (returned) flags.push('needs_revision')
      if (overdue) flags.push('overdue')
      cards.push({ ...base, role: 'student', state: accepted ? 'completed' : project.submissionState === 'submitted' ? 'submitted' : 'todo', flags })
    } else cards.push({ ...base, role: 'instructor', state: accepted ? 'completed' : project.submissionState === 'submitted' ? 'needs_action' : 'waiting', flags: overdue ? ['needs_follow_up'] : [] })
  }
  return cards.sort((a, b) => compareTaskPriority(a, b) || (deadline(a.dueAt) - deadline(b.dueAt) || a.key.localeCompare(b.key)))
}
