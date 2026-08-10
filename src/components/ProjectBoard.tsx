import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import type { DragEndEvent, DraggableAttributes, DraggableSyntheticListeners } from '@dnd-kit/core'
import { Card } from './base/card/card'

export type BoardTask = {
  id: string
  title: string
  status?: string | null
}

export type BoardColumn = {
  id: string
  label: string
  hint?: string
}

type Props = {
  tasks: BoardTask[]
  columns: readonly BoardColumn[]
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
function DraggableCard({ id, children }: { id: string; children: (args: DraggableCardRenderArgs) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id })
  const style: React.CSSProperties = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, opacity: isDragging ? 0.4 : 1 }
    : {}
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
export default function ProjectBoard({ tasks, columns, onStatusChange, renderTaskDetails }: Props) {
  const columnTasks = (columnId: string) => tasks.filter((t) => (t.status ?? 'todo') === columnId)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor)
  )

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over) return
    const taskId = String(active.id)
    const targetStatus = String(over.id)
    const task = tasks.find((t) => t.id === taskId)
    const sourceStatus = task?.status ?? 'todo'
    if (sourceStatus === targetStatus) return
    onStatusChange(taskId, targetStatus)
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {columns.map((column) => {
          const tasksInColumn = columnTasks(column.id)
          return (
            <div key={column.id} className="kanban-column">
              {/* Column header */}
              <div className="mb-3 flex items-center justify-between px-1">
                <div className="min-w-0">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-deep-50">{column.label}</h3>
                  {column.hint && <p className="mt-0.5 truncate text-[10px] text-deep-400">{column.hint}</p>}
                </div>
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-surface px-1.5 text-[10px] font-bold text-deep-400">
                  {tasksInColumn.length}
                </span>
              </div>

              {/* Task list */}
              <DroppableColumn id={column.id}>
                {({ setNodeRef, isOver }) => (
                  <div
                    ref={setNodeRef}
                    className={`space-y-2 min-h-[200px] rounded-lg transition-colors ${isOver ? 'bg-accent/5 ring-1 ring-accent/30' : ''}`}
                  >
                    {tasksInColumn.map((task) => (
                      <DraggableCard key={task.id} id={task.id}>
                        {({ setNodeRef, style, attributes, listeners, isDragging }) => (
                          <Card
                            ref={setNodeRef}
                            noPadding
                            className={`p-3 cursor-grab transition-shadow hover:border-accent/30 hover:shadow-md ${isDragging ? 'cursor-grabbing shadow-lg ring-2 ring-accent/40' : ''}`}
                            style={style}
                            {...attributes}
                            {...listeners}
                          >
                            {renderTaskDetails(task)}
                          </Card>
                        )}
                      </DraggableCard>
                    ))}
                    {tasksInColumn.length === 0 && (
                      <div className="rounded-lg border border-dashed border-border-warm bg-surface px-3 py-8 text-center">
                        <p className="text-xs font-semibold text-deep-300">No cards</p>
                      </div>
                    )}
                  </div>
                )}
              </DroppableColumn>
            </div>
          )
        })}
      </div>
    </DndContext>
  )
}
