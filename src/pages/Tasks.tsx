import { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import useTasks from '../hooks/useTasks'
import useAuth from '../hooks/useAuth'
import { formatDistanceToNow, parseISO, format } from 'date-fns'
import { DatePicker } from '@mui/x-date-pickers/DatePicker'
import { Plus, Search, Clock, AlertCircle, CheckCircle2, User, X } from 'lucide-react'
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd'
import type { DropResult } from '@hello-pangea/dnd'
import type { Task, TaskStatus, TaskPriority } from '../hooks/useTasks'
import { taskContextLabel } from './taskContext'
import { toast } from 'sonner'

function canEditTask(task: Task, userId: string | undefined) {
  return task.created_by === userId || task.assigned_to === userId
}

const COLUMNS = [
  { id: 'todo', title: 'To Do', icon: Clock, count: 0 },
  { id: 'in_progress', title: 'In Progress', icon: AlertCircle, count: 0 },
  { id: 'under_review', title: 'Under Review', icon: User, count: 0 },
  { id: 'completed', title: 'Completed', icon: CheckCircle2, count: 0 },
]

export default function Tasks() {
  const { tasks, createTask, updateTask } = useTasks()
  const { user } = useAuth()
  const location = useLocation()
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

  const taskContexts = Array.from(new Set(tasks.map(taskContextLabel))).sort()

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!formData.title.trim()) {
      setFormError('Task title is required')
      return
    }
    setCreating(true)
    setFormError(null)
    try {
      const options: Record<string, unknown> = {
        status: formData.status,
        priority: formData.priority,
      }
      if (formData.description.trim()) options.description = formData.description.trim()
      if (formData.due_date) options.dueDate = formData.due_date
      await createTask(formData.title.trim(), options)
      setShowForm(false)
      setFormData({ title: '', description: '', status: 'todo', priority: 'medium', due_date: '' })
    } catch (err) {
      setFormError((err as Error).message || 'Failed to create task')
    } finally {
      setCreating(false)
    }
  }

  const filteredTasks = tasks.filter((t) => {
    if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false
    if (filterContext && taskContextLabel(t) !== filterContext) return false
    return true
  })

  const columns = COLUMNS.map((col) => ({
    ...col,
    count: filteredTasks.filter((t) => t.status === col.id).length,
  }))

  function getColumnTasks(columnId: string) {
    return filteredTasks
      .filter((t) => t.status === columnId)
      .sort((a, b) => {
        const aPriority = a.priority === 'high' ? 0 : a.priority === 'medium' ? 1 : 2
        const bPriority = b.priority === 'high' ? 0 : b.priority === 'medium' ? 1 : 2
        return aPriority - bPriority
      })
  }

  function getPriorityBadge(priority: string) {
    const styles: Record<string, string> = {
      critical: 'bg-rose/15 text-rose font-bold',
      high: 'bg-rose/8 text-rose',
      medium: 'bg-amber/8 text-amber',
      low: 'bg-emerald/8 text-emerald',
    }
    return (
      <span className={`tag-pill text-[9px] ${styles[priority] || 'bg-surface-warm/50 text-deep-400'}`}>
        {priority?.toUpperCase() || 'NORMAL'}
      </span>
    )
  }

  async function handleDragEnd(result: DropResult) {
    const { source, destination, draggableId } = result
    if (!destination) return
    if (source.droppableId === destination.droppableId && source.index === destination.index) return
    if (source.droppableId !== destination.droppableId) {
      try {
        await updateTask(draggableId, { status: destination.droppableId as TaskStatus })
      } catch (err) {
        toast.error('Failed to move task', { description: (err as Error).message })
      }
    }
  }

  return (
    <div>
      {/* Header with filters */}
      <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 mb-5">
        <div className="relative w-full xl:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-deep-400" />
          <input
            ref={searchRef}
            className="input-field pl-10"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex w-full xl:w-auto flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto rounded-lg border border-border-cream bg-surface-warm/50 p-1">
            {['All', ...taskContexts].map((context) => (
              <button
                key={context}
                onClick={() => setFilterContext(context === 'All' ? null : context)}
                className={`shrink-0 px-3 py-1.5 text-[11px] font-medium rounded-md transition-all ${
                  (context === 'All' && !filterContext) || filterContext === context
                    ? 'bg-surface shadow-sm text-deep-100'
                    : 'text-deep-400 hover:text-deep-200'
                }`}
              >
                {context === 'All' ? 'All Tasks' : context}
              </button>
            ))}
          </div>
          <button
            onClick={() => { setShowForm(true); setFormError(null) }}
            className="btn btn-primary justify-center py-2 px-4 text-xs sm:shrink-0"
            aria-label="Add new task"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Task
          </button>
        </div>
      </div>

      {/* Create Task Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm" onClick={() => setShowForm(false)}>
          <div className="w-full max-w-lg rounded-2xl border border-border-cream bg-surface p-6 shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-deep-50">New Task</h2>
              <button onClick={() => setShowForm(false)} className="rounded-lg p-1.5 text-deep-400 hover:bg-surface-warm hover:text-deep-100 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-deep-400 mb-1.5">Title *</label>
                <input
                  className="input-field w-full"
                  placeholder="What needs to be done?"
                  value={formData.title}
                  onChange={e => setFormData(f => ({ ...f, title: e.target.value }))}
                  autoFocus
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-deep-400 mb-1.5">Description</label>
                <textarea
                  className="input-field w-full min-h-[80px] resize-y"
                  placeholder="Optional details..."
                  value={formData.description}
                  onChange={e => setFormData(f => ({ ...f, description: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-deep-400 mb-1.5">Status</label>
                  <select
                    className="input-field w-full"
                    value={formData.status}
                    onChange={e => setFormData(f => ({ ...f, status: e.target.value as TaskStatus }))}
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="under_review">Under Review</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-deep-400 mb-1.5">Priority</label>
                  <select
                    className="input-field w-full"
                    value={formData.priority}
                    onChange={e => setFormData(f => ({ ...f, priority: e.target.value as TaskPriority }))}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <DatePicker
                label="Due Date"
                value={formData.due_date ? parseISO(formData.due_date) : null}
                onChange={(newValue) => setFormData(f => ({ ...f, due_date: newValue ? format(newValue, 'yyyy-MM-dd') : '' }))}
                slotProps={{ textField: { size: 'small', fullWidth: true } }}
              />

              {formError && (
                <div className="rounded-lg bg-rose/8 border border-rose/20 px-3 py-2 text-xs text-rose">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="btn btn-ghost text-xs px-4 py-2 rounded-lg">
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="btn btn-primary text-xs px-5 py-2 rounded-lg">
                  {creating ? 'Creating...' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Kanban board */}
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {columns.map((column) => {
          const columnTasks = getColumnTasks(column.id)
          return (
            <div key={column.id} className="kanban-column">
              {/* Column header */}
              <div className="flex items-center justify-between mb-3 px-1">
                <div className="flex items-center gap-2">
                  <column.icon className="h-4 w-4 text-deep-400" />
                  <h3 className="text-xs font-bold text-deep-50 uppercase tracking-wider">{column.title}</h3>
                </div>
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-surface-warm px-1.5 text-[10px] font-bold text-deep-400">
                  {column.count}
                </span>
              </div>

              {/* Task list */}
              <Droppable droppableId={column.id}>
                {(provided) => (
                  <div
                    ref={provided.innerRef}
                    className="space-y-2 min-h-[200px]"
                    {...provided.droppableProps}
                  >
                    {columnTasks.map((task, index) => {
                      const editable = canEditTask(task, user?.id)
                      return (
                      <Draggable key={task.id} draggableId={task.id} index={index} isDragDisabled={!editable}>
                        {(provided) => {
                          const { style, ...draggableProps } = provided.draggableProps
                          return (
                            <div
                              ref={provided.innerRef}
                              className={`glass-card !p-3 !rounded-lg transition-all hover:border-accent/30 ${editable ? 'cursor-grab' : 'cursor-not-allowed opacity-80'}`}
                              {...draggableProps}
                              {...provided.dragHandleProps}
                              style={style as React.CSSProperties}
                              title={!editable ? 'Assigned by your instructor — view only' : undefined}
                            >
                              <h4 className="text-xs font-semibold text-deep-50 leading-snug mb-2 line-clamp-2">
                                {task.title}
                              </h4>

                              {task.description && (
                                <p className="text-[11px] text-deep-300 mb-2 line-clamp-2">{task.description}</p>
                              )}

                              <div className="flex items-center justify-between mt-2 pt-2 border-t border-border-cream">
                                {getPriorityBadge(task.priority)}
                                {task.due_date && (
                                  <div className="flex items-center gap-1 text-[10px] text-deep-400">
                                    <Clock className="h-3 w-3" />
                                    <span>
                                      {formatDistanceToNow(
                                        typeof task.due_date === 'string' ? parseISO(task.due_date) : new Date(task.due_date),
                                        { addSuffix: true }
                                      )}
                                    </span>
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5 mt-2">
                                <div className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[8px] font-bold text-white">
                                  {task.section_id ? 'CA' : task.project_id ? 'PT' : 'PS'}
                                </div>
                                <span className="text-[10px] text-deep-400 truncate">
                                  {taskContextLabel(task)}
                                </span>
                              </div>
                            </div>
                          )
                        }}
                      </Draggable>
                      )
                    })}
                    {columnTasks.length === 0 && (
                      <div className="rounded-xl border border-dashed border-border-warm bg-surface px-3 py-8 text-center">
                        <p className="text-xs font-semibold text-deep-300">No tasks here</p>
                        <p className="mt-1 text-[11px] text-deep-400">Drag a card into this column or add a new task.</p>
                      </div>
                    )}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </div>
          )
        })}
      </div>
      </DragDropContext>
    </div>
  )
}
