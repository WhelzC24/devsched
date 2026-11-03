import { supabase } from '../../lib/supabase'
import type { EligibleStudent } from './automaticGrouping'

export type AutomaticGroupingContext = { snapshot: string; students: EligibleStudent[] }

export async function loadAutomaticGroupingContext(courseId: string): Promise<AutomaticGroupingContext> {
  const { data, error } = await supabase.rpc('get_automatic_grouping_context', { p_course_id: courseId })
  if (error) throw error
  if (!data || typeof data.snapshot !== 'string' || !Array.isArray(data.students)) throw new Error('Grouping eligibility was not confirmed. Please retry.')
  return data as AutomaticGroupingContext
}

export async function createAutomaticCourseGroups(input: {
  courseId: string; operationId: string; snapshot: string; dueDate: string | null
  groups: { name: string; memberIds: string[]; leaderId: string }[]
}): Promise<string[]> {
  const { data, error } = await supabase.rpc('create_automatic_course_groups', {
    p_course_id: input.courseId, p_operation_id: input.operationId, p_snapshot: input.snapshot,
    p_groups: input.groups, p_due_date: input.dueDate,
  })
  if (error) throw error
  if (!Array.isArray(data) || data.length !== input.groups.length || data.some(id => typeof id !== 'string')) throw new Error('Group creation was not confirmed. Retry the same preview.')
  return data
}

type CourseProjectCreateInput = {
  operationId: string
  sectionId: string
  name: string
  projectType: 'individual' | 'group'
  dueDate: string | null
  memberIds: string[]
  leaderId: string
}

export async function createCourseProjectWithRoster(input: CourseProjectCreateInput) {
  const { operationId, sectionId, ...request } = input
  const { data, error } = await supabase.rpc('create_course_projects_once', {
    p_operation_id: operationId,
    p_section_id: sectionId,
    p_request: { kind: 'group', ...request },
  })
  if (error) throw error
  return (data as string[])[0]
}

export async function createIndividualCourseProjects(input: {
  operationId: string
  sectionId: string
  names: string[]
  dueDate: string | null
  studentIds: string[]
}) {
  const { operationId, sectionId, ...request } = input
  const { data, error } = await supabase.rpc('create_course_projects_once', {
    p_operation_id: operationId,
    p_section_id: sectionId,
    p_request: { kind: 'individual', ...request },
  })
  if (error) throw error
  return data as string[]
}

export async function persistCourseProjectRoster(projectId: string, memberIds: string[], leaderId: string) {
  const { error } = await supabase.rpc('update_course_project_roster', {
    p_project_id: projectId,
    p_member_ids: memberIds,
    p_leader_id: leaderId,
  })
  if (error) throw error
}
