import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Button } from '@/components/ui/button'
import { Pill, type PillColor } from '@/components/base/badges/pill'
import { Select, SelectItem } from '@/components/base/select/select'
import { formatProjectDeadline, isProjectDeadlineDueSoon, isProjectTaskOpen, projectDeadlineTime } from './projectStatus'
import { availableProjectStages, canEditProjectTask, canMoveProjectTask, type ProjectCapabilities } from './projectPermissions'
import type { ProjectMember, ProjectTask } from './projectWorkspaceTypes'

const filters = [
  { id: 'mine', label: 'My tasks', empty: 'No tasks are assigned to you.' },
  { id: 'all', label: 'All tasks', empty: 'No project tasks yet.' },
  { id: 'soon', label: 'Due soon', empty: 'No open tasks due in the next three days.' },
  { id: 'overdue', label: 'Overdue', empty: 'No overdue tasks.' },
] as const

type TaskFilter = typeof filters[number]['id']

const statuses = {
  todo: { label: 'To do', color: 'neutral' },
  in_progress: { label: 'In progress', color: 'info' },
  under_review: { label: 'Under review', color: 'warning' },
  completed: { label: 'Done', color: 'success' },
  cancelled: { label: 'Cancelled', color: 'neutral' },
} satisfies Record<ProjectTask['status'], { label: string; color: PillColor }>


const priorityColors = { low: 'success', medium: 'neutral', high: 'warning', critical: 'error' } satisfies Record<ProjectTask['priority'], PillColor>

type StatusHandler = (taskId: string, status: ProjectTask['status']) => Promise<void>

type ListProps = {
  tasks: ProjectTask[]
  members: ProjectMember[]
  now: Date
  userId?: string
  defaultToMine: boolean
  linkedTaskId: string | null
  onClearTaskLink: () => void
  capabilities: ProjectCapabilities
  headingRef: RefObject<HTMLHeadingElement | null>
  onStatusChange: StatusHandler
  onEdit: (task: ProjectTask) => void
}

