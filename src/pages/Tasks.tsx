import { useState, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import useTasks from '../hooks/useTasks'
import useAuth from '../hooks/useAuth'
import { useCreationNavigation, type CreationContext } from '../hooks/useCreationNavigation'
import { formatDistanceToNow, parseISO } from 'date-fns'
import { Card } from '../components/base/card/card'
import { statusEdgeClass } from '../components/statusEdge'
import { Pill } from '../components/base/badges/pill'
import { Button } from '../components/base/buttons/button'
import { Input } from '../components/base/input/input'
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
import { taskDisplayStatus } from '../features/tasks/studentTaskState'
import { TaskLoadError } from '../features/tasks/TaskLoadError'
import { PageLayout } from '../components/PageLayout'
import { PageSidebar } from '../components/PageSidebar'
import { TaskAssigneeDetail } from '../features/tasks/TaskAssigneeDetail'
import { isTaskInRoleWorkload } from '../features/tasks/taskScope'
import { useLinkedElementFocus } from '../features/tasks/taskNavigation'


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
      <h4 className="fw-semibold mb-2" style={{ ...clamp2, fontSize: '0.75rem', color: 'var(--color-deep-50)', lineHeight: 1.375 }}>{task.title}</h4>

      {task.description && <p className="mb-2" style={{ ...clamp2, fontSize: '0.6875rem', color: 'var(--color-deep-300)' }}>{task.description}</p>}

      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-2 pt-2 border-top" style={{ borderColor: 'var(--color-border-cream)' }}>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <Pill color={PRIORITY_PILL_COLOR[task.priority] || 'neutral'} size="sm" uppercase className={task.priority === 'critical' ? 'fw-bold' : undefined}>
            {task.priority ? task.priority.toUpperCase() : 'NORMAL'}
          </Pill>
          <Pill color={accessColor} size="sm">{accessLabel}</Pill>
          {task.offlineMutationState === 'pending' && <Pill color="warning" size="sm">Saved locally</Pill>}
          {task.offlineMutationState === 'needs-attention' && <Pill color="error" size="sm">Sync needs attention</Pill>}
          {task.submissionStatus && <Pill color="neutral" size="sm">{task.submissionStatus === 'graded' ? 'Graded' : task.submissionStatus === 'returned' ? 'Returned' : 'Submitted'}</Pill>}
        </div>
        {task.due_date && (
          <div className="d-flex align-items-center gap-1 flex-shrink-0 text-nowrap" style={{ fontSize: '0.625rem', color: 'var(--color-deep-400)' }}>
            <Clock style={{ width: 12, height: 12 }} />
            <span>
              {formatDistanceToNow(typeof task.due_date === 'string' ? parseISO(task.due_date) : new Date(task.due_date), {
                addSuffix: true,
              })}
            </span>
          </div>
        )}
      </div>

      <div className="d-flex align-items-center gap-2 mt-2">
        <div className="d-flex align-items-center justify-content-center rounded-circle fw-bold flex-shrink-0" style={{ width: 20, height: 20, fontSize: '0.5rem', backgroundColor: 'var(--color-accent)', color: 'var(--color-canvas)' }}>
          {task.section_id ? 'CA' : task.project_id ? 'PT' : 'PS'}
        </div>
        <span className="text-truncate" style={{ fontSize: '0.625rem', color: 'var(--color-deep-400)' }}>{taskContextLabel(task)}</span>
      </div>
      <TaskAssigneeDetail
        className="mt-2"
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

export default function Tasks() {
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
  const [filterContext, setFilterContext] = useState<string | null>(null)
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

  const workloadTasks = user
    ? tasks.filter(task => isTaskInRoleWorkload(task, { id: user.id, role: user.role ?? 'student' }))
    : []
  const scopeOptions = user?.role === 'instructor' || user?.role === 'admin'
    ? ['All Tasks', 'Personal Task']
    : ['All Tasks', 'Personal Task', 'Course Assignment', 'Project Task']
  const contextFilterOptions = scopeOptions.map((label) => ({ id: label === 'All Tasks' ? 'all' : label, label }))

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
    params.set('task', id)
    creationNavigation.reveal(context, { id, href: `${location.pathname}?${params}`, elementId: `task-${id}`, label: 'Task' })
  }

  function clearTaskSelection() {
    if (!linkedTaskId) return
    const params = new URLSearchParams(location.search)
    params.delete('task')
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
    if (filterContext && taskContextLabel(t) !== filterContext) return false
    return true
  })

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
            <Input ref={searchRef} icon={Search} placeholder="Search tasks..." aria-label="Search tasks" value={search} onChange={event => { setSearch(event.target.value); clearTaskSelection() }} className="w-100" />
            <span className="small" style={{ color: 'var(--color-deep-300)' }}>{filteredTasks.length} visible</span>
            <Button color="primary" size="sm" iconLeading={Plus} onClick={() => { setShowForm(true); setFormError(null) }}>Add Task</Button>
          </>}
          mobileContent={<SegmentedControl aria-label="Filter tasks by context" options={contextFilterOptions} value={filterContext ?? 'all'} onChange={id => { setFilterContext(id === 'all' ? null : String(id)); clearTaskSelection() }} />}
        >
          <div className="d-flex flex-column gap-3">
            <Card>
              <p className="label-eyebrow mb-2">Find tasks</p>
              <Input
                ref={searchRef}
                icon={Search}
                placeholder="Search tasks..."
                aria-label="Search tasks"
                value={search}
                onChange={(e) => { setSearch(e.target.value); clearTaskSelection() }}
                className="w-100"
              />
            </Card>
            <Card>
              <p className="label-eyebrow mb-2">Task context</p>
              <SegmentedControl
                aria-label="Filter tasks by context"
                options={contextFilterOptions}
                value={filterContext ?? 'all'}
                onChange={(id) => { setFilterContext(id === 'all' ? null : String(id)); clearTaskSelection() }}
              />
            </Card>
            <Card>
              <p className="label-eyebrow mb-2">Visible tasks</p>
              <p className="mb-3 fw-semibold" style={{ fontSize: '14px', color: 'var(--color-deep-100)' }}>{filteredTasks.length}</p>
              <Button color="primary" size="md" iconLeading={Plus} onClick={() => { setShowForm(true); setFormError(null) }} className="w-100 justify-content-center">Add Task</Button>
            </Card>
          </div>
        </PageSidebar>
      }
    >
      <div>
      <TaskLoadError error={error} onRetry={refresh} />
      {editingTask && <PersonalTaskEditor key={editingTask.id} task={editingTask} onSave={updateTask} onDelete={deleteTask} onClose={() => setEditingTask(null)} />}

      {/* Create Task Modal */}
      <Modal isOpen={showForm} onClose={() => setShowForm(false)} maxWidth={512} ariaLabelledBy="new-task-modal-title">
        <div className="d-flex align-items-center justify-content-between mb-4">
          <h2 id="new-task-modal-title" className="fs-4 fw-bold mb-0" style={{ color: 'var(--color-deep-50)' }}>New Task</h2>
          <button onClick={() => setShowForm(false)} aria-label="Close" className="btn btn-link rounded-3 p-2" style={{ color: 'var(--color-deep-400)' }}>
            <X style={{ width: 20, height: 20 }} />
          </button>
        </div>

        <form onSubmit={handleCreate} className="d-flex flex-column gap-3">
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

          <div className="row row-cols-2 g-3">
            <div className="col">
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
            <div className="col">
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

          <div className="d-flex flex-column gap-1 w-100">
            <Label htmlFor="task-due-date">Due Date</Label>
            <input
              id="task-due-date"
              type="date"
              className="form-control"
              value={formData.due_date}
              onChange={(e) => setFormData(f => ({ ...f, due_date: e.target.value }))}
            />
          </div>

          {formError && (
            <div className="rounded-3 border px-3 py-2" style={{ fontSize: '0.75rem', color: 'var(--color-rose)', backgroundColor: 'color-mix(in srgb, var(--color-rose) 8%, transparent)', borderColor: 'color-mix(in srgb, var(--color-rose) 20%, transparent)' }}>
              {formError}
            </div>
          )}

          <div className="d-flex align-items-center justify-content-end gap-2 pt-2">
            <Button type="button" color="secondary" size="md" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button type="submit" color="primary" size="md" isLoading={creating}>
              {creating ? 'Creating...' : 'Create Task'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Kanban board */}
      {loading ? (
        <KanbanSkeleton />
      ) : (
      <div data-tour-target="task-board">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="kanban-grid">
          {columns.map((column) => {
            const columnTasks = getColumnTasks(column.id)
            return (
              <div key={column.id}>
                <div className="kanban-column h-100">
                  {/* Column header */}
                  <div className="d-flex align-items-center justify-content-between mb-3 px-1">
                    <div className="d-flex align-items-center gap-2">
                      <column.icon style={{ width: 16, height: 16, color: 'var(--color-deep-400)' }} />
                      <h3 className="fw-bold text-uppercase mb-0" style={{ fontSize: 'var(--text-xs)', letterSpacing: 'var(--tracking-label)', color: 'var(--color-deep-50)' }}>{column.title}</h3>
                    </div>
                    <span className="d-flex align-items-center justify-content-center rounded-pill fw-bold" style={{ height: 20, minWidth: 20, padding: '0 6px', fontSize: 'var(--text-2xs)', backgroundColor: 'var(--color-surface)', color: 'var(--color-deep-400)' }}>
                      {column.count}
                    </span>
                  </div>

                  {/* Task list */}
                  <DroppableColumn id={column.id}>
                    {({ setNodeRef, isOver }) => (
                      <div
                        ref={setNodeRef}
                        className="d-flex flex-column gap-2 rounded-3"
                        style={{
                          minHeight: 200,
                          transition: 'background-color 150ms, box-shadow 150ms',
                          backgroundColor: isOver ? 'color-mix(in srgb, var(--color-accent) 5%, transparent)' : undefined,
                          boxShadow: isOver ? '0 0 0 1px color-mix(in srgb, var(--color-accent) 30%, transparent)' : undefined,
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
                                  className={`p-3 ${statusEdgeClass(task.due_date, taskDisplayStatus(task))} ${isDragging ? 'shadow-lg' : 'shadow-sm'}`}
                                  // `...style` last so the drag state wins: it carries the
                                  // dimmed opacity that marks this card as the placeholder the
                                  // DragOverlay was lifted from. Setting opacity after the spread
                                  // clobbered it, leaving two identical solid cards mid-drag.
                                  style={{ cursor: task.offlineMutationState === 'draft' ? 'default' : editable ? 'grab' : 'not-allowed', opacity: editable || task.offlineMutationState === 'draft' ? 1 : 0.8, ...style }}
                                  {...(editable ? attributes : {})}
                                  {...(editable ? listeners : {})}
                                  title={!editable ? dragDisabledReason : undefined}
                                >
                                  <TaskCardBody task={task} editable={editable} currentUserId={user?.id} />
                                  {task.offlineMutationState === 'draft' && (
                                    <div className="mt-3 pt-2 border-top" style={{ borderColor: 'var(--color-border-cream)' }}>
                                      <p className="small text-secondary mb-2">This copy stays on this device until you create it.</p>
                                      <div className="d-flex flex-wrap justify-content-end gap-2">
                                        <button type="button" className="btn btn-sm btn-outline-danger" onPointerDown={(event) => event.stopPropagation()} onClick={() => {
                                          if (window.confirm('Discard this local draft?')) void discardDraft(task.id).catch(error => toast.error('Could not discard draft', { description: (error as Error).message }))
                                        }}>Discard draft</button>
                                        <button type="button" className="btn btn-sm btn-primary" onPointerDown={(event) => event.stopPropagation()} disabled={creating} onClick={() => void createSavedDraft(task.id)}>Create task</button>
                                      </div>
                                    </div>
                                  )}
                                  {task.offlineMutationState !== 'draft' && canManagePersonalTask(task, user?.id) && (
                                    <div className="d-flex justify-content-end mt-3 pt-2 border-top" style={{ borderColor: 'var(--color-border-cream)' }}>
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-outline-secondary"
                                        aria-label={`Edit task: ${task.title}`}
                                        onPointerDown={(event) => event.stopPropagation()}
                                        onClick={() => setEditingTask(task)}
                                      >
                                        Edit task
                                      </button>
                                    </div>
                                  )}
                                </Card>
                                </div>
                              )}
                            </DraggableTask>
                          )
                        })}
                        {columnTasks.length === 0 && (
                          <div className="rounded-3 border border-dashed text-center px-3 py-4" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
                            <p className="fw-semibold mb-0" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>No tasks here</p>
                            <p className="mb-0 mt-1" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>Drag a card into this column or add a new task.</p>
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
            <Card noPadding className={`p-3 shadow-lg ${statusEdgeClass(activeTask.due_date, activeTask.status)}`} style={{ cursor: 'grabbing' }}>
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
