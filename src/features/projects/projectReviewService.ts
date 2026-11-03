import { supabase } from '../../lib/supabase'
import type { ProjectReviewEvent, ProjectReviewResult } from './projectWorkspaceTypes'

export async function reviewCourseProject(input: { projectId: string; action: 'accept' | 'return'; expectedRevision: number; operationId: string; feedback: string }): Promise<ProjectReviewResult> {
  const { data, error } = await supabase.rpc('review_course_project', { p_project_id: input.projectId, p_action: input.action, p_expected_revision: input.expectedRevision, p_operation_id: input.operationId, p_feedback: input.feedback })
  if (error) throw error
  if (!data) throw new Error('Review confirmation is unavailable. Retry the same request.')
  return data as ProjectReviewResult
}
export async function loadProjectReviewHistory(projectId: string, beforeRevision?: number): Promise<ProjectReviewEvent[]> {
  let query = supabase.from('project_review_events').select('id, project_id, operation_id, actor_id, outcome, reviewed_revision, applied_revision, feedback, created_at').eq('project_id', projectId).order('applied_revision', { ascending: false }).limit(20)
  if (beforeRevision !== undefined) query = query.lt('applied_revision', beforeRevision)
  const { data, error } = await query
  if (error) throw error
  if (!data) throw new Error('Review history is unavailable. Please retry.')
  return data as ProjectReviewEvent[]
}