export function ProjectTaskList({ tasks, members, now, userId, defaultToMine, linkedTaskId, onClearTaskLink, capabilities, headingRef, onStatusChange, onEdit }: ListProps) {
  const [choice, setChoice] = useState<TaskFilter>()
  const pendingStatus = useRef(new Set<string>())
  const [changingTasks, setChangingTasks] = useState<ReadonlySet<string>>(() => new Set())

  async function updateStatus(taskId: string, status: ProjectTask['status']) {
    if (pendingStatus.current.has(taskId)) return
    pendingStatus.current.add(taskId)
    setChangingTasks(new Set(pendingStatus.current))
    try {
      await onStatusChange(taskId, status)
    } finally {
      pendingStatus.current.delete(taskId)
      setChangingTasks(new Set(pendingStatus.current))
    }
  }
  const linkedTask = linkedTaskId ? tasks.find(task => task.id === linkedTaskId) : undefined
  const hasStudentMembership = members.some(member => member.user_id === userId)
  const defaultFilter = hasStudentMembership && defaultToMine && (!linkedTask || linkedTask.assigned_to === userId) ? 'mine' : 'all'
  const filter = !linkedTaskId && choice && (choice !== 'mine' || hasStudentMembership) ? choice : defaultFilter
  const filteredTasks = tasks.filter(task => {
    if (filter === 'all') return true
    if (filter === 'mine') return task.assigned_to === userId
    const due = projectDeadlineTime(task.due_date)
    if (!isProjectTaskOpen(task.status) || due === null) return false
    return filter === 'overdue' ? due < now.getTime() : isProjectDeadlineDueSoon(due, now)
  })

  const profiles = new Map(members.map(member => [member.user_id, member.profiles]))

  return (
    <>
      <div role="group" aria-label="Filter project tasks" className="tw:flex tw:flex-wrap tw:gap-2 tw:mb-4">
        {filters.filter(({ id }) => id !== 'mine' || hasStudentMembership).map(({ id, label }) => (
          <Button key={id} size="sm" variant={filter === id ? 'default' : 'outline'} className="tw:min-h-11 tw:rounded-full tw:px-4"
            aria-pressed={filter === id} onClick={() => {
              setChoice(id)
              if (linkedTaskId) onClearTaskLink()
            }}>{label}</Button>
        ))}
      </div>
      {filteredTasks.length === 0 ? (
        <p className="tw:rounded-lg tw:border tw:border-dashed tw:bg-muted/30 tw:px-4 tw:py-8 tw:text-center tw:mb-0 tw:text-sm tw:text-muted-foreground" role="status">
          {filters.find(item => item.id === filter)?.empty}
        </p>
      ) : (
        <ul aria-label="Project task list" className="ds-project-task-list">
          {filteredTasks.map(task => {
            const profile = task.assigned_to ? profiles.get(task.assigned_to) ?? (task.profiles?.id === task.assigned_to ? task.profiles : null) : null
            const assignee = task.assigned_to ? profile?.full_name || profile?.email || 'Student' : 'Unassigned'
            const due = projectDeadlineTime(task.due_date)
            return (
              <li key={task.id}>
                <ProjectTaskRow task={task} assignee={assignee} isMine={task.assigned_to === userId}
                  overdue={isProjectTaskOpen(task.status) && due !== null && due < now.getTime()}
                  isLinked={task.id === linkedTaskId} hideClosed={filter === 'soon' || filter === 'overdue'} headingRef={headingRef}
                  changingStatus={changingTasks.has(task.id)}
                  availableStages={canMoveProjectTask(task, userId, capabilities) ? availableProjectStages(task.status, capabilities.canMoveAnyTask) : []}
                  onEdit={canEditProjectTask(task, userId, capabilities) ? onEdit : undefined} onStatusChange={updateStatus} />
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

function ProjectTaskRow({ task, assignee, isMine, overdue, isLinked, hideClosed, headingRef, availableStages, changingStatus, onStatusChange, onEdit }: {
  task: ProjectTask
  assignee: string
  isMine: boolean
  overdue: boolean
  isLinked: boolean
  hideClosed: boolean
  headingRef: RefObject<HTMLHeadingElement | null>
  availableStages: ReturnType<typeof availableProjectStages>
  changingStatus: boolean
  onStatusChange: StatusHandler
  onEdit?: (task: ProjectTask) => void
}) {
  const rowId = `project-task-${task.id}`
  const statusId = `${rowId}-status`
  const currentStatus = task.status ?? 'todo'
  const status = statuses[currentStatus]
  const action = currentStatus === 'todo' ? 'Start task' : 'Mark done'
  const actionStatus = currentStatus === 'todo' ? 'in_progress' : 'completed'

  const rowRef = useRef<HTMLElement>(null)
  const statusRef = useRef<HTMLSelectElement>(null)
  const restoreStatusFocus = useRef(false)
  useLayoutEffect(() => {
    if (changingStatus || !restoreStatusFocus.current) return
    restoreStatusFocus.current = false
    if (document.activeElement === rowRef.current) statusRef.current?.focus({ preventScroll: true })
  }, [changingStatus, currentStatus])

  async function changeStatus(next: ProjectTask['status']) {
    if (changingStatus || task.status === next) return
    if (next === 'completed' && hideClosed) {
      headingRef.current?.focus({ preventScroll: true })
    } else if (next === 'completed' || document.activeElement === statusRef.current) {
      restoreStatusFocus.current = true
      rowRef.current?.focus({ preventScroll: true })
    }
    await onStatusChange(task.id, next)
  }

  return (
    <article ref={rowRef} id={rowId} tabIndex={-1} aria-labelledby={`${rowId}-title`} data-linked={isLinked || undefined} className="ds-project-task-row">
      <div className="ds-project-task-summary">
        <h3 id={`${rowId}-title`} className="tw:font-semibold tw:text-sm tw:mb-0">{task.title}</h3>
        {task.description && <p className="tw:mt-1 tw:mb-0 tw:text-sm tw:text-muted-foreground tw:whitespace-pre-line">{task.description}</p>}
        <div className="tw:mt-2 tw:flex tw:flex-wrap tw:items-center tw:gap-x-3 tw:gap-y-1 tw:text-xs tw:text-muted-foreground">
          <span>{isMine ? 'Assigned to you' : assignee === 'Unassigned' ? assignee : `Assigned to ${assignee}`}</span>
          <span className={overdue ? 'tw:text-destructive tw:font-medium' : undefined}>
            {task.due_date ? <>{overdue ? 'Overdue' : 'Due'} <time dateTime={task.due_date}>{formatProjectDeadline(task.due_date)}</time></> : 'No due date'}
          </span>
          <Pill size="sm" color={priorityColors[task.priority]}>{task.priority} priority</Pill>
          {task.offlineMutationState && <Pill size="sm" color={task.offlineMutationState === 'needs-attention' ? 'error' : 'warning'}>{task.offlineMutationState === 'needs-attention' ? 'Sync issue' : 'Saving'}</Pill>}
        </div>
      </div>
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
        {availableStages.length > 1 ? (
          <>
            <Select ref={statusRef} id={statusId} aria-label={`Status for ${task.title}`} disabled={changingStatus}
              className="tw:w-auto tw:max-w-full tw:[&>select]:min-h-11" value={currentStatus}
              onChange={event => void changeStatus(event.target.value as ProjectTask['status'])}>
              {availableStages.map(value => <SelectItem key={value} id={value} label={statuses[value].label} />)}
            </Select>
            {isProjectTaskOpen(task.status) && <Button size="sm" className="tw:min-h-11 tw:rounded-full tw:px-4" aria-label={`${action}: ${task.title}`}
              aria-disabled={changingStatus || undefined} onClick={() => void changeStatus(actionStatus)}>{action}</Button>}
          </>
        ) : <Pill size="sm" color={status.color}>{status.label}</Pill>}
        {onEdit && <Button size="sm" variant="outline" className="tw:min-h-11 tw:rounded-full tw:px-4"
          aria-label={`Edit task: ${task.title}`} onClick={() => onEdit(task)}>Edit</Button>}
      </div>
    </article>
  )
}
