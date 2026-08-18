import { KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core'

/**
 * The drag activation rules shared by every drag surface in the app (the two kanban boards and
 * the calendar's drag-to-reschedule), so they cannot drift apart.
 *
 * Deliberately NOT `PointerSensor`. A single pointer sensor has to use one activation constraint
 * for both mouse and touch, and a small `distance` — which feels right for a mouse — makes a
 * board unusable on a phone: the first few pixels of a scroll gesture over a card start a drag
 * instead, so the column cannot be scrolled. Splitting the sensors lets each input type get the
 * constraint that suits it:
 *
 * - Mouse: a 4px distance, so dragging feels immediate and a plain click still registers.
 * - Touch: a 250ms hold with 8px of tolerance, so a swipe scrolls the page as usual and only a
 *   deliberate press-and-hold picks a card up. The tolerance matters because touch input is
 *   imprecise — a finger always drifts slightly during the hold.
 *
 * Draggable elements additionally need `touch-action: manipulation` (see `DRAG_TOUCH_STYLE`), or
 * the browser claims the gesture for scrolling and cancels the drag before it starts.
 */
export function useDragSensors() {
  return useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor)
  )
}

/**
 * Required on every draggable element. `touch-action: manipulation` keeps panning and pinch-zoom
 * working while letting dnd-kit call `preventDefault` on `touchmove` once the hold completes;
 * without it the browser treats the gesture as a scroll and cancels the drag. The `user-select`
 * rules stop a long press from selecting the card's text or raising the iOS copy/share callout
 * instead of starting the drag.
 */
export const DRAG_TOUCH_STYLE = {
  touchAction: 'manipulation',
  userSelect: 'none',
  WebkitUserSelect: 'none',
  WebkitTouchCallout: 'none',
} as const
