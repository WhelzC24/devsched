// Maps a task's deadline and status onto the leading status rule defined by
// `.status-edge` in features/tasks/task-overviews.css. Pure presentation — no data access — and
// shared so the rule means the same thing on every surface that shows it,
// rather than each screen inventing its own thresholds.
//
// The classification is deterministic and reads only what the user supplied:
// the due date they set and the status they moved the task to. Nothing here
// infers, predicts, or ranks on the user's behalf.

/** Whole days from now until `due`. Negative once the date has passed. */
function daysUntil(due: string | Date): number {
  const date = typeof due === 'string' ? new Date(due) : due
  if (Number.isNaN(date.getTime())) return Number.NaN

  // Compared at day granularity, not by elapsed milliseconds: a task due at
  // 23:59 tonight is due *today*, not "in 0.4 days", and one due at 00:01
  // tomorrow should not read as overdue at 23:59 tonight.
  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)
  const startOfDue = new Date(date)
  startOfDue.setHours(0, 0, 0, 0)
  return Math.round((startOfDue.getTime() - startOfToday.getTime()) / 86_400_000)
}

/** How soon a deadline counts as "due soon". Today, tomorrow, or the day after. */
const SOON_WINDOW_DAYS = 2

/**
 * Returns the class pair for a task's leading status rule, or an empty string
 * when there is nothing to signal — a task with no due date carries no edge,
 * which is itself information: it isn't scheduled.
 */
export function statusEdgeClass(
  dueDate: string | Date | null | undefined,
  status?: string | null,
): string {
  if (status === 'completed') return 'status-edge status-edge-clear'
  if (!dueDate) return ''

  const days = daysUntil(dueDate)
  if (Number.isNaN(days)) return ''
  if (days < 0) return 'status-edge status-edge-late'
  if (days <= SOON_WINDOW_DAYS) return 'status-edge status-edge-soon'
  return 'status-edge status-edge-plan'
}
