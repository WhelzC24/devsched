export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const EVENT_TYPES = ['class', 'exam', 'deadline', 'thesis', 'institutional']

const TYPE_ORDER: Record<string, number> = { class: 0, exam: 1, deadline: 2, thesis: 3, institutional: 4 }

export const MOCKUP_COLORS: Record<string, { dot: string; bg: string; text: string; border: string }> = {
  class: { dot: 'var(--color-cyan)', bg: 'color-mix(in srgb, var(--color-cyan) 8%, transparent)', text: 'var(--color-cyan)', border: 'color-mix(in srgb, var(--color-cyan) 28%, transparent)' },
  exam: { dot: 'var(--color-rose)', bg: 'color-mix(in srgb, var(--color-rose) 8%, transparent)', text: 'var(--color-rose-dark)', border: 'color-mix(in srgb, var(--color-rose) 28%, transparent)' },
  deadline: { dot: 'var(--color-amber)', bg: 'color-mix(in srgb, var(--color-amber) 8%, transparent)', text: 'var(--color-amber-dark)', border: 'color-mix(in srgb, var(--color-amber) 28%, transparent)' },
  thesis: { dot: 'var(--color-purple)', bg: 'color-mix(in srgb, var(--color-purple) 10%, transparent)', text: 'var(--color-purple-dark)', border: 'color-mix(in srgb, var(--color-purple) 28%, transparent)' },
  institutional: { dot: 'var(--color-gold)', bg: 'color-mix(in srgb, var(--color-gold) 10%, transparent)', text: 'var(--color-gold-dark)', border: 'color-mix(in srgb, var(--color-gold) 28%, transparent)' },
}

export const LEGEND_LABELS: Record<string, string> = { class: 'Class Schedule', exam: 'Exams', deadline: 'Deadlines / Tasks', thesis: 'Thesis Milestones', institutional: 'Institutional Events' }

export type CalendarEvent = {
  id: string | number
  kind: 'task' | 'project' | 'event'
  title: string
  date: string
  time?: string
  type: string
  link?: string
  createdBy?: string
}

export function compareEntries(a: CalendarEvent, b: CalendarEvent) {
  if (a.time && b.time && a.time !== b.time) return a.time.localeCompare(b.time)
  if (a.time && !b.time) return -1
  if (!a.time && b.time) return 1
  return (TYPE_ORDER[a.type] ?? 99) - (TYPE_ORDER[b.type] ?? 99)
}
