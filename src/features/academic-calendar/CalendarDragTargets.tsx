import { useDraggable, useDroppable } from '@dnd-kit/core'
import { DRAG_TOUCH_STYLE } from '../../hooks/useDragSensors'

type DroppableDayProps = {
  id: string
  className: string
  style?: React.CSSProperties
  onClick?: () => void
  children: React.ReactNode
}

export function DroppableDay({ id, className, style, onClick, children }: DroppableDayProps) {
  const { setNodeRef, isOver } = useDroppable({ id })

  return (
    <div
      ref={setNodeRef}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onClick()
        }
      } : undefined}
      className={className}
      style={{
        ...style,
        ...(isOver ? {
          backgroundColor: 'color-mix(in srgb, var(--color-accent) 11%, transparent)',
          boxShadow: 'inset 0 0 0 2px color-mix(in srgb, var(--color-accent) 45%, transparent)',
        } : null),
      }}
    >
      {children}
    </div>
  )
}

type DraggableChipProps = {
  id: string
  disabled?: boolean
  className: string
  style?: React.CSSProperties
  title: string
  onClick?: (event: React.MouseEvent) => void
  children: React.ReactNode
}

export function DraggableChip({ id, disabled = false, className, style, title, onClick, children }: DraggableChipProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id, disabled })

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      className={className}
      style={{
        ...DRAG_TOUCH_STYLE,
        ...style,
        opacity: isDragging ? 0.4 : 1,
        cursor: isDragging ? 'grabbing' : disabled ? 'pointer' : 'grab',
      }}
      title={title}
      onClick={onClick}
      onKeyDown={(event) => {
        if ((event.key === 'Enter' || event.key === ' ') && onClick) {
          event.preventDefault()
          onClick(event as unknown as React.MouseEvent)
        }
      }}
    >
      {children}
    </div>
  )
}
