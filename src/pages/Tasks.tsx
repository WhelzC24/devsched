import { Button as UiButton } from '@/components/ui/button'
import '../features/tasks/task-overviews.css'
import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import useTasks from '../hooks/useTasks'
import useAuth from '../hooks/useAuth'
import { useCreationNavigation, type CreationContext } from '../hooks/useCreationNavigation'
import { formatDistanceToNow, parseISO } from 'date-fns'
import { Card } from '../components/base/card/card'
import { statusEdgeClass } from '../components/statusEdge'
import { Pill } from '../components/base/badges/pill'
import { Button } from '../components/base/buttons/button'
import { Input, InputBase } from '../components/base/input/input'
import { Textarea } from '../components/base/textarea/textarea'
import { Select, SelectItem } from '../components/base/select/select'
import { Label } from '../components/base/input/label'
import { SegmentedControl } from '../components/application/tabs/segmented-control'
import { Modal } from '../components/base/modal/modal'
import { Plus, Search, Clock, AlertCircle, CheckCircle2, User, X } from 'lucide-react'
import {
  DndContext,
  DragOverlay,
  closestCenter,
  useDraggable,
  useDroppable,
} from '@dnd-kit/core'
import type { DragEndEvent, DragStartEvent, DraggableAttributes, DraggableSyntheticListeners } from '@dnd-kit/core'
import { useDragSensors, DRAG_TOUCH_STYLE } from '../hooks/useDragSensors'
import useOnlineStatus from '../hooks/useOnlineStatus'
import type { Task, TaskStatus, TaskPriority } from '../hooks/useTasks'
import { taskContextLabel } from '../features/academic/taskContext'
import { toast } from 'sonner'
import { KanbanSkeleton } from '../components/Skeleton'
import { canDragTask } from '../lib/taskDragPermission'
import { compareTaskPriority } from '../lib/taskPriority'
import { PersonalTaskEditor } from '../features/tasks/PersonalTaskEditor'
import { canManagePersonalTask } from '../features/tasks/personalTaskPermissions'
import { needsStudentAction, taskDisplayStatus } from '../features/tasks/studentTaskState'
import { TaskLoadError } from '../features/tasks/TaskLoadError'
import { PageLayout } from '../components/PageLayout'
import { PageSidebar } from '../components/PageSidebar'
import { TaskAssigneeDetail } from '../features/tasks/TaskAssigneeDetail'
import { useLinkedElementFocus, taskWorkspaceHref } from '../features/tasks/taskNavigation'
import { AcademicWorkBoard } from '../features/workload/AcademicWorkBoard'
import { useAcademicWork } from '../features/workload/useAcademicWork'
import type { AcademicActor } from '../features/workload/academicWorkTypes'
import { TaskPriorityQuadrants } from '../features/tasks/TaskPriorityQuadrants'


const COLUMNS = [
  { id: 'todo', title: 'To Do', icon: Clock, count: 0 },
  { id: 'in_progress', title: 'In Progress', icon: AlertCircle, count: 0 },
  { id: 'under_review', title: 'Under Review', icon: User, count: 0 },
  { id: 'completed', title: 'Completed', icon: CheckCircle2, count: 0 },
]

const PRIORITY_PILL_COLOR: Record<string, 'error' | 'warning' | 'success'> = {
  critical: 'error',
  high: 'error',
  medium: 'warning',
  low: 'success',
}

/** Clamp long text to two lines — no Bootstrap utility for this, so it's a small shared inline style. */
const clamp2: React.CSSProperties = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }

