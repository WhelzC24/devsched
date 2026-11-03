export type Profile = { id: string; full_name: string | null; email: string | null; role?: string | null; avatar_url?: string | null }
export type ProjectSubmissionState = 'in_progress' | 'submitted'
export type ProjectSubmissionSnapshot = {
  submission_state?: ProjectSubmissionState
  submission_revision?: number
  submitted_by?: string | null
  submitted_at?: string | null
  submitted_by_name?: string | null
  review_outcome?: 'accepted' | 'returned' | null
  review_revision?: number | null
  review_feedback?: string | null
  reviewed_by?: string | null
  reviewed_at?: string | null
}
export type ProjectReviewEvent = { id: string; project_id: string; operation_id: string; actor_id: string | null; outcome: 'accepted' | 'returned'; reviewed_revision: number; applied_revision: number; feedback: string; created_at: string }
export type ProjectReviewResult = ProjectSubmissionSnapshot & { project_id: string; submission_state: ProjectSubmissionState; submission_revision: number; review_outcome: 'accepted' | 'returned'; review_revision: number; replayed: boolean; outcome: ProjectReviewEvent }
export type ProjectSubmissionEvent = {
  id: string; project_id: string; operation_id: string; actor_id: string | null
  action: 'submit' | 'unsubmit'; expected_revision: number; submission_revision: number
  completed_tasks: number; cancelled_tasks: number; created_at: string; actor_name?: string | null
}
export type ProjectSubmissionResult = {
  project_id: string; submission_state: ProjectSubmissionState; submission_revision: number
  submitted_by: string | null; submitted_at: string | null
  completed_tasks: number; cancelled_tasks: number; open_tasks: number; replayed: boolean
  outcome: ProjectSubmissionEvent
}
export type CourseSection = { id: string; name: string; code: string | null; year_level: string | null; section: string | null; instructor_id: string; archived_at?: string | null }
export type Project = ProjectSubmissionSnapshot & { id: string; name: string; description: string | null; status: string | null; due_date: string | null; archived_at: string | null; project_type: 'individual' | 'group'; section_id: string | null; created_by: string; profiles: Profile | null; course_sections: CourseSection | null }
export type ProjectQueryRow = Omit<Project, 'profiles' | 'course_sections'> & { course_sections: CourseSection | CourseSection[] | null }
export type ProjectMember = { id: string; project_id: string; user_id: string; role: string | null; joined_at: string; profiles: Profile | null }
export type ProjectTask = { id: string; title: string; description: string | null; status: 'todo' | 'in_progress' | 'under_review' | 'completed' | 'cancelled'; priority: 'low' | 'medium' | 'high' | 'critical'; due_date: string | null; assigned_to: string | null; created_by: string | null; updated_at: string; profiles: Profile | null; offlineMutationState?: 'pending' | 'needs-attention' | 'draft' }
export type ProjectComment = { id: string; body: string; created_at: string; updated_at: string; author_id: string; profiles: Profile | null; offlineMutationState?: 'pending' | 'needs-attention' | 'draft' }
export type ProjectAnnouncement = { id: string; project_id: string; title: string; body: string; created_at: string; updated_at: string; author_id: string; profiles: Profile | null }
export type ProjectActivity = { id: string; action: string; summary: string; created_at: string; actor_id: string | null; profiles: Profile | null }
export type LeaderTransferRequest = { id: string; project_id: string; requested_by: string; requested_to: string; status: 'pending' | 'accepted' | 'declined' | 'cancelled'; created_at: string; requester: Profile | null; replacement: Profile | null }
export type TaskForm = { title: string; description: string; dueDate: string; priority: ProjectTask['priority']; assignedTo: string }
export type InviteForm = { userId: string; role: 'member' }
export type EnrollmentStudentRow = { student_id: string }
