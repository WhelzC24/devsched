import type { Task } from '../../hooks/useTasks'

export function canManagePersonalTask(task: Pick<Task, 'created_by' | 'project_id' | 'section_id'>, userId: string | undefined) {
  return Boolean(userId) && task.created_by === userId && !task.project_id && !task.section_id
}