/** Task card body — shared between the in-column card and its `DragOverlay` clone. */
function TaskCardBody({ task, editable = true, currentUserId }: { task: Task; editable?: boolean; currentUserId?: string }) {
  const accessLabel = task.offlineMutationState === 'draft' ? 'Local draft' : task.project_id
    ? task.assigned_to === currentUserId ? 'Your task' : editable ? 'Manage' : 'View only'
    : editable ? 'Your task' : 'View only'
  const accessColor = accessLabel === 'Your task' ? 'success' : accessLabel === 'Manage' || accessLabel === 'Local draft' ? 'info' : 'neutral'
  return (
    <>
      <h4 className="tw:font-semibold tw:mb-2" style={{ ...clamp2, fontSize: '.875rem', color: 'var(--foreground)', lineHeight: 1.375 }}>{task.title}</h4>

      {task.description && <p className="tw:mb-2" style={{ ...clamp2, fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>{task.description}</p>}

      <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:mt-2 tw:pt-2 tw:border-t" style={{ borderColor: 'var(--border)' }}>
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
          <Pill color={PRIORITY_PILL_COLOR[task.priority] || 'neutral'} size="sm" uppercase className={task.priority === 'critical' ? 'fw-bold' : undefined}>
            {task.priority ? task.priority.toUpperCase() : 'NORMAL'}
          </Pill>
          <Pill color={accessColor} size="sm">{accessLabel}</Pill>
          {task.offlineMutationState === 'pending' && <Pill color="warning" size="sm">Saved locally</Pill>}
          {task.offlineMutationState === 'needs-attention' && <Pill color="error" size="sm">Sync needs attention</Pill>}
          {task.submissionStatus && <Pill color="neutral" size="sm">{task.submissionStatus === 'graded' ? 'Graded' : task.submissionStatus === 'returned' ? 'Returned' : 'Submitted'}</Pill>}
        </div>
        {task.due_date && (
          <div className="tw:flex tw:items-center tw:gap-1 tw:shrink-0 tw:whitespace-nowrap" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>
            <Clock style={{ width: 12, height: 12 }} />
            <span>
              {formatDistanceToNow(typeof task.due_date === 'string' ? parseISO(task.due_date) : new Date(task.due_date), {
                addSuffix: true,
              })}
            </span>
          </div>
        )}
      </div>

      <div className="tw:flex tw:items-center tw:gap-2 tw:mt-2">
        <div className="tw:flex tw:items-center tw:justify-center tw:rounded-full tw:font-semibold tw:shrink-0" style={{ width: 20, height: 20, fontSize: '0.5rem', backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)' }}>
          {task.section_id ? 'CA' : task.project_id ? 'PT' : 'PS'}
        </div>
        <span className="tw:truncate" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>{taskContextLabel(task)}</span>
      </div>
      <TaskAssigneeDetail
        className="tw:mt-2"
        projectId={task.project_id}
        projectSectionId={task.projectSectionId}
        taskSectionId={task.section_id}
        assigneeName={task.assigneeName}
        showOnPersonalProject={task.assigned_to !== currentUserId}
      />
    </>
  )
}

type DraggableTaskRenderArgs = {
  setNodeRef: (element: HTMLElement | null) => void
  style: React.CSSProperties
  attributes: DraggableAttributes
  listeners: DraggableSyntheticListeners
  isDragging: boolean
}

/** Thin render-prop wrapper around `useDraggable` so the hook can be called per-card inside a `.map()`. */
function DraggableTask({ id, disabled, children }: { id: string; disabled: boolean; children: (args: DraggableTaskRenderArgs) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id, disabled })
  // No `transform` here on purpose. This board renders a `DragOverlay`, which is the
  // element that follows the pointer; also translating the source card meant two cards
  // moved at once — the dimmed original sliding under the overlay clone. The source
  // stays put as a placeholder and only dims, so the column keeps its layout while the
  // overlay does the travelling.
  const style: React.CSSProperties = {
    ...DRAG_TOUCH_STYLE,
    ...(isDragging ? { opacity: 0.4 } : {}),
  }
  return <>{children({ setNodeRef, style, attributes, listeners, isDragging })}</>
}

/** Thin render-prop wrapper around `useDroppable` so the hook can be called per-column inside a `.map()`. */
function DroppableColumn({
  id,
  children,
}: {
  id: string
  children: (args: { setNodeRef: (element: HTMLElement | null) => void; isOver: boolean }) => React.ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return <>{children({ setNodeRef, isOver })}</>
}

function PersonalTasks({ priorityView }: { priorityView: boolean }) {
  const { tasks, createTask, updateTask, deleteTask, publishDraft, discardDraft, loading, error, refresh } = useTasks(undefined, { includeLocalDrafts: true })
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const { user } = useAuth()
  const isOnline = useOnlineStatus()
  const location = useLocation()
  const navigate = useNavigate()
  const creationNavigation = useCreationNavigation({ accountId: user?.id, scopeKey: `tasks:${user?.role}` })
  const linkedTaskId = new URLSearchParams(location.search).get('task')
  const [search, setSearch] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const [showForm, setShowForm] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    status: 'todo' as TaskStatus,
    priority: 'medium' as TaskPriority,
    due_date: '',
  })
  const [creating, setCreating] = useState(false)
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null)
  const titleRef = useRef<HTMLInputElement>(null)

  const sensors = useDragSensors()

  useEffect(() => {
    const linkedTask = tasks.find(task => task.id === linkedTaskId)
    if (linkedTask && (linkedTask.project_id || linkedTask.section_id)) {
      navigate(taskWorkspaceHref(linkedTask), { replace: true })
    }
  }, [linkedTaskId, navigate, tasks])

  useLinkedElementFocus(
    `${location.key}:${linkedTaskId ?? ''}`,
    linkedTaskId ? `task-${linkedTaskId}` : null,
    !loading && Boolean(linkedTaskId && tasks.some(task => task.id === linkedTaskId)),
  )

  useEffect(() => {
    if (new URLSearchParams(location.search).has('new')) {
      const id = setTimeout(() => setShowForm(true), 0)
      return () => clearTimeout(id)
    }
  }, [location.search])

  useEffect(() => {
    if (new URLSearchParams(location.search).has('focus')) {
      searchRef.current?.focus()
      const url = new URL(window.location.href)
      url.searchParams.delete('focus')
      window.history.replaceState({}, '', url.toString())
    }
  }, [location.search])

  useEffect(() => {
    if (showForm) titleRef.current?.focus()
  }, [showForm])

  const workloadTasks = tasks.filter(task => canManagePersonalTask(task, user?.id))

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!formData.title.trim()) {
      setFormError('Task title is required')
      return
    }
    setCreating(true)
    setFormError(null)
    const creationContext = creationNavigation.begin()
    try {
      const options: Record<string, unknown> = {
        status: formData.status,
        priority: formData.priority,
        projectId: null,
        sectionId: null,
        assignedTo: null,
      }
      if (formData.description.trim()) options.description = formData.description.trim()
      if (formData.due_date) options.dueDate = formData.due_date
      const created = await createTask(formData.title.trim(), options)
      setShowForm(false)
      setFormData({ title: '', description: '', status: 'todo', priority: 'medium', due_date: '' })
      revealCreatedTask(creationContext, created.id)
    } catch (err) {
      setFormError((err as Error).message || 'Failed to create task')
    } finally {
      setCreating(false)
    }
  }

  function revealCreatedTask(context: CreationContext, id: string) {
    const params = new URLSearchParams(location.search)
    params.delete('new')
    params.delete('focus')
    params.delete('mode')
    params.set('task', id)
    creationNavigation.reveal(context, { id, href: `${location.pathname}?${params}`, elementId: `task-${id}`, label: 'Task' })
  }

  function clearTaskSelection() {
    if (!linkedTaskId) return
    const params = new URLSearchParams(location.search)
    params.delete('task')
    params.set('view', 'personal')
    navigate(`${location.pathname}${params.size ? `?${params}` : ''}`, { replace: true })
  }

  async function createSavedDraft(id: string) {
    if (creating) return
    const context = creationNavigation.begin()
    setCreating(true)
    try { await publishDraft(id); revealCreatedTask(context, id) }
    catch (error) { toast.error('Could not create task', { description: error instanceof Error ? error.message : 'Please try again.' }) }
    finally { setCreating(false) }
  }

  const filteredTasks = workloadTasks.filter((t) => {
    if (t.id === linkedTaskId) return true
    if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })
  const openTasks = filteredTasks.filter(task => task.offlineMutationState !== 'draft' && needsStudentAction(task))
  const visibleCount = priorityView ? openTasks.length : filteredTasks.length

  const columns = COLUMNS.map((col) => ({
    ...col,
    count: filteredTasks.filter((t) => taskDisplayStatus(t) === col.id).length,
  }))

  function getColumnTasks(columnId: string) {
    return filteredTasks
      .filter((t) => taskDisplayStatus(t) === columnId)
      .sort(compareTaskPriority)
  }

  const activeTask = activeTaskId ? (workloadTasks.find((t) => t.id === activeTaskId) ?? null) : null

  function handleDragStart(event: DragStartEvent) {
    setActiveTaskId(String(event.active.id))
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    setActiveTaskId(null)
    if (!over) return
    const taskId = String(active.id)
    const targetStatus = String(over.id) as TaskStatus
    const task = workloadTasks.find((t) => t.id === taskId)
    if (!task || task.status === targetStatus || task.offlineMutationState === 'draft') return
    if (!isOnline && (task.project_id || task.section_id)) return
    try {
      await updateTask(taskId, { status: targetStatus })
    } catch (err) {
      toast.error('Failed to move task', { description: (err as Error).message })
    }
  }

  return (
    <PageLayout
      sidebar={
        <PageSidebar title="Task tools"
          mobileToolbar={<>
            <Input ref={searchRef} icon={Search} placeholder="Search tasks..." aria-label="Search tasks" value={search} onChange={event => { setSearch(event.target.value); clearTaskSelection() }} className="tw:w-full" />
            <span className="tw:text-sm" style={{ color: 'var(--muted-foreground)' }}>{visibleCount} visible</span>
            <Button color="primary" size="sm" iconLeading={Plus} onClick={() => { setShowForm(true); setFormError(null) }}>Add Task</Button>
          </>}
        >
          <div className="tw:flex tw:flex-col tw:gap-4">
            <Card>
              <p className="ds-eyebrow tw:mb-2">Find tasks</p>
              <Input
                ref={searchRef}
                icon={Search}
                placeholder="Search tasks..."
                aria-label="Search tasks"
                value={search}
                onChange={(e) => { setSearch(e.target.value); clearTaskSelection() }}
                className="tw:w-full"
              />
            </Card>
            <Card>
              <p className="ds-eyebrow tw:mb-2">Visible tasks</p>
              <p className="tw:mb-4 tw:font-semibold" style={{ fontSize: '14px', color: 'var(--foreground)' }}>{visibleCount}</p>
              <Button color="primary" size="md" iconLeading={Plus} onClick={() => { setShowForm(true); setFormError(null) }} className="tw:w-full tw:justify-center">Add Task</Button>
            </Card>
          </div>
        </PageSidebar>
      }
    >
      <div data-ds-ui="" className="ds-task-region">
      <TaskLoadError error={error} onRetry={refresh} />
      {editingTask && <PersonalTaskEditor key={editingTask.id} task={editingTask} onSave={updateTask} onDelete={deleteTask} onClose={() => setEditingTask(null)} />}

      {/* Create Task Modal */}
      <Modal isOpen={showForm} onClose={() => setShowForm(false)} maxWidth={512} ariaLabelledBy="new-task-modal-title">
        <div className="tw:flex tw:items-center tw:justify-between tw:mb-6">
          <h2 id="new-task-modal-title" className="tw:text-2xl tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>New Task</h2>
          <UiButton variant="outline" onClick={() => setShowForm(false)} aria-label="Close" className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:rounded-lg tw:p-2" style={{ color: 'var(--muted-foreground)' }}>
            <X style={{ width: 20, height: 20 }} />
          </UiButton>
        </div>

        <form onSubmit={handleCreate} className="tw:flex tw:flex-col tw:gap-4">
          <Input
            label="Title"
            placeholder="What needs to be done?"
            value={formData.title}
            onChange={(e) => setFormData(f => ({ ...f, title: e.target.value }))}
            ref={titleRef}
            isRequired
          />

          <Textarea
            label="Description"
            placeholder="Optional details..."
            rows={3}
            value={formData.description}
            onChange={(e) => setFormData(f => ({ ...f, description: e.target.value }))}
          />

          <div className="ds-overview-grid ds-overview-cols-2 ds-overview-gap-3">
            <div className="ds-overview-cell">
              <Select
                label="Status"
                value={formData.status}
                onChange={(e) => setFormData(f => ({ ...f, status: e.target.value as TaskStatus }))}
              >
                <SelectItem id="todo" label="To Do" />
                <SelectItem id="in_progress" label="In Progress" />
                <SelectItem id="under_review" label="Under Review" />
                <SelectItem id="completed" label="Completed" />
              </Select>
            </div>
            <div className="ds-overview-cell">
              <Select
                label="Priority"
                value={formData.priority}
                onChange={(e) => setFormData(f => ({ ...f, priority: e.target.value as TaskPriority }))}
              >
                <SelectItem id="low" label="Low" />
                <SelectItem id="medium" label="Medium" />
                <SelectItem id="high" label="High" />
                <SelectItem id="critical" label="Critical" />
              </Select>
            </div>
          </div>

          <div className="tw:flex tw:flex-col tw:gap-1 tw:w-full">
            <Label htmlFor="task-due-date">Due Date</Label>
            <InputBase
              id="task-due-date"
              type="date"
              value={formData.due_date}
              onChange={(e) => setFormData(f => ({ ...f, due_date: e.target.value }))}
            />
          </div>

          {formError && (
            <div className="tw:rounded-lg tw:border tw:px-4 tw:py-2" style={{ fontSize: '0.75rem', color: 'var(--destructive)', backgroundColor: 'color-mix(in srgb, var(--destructive) 8%, transparent)', borderColor: 'color-mix(in srgb, var(--destructive) 20%, transparent)' }}>
              {formError}
            </div>
          )}

          <div className="tw:flex tw:items-center tw:justify-end tw:gap-2 tw:pt-2">
            <Button type="button" color="secondary" size="md" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button type="submit" color="primary" size="md" isLoading={creating}>
              {creating ? 'Creating...' : 'Create Task'}
            </Button>
          </div>
        </form>
      </Modal>

      {priorityView ? (
        <div data-tour-target="task-board"><TaskPriorityQuadrants tasks={openTasks} loading={loading} /></div>
      ) : loading ? (
        <KanbanSkeleton />
      ) : (
      <div data-tour-target="task-board">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="kanban-grid">
          {columns.map((column) => {
            const columnTasks = getColumnTasks(column.id)
            return (
              <div key={column.id}>
                <div className="kanban-column tw:h-full">
                  {/* Column header */}
                  <div className="tw:flex tw:items-center tw:justify-between tw:mb-4 tw:px-1">
                    <div className="tw:flex tw:items-center tw:gap-2">
                      <column.icon style={{ width: 16, height: 16, color: 'var(--muted-foreground)' }} />
                      <h3 className="tw:font-semibold tw:uppercase tw:mb-0" style={{ fontSize: '.8125rem', letterSpacing: '.04em', color: 'var(--foreground)' }}>{column.title}</h3>
                    </div>
                    <span className="tw:flex tw:items-center tw:justify-center tw:rounded-full tw:font-semibold" style={{ height: 20, minWidth: 20, padding: '0 6px', fontSize: '.75rem', backgroundColor: 'var(--card)', color: 'var(--muted-foreground)' }}>
                      {column.count}
                    </span>
                  </div>

                  {/* Task list */}
                  <DroppableColumn id={column.id}>
                    {({ setNodeRef, isOver }) => (
                      <div
                        ref={setNodeRef}
                        className="tw:flex tw:flex-col tw:gap-2 tw:rounded-lg"
                        style={{
                          minHeight: 200,
                          transition: 'background-color 150ms, box-shadow 150ms',
                          backgroundColor: isOver ? 'color-mix(in srgb, var(--primary) 5%, transparent)' : undefined,
                          boxShadow: isOver ? '0 0 0 1px color-mix(in srgb, var(--primary) 30%, transparent)' : undefined,
                        }}
                      >
                        {columnTasks.map((task) => {
                          const requiresConnection = !isOnline && Boolean(task.project_id || task.section_id)
                          const editable = task.offlineMutationState !== 'draft' && !requiresConnection && canDragTask(task, user?.id)
                          const dragDisabledReason = task.offlineMutationState === 'draft'
                            ? 'Create this local draft before moving it.'
                            : requiresConnection
                            ? 'Requires an internet connection to move this task.'
                            : 'Only the task creator or assignee can move this task.'
                          return (
                            <DraggableTask key={task.id} id={task.id} disabled={!editable}>
                              {({ setNodeRef, style, attributes, listeners, isDragging }) => (
                                <div id={`task-${task.id}`} tabIndex={-1} role="group" aria-label={`Task: ${task.title}`} className={linkedTaskId === task.id ? 'task-linked rounded-3' : undefined}>
                                <Card
                                  ref={setNodeRef}
                                  noPadding
                                  // Leading status rule, from the task's own due date and
                                  // status — the same signal, in the same position, as the
                                  // dashboard attention list and the project board.
                                  className={`tw:p-4 ${statusEdgeClass(task.due_date, taskDisplayStatus(task))} ${isDragging ? 'tw:shadow-lg' : 'tw:shadow-sm'}`}
                                  // `...style` last so the drag state wins: it carries the
                                  // dimmed opacity that marks this card as the placeholder the
                                  // DragOverlay was lifted from. Setting opacity after the spread
                                  // clobbered it, leaving two identical solid cards mid-drag.
                                  style={{ cursor: task.offlineMutationState === 'draft' ? 'default' : editable ? 'grab' : 'default', opacity: 1, ...style }}
                                  {...(editable ? attributes : {})}
                                  {...(editable ? listeners : {})}
                                  title={!editable ? dragDisabledReason : undefined}
                                >
                                  <TaskCardBody task={task} editable={editable} currentUserId={user?.id} />
                                  {task.offlineMutationState === 'draft' && (
                                    <div className="tw:mt-4 tw:pt-2 tw:border-t" style={{ borderColor: 'var(--border)' }}>
                                      <p className="tw:text-sm tw:text-muted-foreground tw:mb-2">This copy stays on this device until you create it.</p>
                                      <div className="tw:flex tw:flex-wrap tw:justify-end tw:gap-2">
                                        <UiButton variant="outline" type="button" className="tw:text-sm tw:text-destructive" onPointerDown={(event) => event.stopPropagation()} onClick={() => {
                                          if (window.confirm('Discard this local draft?')) void discardDraft(task.id).catch(error => toast.error('Could not discard draft', { description: (error as Error).message }))
                                        }}>Discard draft</UiButton>
                                        <UiButton variant="outline" type="button" className="tw:text-sm " onPointerDown={(event) => event.stopPropagation()} disabled={creating} onClick={() => void createSavedDraft(task.id)}>Create task</UiButton>
                                      </div>
                                    </div>
                                  )}
                                  {task.offlineMutationState !== 'draft' && canManagePersonalTask(task, user?.id) && (
                                    <div className="tw:flex tw:justify-end tw:mt-4 tw:pt-2 tw:border-t" style={{ borderColor: 'var(--border)' }}>
                                      <UiButton variant="outline"
                                        type="button"
                                        className="tw:text-sm tw:border tw:rounded-md tw:px-3 tw:py-2"
                                        aria-label={`Edit task: ${task.title}`}
                                        onPointerDown={(event) => event.stopPropagation()}
                                        onClick={() => setEditingTask(task)}
                                      >
                                        Edit task
                                      </UiButton>
                                    </div>
                                  )}
                                </Card>
                                </div>
                              )}
                            </DraggableTask>
                          )
                        })}
                        {columnTasks.length === 0 && (
                          <div className="tw:rounded-lg tw:border tw:border-dashed tw:text-center tw:px-4 tw:py-6" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
                            <p className="tw:font-semibold tw:mb-0" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>No tasks here</p>
                            <p className="tw:mb-0 tw:mt-1" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>Drag a card into this column or add a new task.</p>
                          </div>
                        )}
                      </div>
                    )}
                  </DroppableColumn>
                </div>
              </div>
            )
          })}
        </div>
        <DragOverlay>
          {activeTask ? (
            <Card noPadding className={`tw:p-4 shadow-lg ${statusEdgeClass(activeTask.due_date, activeTask.status)}`} style={{ cursor: 'grabbing' }}>
              <TaskCardBody task={activeTask} currentUserId={user?.id} />
            </Card>
          ) : null}
        </DragOverlay>
      </DndContext>
      </div>
      )}
      </div>
    </PageLayout>
  )
}

