import { UserRound } from 'lucide-react'

type TaskAssigneeDetailProps = {
  projectId: string | null | undefined
  projectSectionId: string | null | undefined
  taskSectionId?: string | null
  assigneeName: string | null | undefined
  showOnPersonalProject?: boolean
  className?: string
}

export function TaskAssigneeDetail({ projectId, projectSectionId, taskSectionId, assigneeName, showOnPersonalProject = false, className = '' }: TaskAssigneeDetailProps) {
  const isCourseAssignment = Boolean(taskSectionId && !projectId)
  const isCourseProjectTask = Boolean(projectId && projectSectionId)
  const isVisiblePersonalProjectTask = Boolean(projectId && !projectSectionId && showOnPersonalProject)
  if (!isCourseAssignment && !isCourseProjectTask && !isVisiblePersonalProjectTask) return null

  const label = assigneeName ? `Assigned to ${assigneeName}` : isCourseAssignment ? 'Assigned to class' : 'Unassigned'

  return (
    <span
      data-ds-ui=""
      className={`d-flex align-items-center gap-1 text-truncate ${className}`.trim()}
      style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}
      title={label}
    >
      <UserRound size={12} className="tw:shrink-0" aria-hidden="true" />
      <span className="tw:truncate">{label}</span>
    </span>
  )
}
