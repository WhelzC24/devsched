import '../features/tasks/task-overviews.css'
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
    <div data-ds-ui="" className="ds-task-region"><DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <div className="kanban-grid">
        {columns.map((column) => {
          const tasksInColumn = columnTasks(column.id)
          return (
            <div key={column.id}>
              <div className="kanban-column tw:h-full">
                {/* Column header */}
                <div className="tw:mb-4 tw:flex tw:items-center tw:justify-between tw:px-1">
                  <div style={{ minWidth: 0 }}>
                    <h3 className="tw:font-semibold tw:uppercase tw:mb-0" style={{ fontSize: '.8125rem', letterSpacing: '.04em', color: 'var(--foreground)' }}>{column.label}</h3>
                    {column.hint && <p className="tw:truncate tw:mb-0 tw:mt-1" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>{column.hint}</p>}
                  </div>
                  <span className="tw:flex tw:items-center tw:justify-center tw:rounded-full tw:font-semibold" style={{ height: 20, minWidth: 20, padding: '0 6px', fontSize: '.75rem', backgroundColor: 'var(--card)', color: 'var(--muted-foreground)' }}>
                    {tasksInColumn.length}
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
                                className={`tw:p-4 ${statusEdgeClass(task.due_date, task.status)} ${isDragging ? 'tw:shadow-lg' : 'tw:shadow-sm'} ${focusedTaskId === task.id ? 'task-linked' : ''}`}
                                style={{ ...style, cursor: isDragging ? 'grabbing' : draggable ? 'grab' : 'default', opacity: draggable ? style.opacity : 1 }}
                                title={!draggable ? 'Only the task creator or assignee can move this task.' : undefined}
                              >
                                {renderTaskDetails(task)}
                              </Card>
                            )}
                          </DraggableCard>
                        )
                      })}
                      {tasksInColumn.length === 0 && (
                        <div className="tw:rounded-lg tw:border tw:border-dashed tw:text-center tw:px-4 tw:py-6" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
                          <p className="tw:font-semibold tw:mb-0" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>No cards</p>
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
    </DndContext></div>
  )
}
