import { supabase } from '../../lib/supabase'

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
