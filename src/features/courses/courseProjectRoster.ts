import { supabase } from '../../lib/supabase'

type CourseProjectCreateInput = {
  sectionId: string
  name: string
  projectType: 'individual' | 'group'
  dueDate: string | null
  memberIds: string[]
  leaderId: string
}

export async function createCourseProjectWithRoster(input: CourseProjectCreateInput) {
  const { data, error } = await supabase.rpc('create_course_project', {
    p_section_id: input.sectionId,
    p_name: input.name,
    p_project_type: input.projectType,
    p_due_date: input.dueDate,
    p_member_ids: input.memberIds,
    p_leader_id: input.leaderId || null,
  })
  if (error) throw error
  return data as string
}

export async function createIndividualCourseProjects(input: {
  sectionId: string
  names: string[]
  dueDate: string | null
  studentIds: string[]
}) {
  const { data, error } = await supabase.rpc('create_individual_course_projects', {
    p_section_id: input.sectionId,
    p_names: input.names,
    p_due_date: input.dueDate,
    p_student_ids: input.studentIds,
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
