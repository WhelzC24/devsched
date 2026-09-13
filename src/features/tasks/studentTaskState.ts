import type { Task, TaskStatus } from '../../hooks/useTasks'

export type SubmissionState = 'submitted' | 'returned' | 'graded'
export type StudentTaskView = Task & { effectiveStatus: TaskStatus; submissionStatus: SubmissionState | null }

export function deriveStudentTaskState(task: Pick<Task, 'status' | 'section_id' | 'project_id'>, submission: SubmissionState | null): Pick<StudentTaskView, 'effectiveStatus' | 'submissionStatus'> {
  if (!task.section_id || task.project_id || task.status === 'cancelled') return { effectiveStatus: task.status, submissionStatus: null }
  const statuses: Record<SubmissionState, TaskStatus> = { submitted: 'under_review', returned: 'todo', graded: 'completed' }
  return { effectiveStatus: submission ? statuses[submission] : task.status, submissionStatus: submission }
}

export function taskDisplayStatus(task: { status: string; effectiveStatus?: string }) {
  return task.effectiveStatus ?? task.status
}

export function needsStudentAction(task: { status: string; effectiveStatus?: string; submissionStatus?: SubmissionState | null }) {
  return !['completed', 'cancelled'].includes(taskDisplayStatus(task)) && task.submissionStatus !== 'submitted'
}
