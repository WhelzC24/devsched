export type TaskScope = 'personal' | 'course_assignment' | 'project'

export type TaskScopeInput = {
  project_id: string | null
  section_id: string | null
}

export type WorkloadTask = TaskScopeInput & {
  created_by: string | null
  assigned_to: string | null
}

export type WorkloadActor = {
  id: string
  role: 'student' | 'instructor' | 'admin'
}

export function taskScope(task: TaskScopeInput): TaskScope {
  if (task.project_id) return 'project'
  if (task.section_id) return 'course_assignment'
  return 'personal'
}

export function taskScopeLabel(task: TaskScopeInput) {
  return {
    personal: 'Personal Task',
    course_assignment: 'Course Assignment',
    project: 'Project Task',
  }[taskScope(task)]
}

export function isTaskInRoleWorkload(task: WorkloadTask, actor: WorkloadActor) {
  const scope = taskScope(task)
  if (actor.role !== 'student') return scope === 'personal' && task.created_by === actor.id
  if (scope === 'personal') return task.created_by === actor.id
  if (scope === 'course_assignment') return true
  return task.created_by === actor.id || task.assigned_to === actor.id
}
