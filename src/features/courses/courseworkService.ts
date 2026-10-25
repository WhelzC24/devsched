import { supabase } from '../../lib/supabase'
import type { AssignmentSubmission, CourseTask } from './courseWorkspaceTypes'

export type AssignmentUpdate = {
  id: string
  expectedUpdatedAt: string
  title: string
  description: string
  dueDate: string | null
  priority: string
}

export type SubmissionUpdate = {
  taskId: string; expectedUpdatedAt: string | null; content: string; attachmentIds: string[]; operationId: string
}
export async function submitCourseAssignment(input: SubmissionUpdate): Promise<AssignmentSubmission> {
  const { data, error } = await supabase.rpc('submit_course_assignment', {
    p_task_id: input.taskId, p_expected_updated_at: input.expectedUpdatedAt,
    p_content: input.content, p_attachment_ids: input.attachmentIds, p_operation_id: input.operationId,
  })
  if (error) throw new Error(error.message)
  if (!data) throw new Error('Submission confirmation was unavailable. Retry to check the saved result.')
  return data as AssignmentSubmission
}

export async function reviewCourseSubmission(submission: AssignmentSubmission, grade: string, feedback: string): Promise<AssignmentSubmission> {
  if (grade.trim() && (!Number.isFinite(Number(grade)) || Number(grade) < 0)) throw new Error('Enter a valid nonnegative score.')
  const { data, error } = await supabase.rpc('review_course_submission', {
    p_id: submission.id, p_expected_updated_at: submission.updated_at,
    p_status: grade.trim() ? 'graded' : 'returned', p_grade: grade.trim() ? Number(grade) : null, p_feedback: feedback,
  })
  if (error) throw new Error(error.message)
  if (!data) throw new Error('Review confirmation is unavailable. Reload before retrying.')
  return data as AssignmentSubmission
}

export async function updateCourseAssignment(input: AssignmentUpdate): Promise<CourseTask> {
  const { data, error } = await supabase.rpc('update_course_assignment', {
    p_id: input.id, p_expected_updated_at: input.expectedUpdatedAt,
    p_title: input.title, p_description: input.description,
    p_due_date: input.dueDate, p_priority: input.priority,
  })
  if (error) throw new Error(error.message)
  if (!data) throw new Error('The assignment was not returned. Reload before retrying.')
  return data as CourseTask
}
