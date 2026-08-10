import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd'
import type { DropResult } from '@hello-pangea/dnd'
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

/**
 * Four-column kanban board (Monday-style task flow). Shares the `.kanban-column`
 * chrome and `Card` task tiles with the Tasks.tsx kanban so every board surface in
 * the app reads consistently. Drag/drop wiring (`@hello-pangea/dnd`) is unchanged.
 */
export default function ProjectBoard({ tasks, columns, onStatusChange, renderTaskDetails }: Props) {
  const columnTasks = (columnId: string) => tasks.filter((t) => (t.status ?? 'todo') === columnId)

  async function handleDragEnd(result: DropResult) {
    const { source, destination, draggableId } = result
    if (!destination) return
    if (source.droppableId === destination.droppableId && source.index === destination.index) return
    if (source.droppableId !== destination.droppableId) {
      onStatusChange(draggableId, destination.droppableId)
    }
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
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
              <Droppable droppableId={column.id}>
                {(provided) => (
                  <div ref={provided.innerRef} className="space-y-2 min-h-[200px]" {...provided.droppableProps}>
                    {tasksInColumn.map((task, index) => (
                      <Draggable key={task.id} draggableId={task.id} index={index}>
                        {(provided, snapshot) => {
                          const { style, ...draggableProps } = provided.draggableProps
                          return (
                            <Card
                              ref={provided.innerRef}
                              noPadding
                              className={`p-3 cursor-grab transition-shadow hover:border-accent/30 hover:shadow-md ${snapshot.isDragging ? 'cursor-grabbing shadow-lg ring-2 ring-accent/40' : ''}`}
                              {...draggableProps}
                              {...provided.dragHandleProps}
                              style={style as React.CSSProperties}
                            >
                              {renderTaskDetails(task)}
                            </Card>
                          )
                        }}
                      </Draggable>
                    ))}
                    {tasksInColumn.length === 0 && (
                      <div className="rounded-lg border border-dashed border-border-warm bg-surface px-3 py-8 text-center">
                        <p className="text-xs font-semibold text-deep-300">No cards</p>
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
  )
}
