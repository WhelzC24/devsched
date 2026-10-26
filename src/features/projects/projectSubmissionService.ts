import { supabase } from '../../lib/supabase'
import { offlineStore } from '../../lib/offline/offlineStore'
import type { ProjectSubmissionResult } from './projectWorkspaceTypes'

export type ProjectSubmissionReadiness = { completed: number; cancelled: number; open: number }
export async function getProjectSubmissionReadiness(projectId: string): Promise<ProjectSubmissionReadiness> {
  const query = () => supabase.from('tasks').select('id', { count: 'exact', head: true }).eq('project_id', projectId)
  const results = await Promise.all([query().eq('status', 'completed'), query().eq('status', 'cancelled'), query().not('status', 'in', '(completed,cancelled)')])
  for (const result of results) {
    if (result.error) throw result.error
    if (typeof result.count !== 'number' || !Number.isFinite(result.count) || result.count < 0) throw new Error('Project task counts are unavailable. Please retry.')
  }
  return { completed: results[0].count!, cancelled: results[1].count!, open: results[2].count! }
}
export async function hasPendingProjectTaskChanges(accountId: string, projectId: string) {
  const mutations = await offlineStore.listMutations(accountId)
  return mutations.some(mutation => mutation.kind === 'project-task' && mutation.payload && typeof mutation.payload === 'object' && 'projectId' in mutation.payload && mutation.payload.projectId === projectId)
}
export async function transitionProjectSubmission(projectId: string, action: 'submit' | 'unsubmit', expectedRevision: number, operationId: string): Promise<ProjectSubmissionResult> {
  const { data, error } = await supabase.rpc('set_project_submission', { p_project_id: projectId, p_action: action, p_expected_revision: expectedRevision, p_operation_id: operationId })
  if (error) throw error
  if (!data) throw new Error('Project submission result is unavailable. Retry the same request.')
  return data as ProjectSubmissionResult
}
