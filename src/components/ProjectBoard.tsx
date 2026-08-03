import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd'
import type { DropResult } from '@hello-pangea/dnd'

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
            <div key={column.id}>
              <div className="mb-3 flex items-center justify-between px-1">
                <div>
                  <h3 className="text-xs font-bold text-deep-50 uppercase tracking-wider">{column.label}</h3>
                  {column.hint && <p className="text-[10px] text-deep-400">{column.hint}</p>}
                </div>
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-surface-warm px-1.5 text-[10px] font-bold text-deep-400">
                  {tasksInColumn.length}
                </span>
              </div>
              <Droppable droppableId={column.id}>
                {(provided) => (
                  <div
                    ref={provided.innerRef}
                    className="space-y-2 min-h-[120px] rounded-xl bg-surface-warm/30 p-2"
                    {...provided.droppableProps}
                  >
                    {tasksInColumn.map((task, index) => (
                      <Draggable key={task.id} draggableId={task.id} index={index}>
                        {(provided, snapshot) => {
                          const { style, ...draggableProps } = provided.draggableProps
                          return (
                            <div
                              ref={provided.innerRef}
                              className={`glass-card !p-3 !rounded-lg transition-all hover:border-accent/30 cursor-grab ${snapshot.isDragging ? 'ring-2 ring-accent/40 cursor-grabbing' : ''}`}
                              {...draggableProps}
                              {...provided.dragHandleProps}
                              style={style as React.CSSProperties}
                            >
                              {renderTaskDetails(task)}
                            </div>
                          )
                        }}
                      </Draggable>
                    ))}
                    {tasksInColumn.length === 0 && (
                      <div className="rounded-xl border border-dashed border-border-warm bg-surface px-3 py-6 text-center">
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
  )
}
