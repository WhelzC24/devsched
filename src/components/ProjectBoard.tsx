import {
  DndContext,
  closestCenter,
  useDraggable,
  useDroppable,
} from '@dnd-kit/core'
import type { DragEndEvent, DraggableAttributes, DraggableSyntheticListeners } from '@dnd-kit/core'
import { useDragSensors, DRAG_TOUCH_STYLE } from '../hooks/useDragSensors'
import { Card } from './base/card/card'
import { statusEdgeClass } from './statusEdge'

export type BoardTask = {
  id: string
  title: string
  status?: string | null
  /** Drives the leading status rule on the tile. Optional: a task with no
   *  deadline carries no edge, which is itself legible — it isn't scheduled. */
  due_date?: string | null
  assigned_to: string | null
  created_by: string | null
}

export type BoardColumn = {
  id: string
  label: string
  hint?: string
}

type Props = {
  tasks: BoardTask[]
  columns: readonly BoardColumn[]
  focusedTaskId?: string | null
  canDragTask: (task: BoardTask) => boolean
  onStatusChange: (taskId: string, newStatus: string) => void
  renderTaskDetails: (task: BoardTask) => React.ReactNode
}

type DraggableCardRenderArgs = {
  setNodeRef: (element: HTMLElement | null) => void
  style: React.CSSProperties
  attributes: DraggableAttributes
  listeners: DraggableSyntheticListeners
  isDragging: boolean
}

/** Thin render-prop wrapper around `useDraggable` so the hook can be called per-card inside a `.map()`. */
function DraggableCard({ id, disabled, children }: { id: string; disabled: boolean; children: (args: DraggableCardRenderArgs) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id, disabled })
  const style: React.CSSProperties = {
    ...DRAG_TOUCH_STYLE,
    ...(transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, opacity: isDragging ? 0.4 : 1 } : {}),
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

/**
 * Four-column kanban board (Monday-style task flow). Shares the `.kanban-column`
 * chrome and `Card` task tiles with the Tasks.tsx kanban so every board surface in
 * the app reads consistently. Drag/drop wiring (`@dnd-kit/core`) is unchanged in
 * capability from the prior library: cross-column drops call `onStatusChange`,
 * same-column drops are a no-op (no within-column reordering is persisted).
 */
export default function ProjectBoard({ tasks, columns, focusedTaskId, canDragTask, onStatusChange, renderTaskDetails }: Props) {
  const columnTasks = (columnId: string) => tasks.filter((t) => (t.status ?? 'todo') === columnId)

  const sensors = useDragSensors()

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over) return
    const taskId = String(active.id)
    const targetStatus = String(over.id)
    const task = tasks.find((t) => t.id === taskId)
    if (!task || !canDragTask(task)) return
    const sourceStatus = task.status ?? 'todo'
    if (sourceStatus === targetStatus) return
    onStatusChange(taskId, targetStatus)
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-4">
        {columns.map((column) => {
          const tasksInColumn = columnTasks(column.id)
          return (
            <div key={column.id} className="col">
              <div className="kanban-column h-100">
                {/* Column header */}
                <div className="mb-3 d-flex align-items-center justify-content-between px-1">
                  <div style={{ minWidth: 0 }}>
                    <h3 className="fw-bold text-uppercase mb-0" style={{ fontSize: 'var(--text-xs)', letterSpacing: 'var(--tracking-label)', color: 'var(--color-deep-50)' }}>{column.label}</h3>
                    {column.hint && <p className="text-truncate mb-0 mt-1" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{column.hint}</p>}
                  </div>
                  <span className="d-flex align-items-center justify-content-center rounded-pill fw-bold" style={{ height: 20, minWidth: 20, padding: '0 6px', fontSize: 'var(--text-2xs)', backgroundColor: 'var(--color-surface)', color: 'var(--color-deep-400)' }}>
                    {tasksInColumn.length}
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
                      {tasksInColumn.map((task) => {
                        const draggable = canDragTask(task)
                        return (
                          <DraggableCard key={task.id} id={task.id} disabled={!draggable}>
                            {({ setNodeRef, style, attributes, listeners, isDragging }) => (
                              <Card
                                ref={setNodeRef}
                                {...attributes}
                                {...listeners}
                                id={`project-task-${task.id}`}
                                tabIndex={draggable ? 0 : -1}
                                noPadding
                                className={`p-3 ${statusEdgeClass(task.due_date, task.status)} ${isDragging ? 'shadow-lg' : 'shadow-sm'} ${focusedTaskId === task.id ? 'task-linked' : ''}`}
                                style={{ ...style, cursor: isDragging ? 'grabbing' : draggable ? 'grab' : 'not-allowed', opacity: draggable ? style.opacity : 0.8 }}
                                title={!draggable ? 'Only the task creator or assignee can move this task.' : undefined}
                              >
                                {renderTaskDetails(task)}
                              </Card>
                            )}
                          </DraggableCard>
                        )
                      })}
                      {tasksInColumn.length === 0 && (
                        <div className="rounded-3 border border-dashed text-center px-3 py-4" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
                          <p className="fw-semibold mb-0" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>No cards</p>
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
    </DndContext>
  )
}
