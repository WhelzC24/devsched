import { supabase } from '../../lib/supabase'
import type { CourseTask } from './courseWorkspaceTypes'

export type AssignmentUpdate = {
  id: string
  expectedUpdatedAt: string
  title: string
  description: string
  dueDate: string | null
  priority: string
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
