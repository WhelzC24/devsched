export type AcademicActor = { id: string; role: 'student' | 'instructor' }
export type AcademicPriority = 'critical' | 'high' | 'medium' | 'low' | null
export type AcademicCourse = { id: string; name: string; instructorId: string; archivedAt: string | null }
export type AcademicAssignment = { id: string; courseId: string; title: string; priority: AcademicPriority; dueAt: string | null; cancelled: boolean }
export type AcademicSubmission = { assignmentId: string; studentId: string; status: 'submitted' | 'returned' | 'graded'; grade: number | null; updatedAt: string }
export type AcademicProject = {
  id: string; courseId: string; title: string; priority: AcademicPriority; dueAt: string | null
  archivedAt: string | null; inactive: boolean; ownerId: string | null; memberIds: string[]
  submissionState: 'in_progress' | 'submitted'; submissionRevision: number
  // Revision after the review transition, distinct from the reviewed revision.
  review: { outcome: 'accepted' | 'returned'; revision: number } | null
}
export type AcademicWorkSnapshot = {
  actor: AcademicActor; courses: AcademicCourse[]; assignments: AcademicAssignment[]
  enrollments: { courseId: string; studentId: string }[]; submissions: AcademicSubmission[]; projects: AcademicProject[]
}
export type AcademicWorkCounts = { required: number; received: number; awaitingReview: number; graded: number; returned: number; missing: number }
type CardBase = {
  key: string; sourceId: string; kind: 'assignment' | 'project'; courseId: string; courseName: string
  title: string; priority: AcademicPriority; dueAt: string | null; href: string
  flags: ('overdue' | 'needs_revision' | 'needs_follow_up')[]; counts: AcademicWorkCounts | null
  memberCount?: number
}
export type AcademicWorkCard = CardBase & (
  { role: 'student'; state: 'todo' | 'submitted' | 'completed' }
  | { role: 'instructor'; state: 'waiting' | 'needs_action' | 'completed' }
)