function AcademicTasks({ actor, priorityView }: { actor: AcademicActor; priorityView: boolean }) {
  const work = useAcademicWork(actor)
  return <AcademicWorkBoard actorRole={actor.role} priorityView={priorityView} {...work} onRetry={work.retry} />
}

export default function Tasks() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const params = new URLSearchParams(location.search)
  const academicRole = user?.role === 'student' || user?.role === 'instructor' ? user.role : null
  const opensTask = params.has('new') || params.has('task')
  const personal = !academicRole || params.get('view') === 'personal' || opensTask
  const priorityView = Boolean(academicRole && !opensTask && params.get('mode') === 'priority')
  const academicLabel = academicRole === 'instructor' ? 'Teaching Work' : 'Coursework'
  function changeScope(id: string | number) {
    const next = new URLSearchParams(location.search)
    next.delete('task')
    next.delete('new')
    next.delete('focus')
    next.delete('mode')
    next.set('view', String(id))
    navigate(`${location.pathname}?${next}`)
  }
  function changeLayout(id: string | number) {
    const next = new URLSearchParams(location.search)
    if (id === 'priority') {
      next.delete('task')
      next.delete('new')
      next.delete('focus')
      if (personal) next.set('view', 'personal')
      next.set('mode', 'priority')
    } else next.delete('mode')
    navigate({ pathname: location.pathname, search: next.size ? `?${next}` : '' })
  }
  return <div className="tw:min-w-0 tw:space-y-5">
    <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3">
      {academicRole && <SegmentedControl aria-label="My Tasks scope" options={[{ id: 'academic', label: academicLabel }, { id: 'personal', label: 'Personal' }]} value={personal ? 'personal' : 'academic'} onChange={changeScope} />}
      <Link className="tw:text-sm tw:font-medium tw:text-primary tw:underline tw:underline-offset-4" to={user?.role === 'instructor' ? '/instructor-dashboard?tab=projects' : '/projects'}>Open project workspaces</Link>
    </div>
    {academicRole && <SegmentedControl aria-label="My Tasks layout" options={[{ id: 'workflow', label: 'Workflow' }, { id: 'priority', label: 'Priority' }]} value={priorityView ? 'priority' : 'workflow'} onChange={changeLayout} />}
    {personal ? <PersonalTasks key={user?.id} priorityView={priorityView} /> : user && academicRole && <AcademicTasks key={`${user.id}:${academicRole}`} actor={{ id: user.id, role: academicRole }} priorityView={priorityView} />}
  </div>
}
