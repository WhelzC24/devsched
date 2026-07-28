export type TaskContextInput = {
  section_id: string | null
  project_id: string | null
}

export function taskContextLabel(task: TaskContextInput) {
  if (task.section_id) return 'Course Assignment'
  if (task.project_id) return 'Project Task'
  return 'Personal Task'
}
