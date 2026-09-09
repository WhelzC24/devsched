export type TaskDragCandidate = {
  created_by: string | null
  assigned_to: string | null
}

export function canDragTask(task: TaskDragCandidate, userId: string | undefined) {
  return Boolean(userId) && (task.created_by === userId || task.assigned_to === userId)
}
