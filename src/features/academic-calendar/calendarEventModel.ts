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
  kind: 'task' | 'project' | 'event' | 'course-class'
  title: string
  date: string
  time?: string
  startTime?: string | null
  endTime?: string | null
  type: string
  link?: string
  createdBy?: string
  description?: string | null
  location?: string | null
  sectionId?: string
  sectionLabel?: string
}

export type StoredCalendarEvent = {
  id: string
  title: string
  event_date: string
  event_type?: string | null
  start_time?: string | null
  end_time?: string | null
  description?: string | null
  location?: string | null
  created_by?: string | null
  section_id?: string | null
  course_sections?: { name: string; code: string; section?: string | null } | null
}

function formatCalendarTime(value: string | null | undefined, locale?: string) {
  if (!value) return undefined
  const match = /^(\d{2}):(\d{2})/.exec(value)
  if (!match) return undefined
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour > 23 || minute > 59) return undefined
  return new Intl.DateTimeFormat(locale, { timeStyle: 'short' })
    .format(new Date(2000, 0, 1, hour, minute))
}

export function formatCalendarTimeRange(start: string | null | undefined, end: string | null | undefined, locale?: string) {
  const startLabel = formatCalendarTime(start, locale)
  const endLabel = formatCalendarTime(end, locale)
  if (startLabel && endLabel) return `${startLabel}–${endLabel}`
  if (startLabel) return startLabel
  if (endLabel) return `Until ${endLabel}`
  return undefined
}

export function normalizeStoredCalendarEvent(event: StoredCalendarEvent, kind: 'event' | 'course-class', locale?: string): CalendarEvent {
  const section = event.course_sections
  return {
    id: event.id,
    kind,
    title: event.title,
    date: event.event_date,
    type: kind === 'course-class' ? 'class' : event.event_type === 'holiday' ? 'institutional' : event.event_type || 'institutional',
    time: formatCalendarTimeRange(event.start_time, event.end_time, locale),
    startTime: event.start_time,
    endTime: event.end_time,
    description: event.description,
    location: event.location,
    createdBy: event.created_by ?? undefined,
    sectionId: event.section_id ?? undefined,
    sectionLabel: section ? `${section.code} - ${section.name}${section.section ? ` (${section.section})` : ''}` : undefined,
  }
}

export function selectUpcomingEntries(entries: CalendarEvent[], from: string, to: string, limit = 6): CalendarEvent[] {
  const unique = new Map(entries.map(entry => [`${entry.kind}:${entry.id}`, entry]))
  return [...unique.values()]
    .filter(entry => entry.date >= from && entry.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date) ||
      (a.startTime ?? '24:00').localeCompare(b.startTime ?? '24:00') ||
      compareEntries(a, b) || a.title.localeCompare(b.title))
    .slice(0, limit)
}

export function compareEntries(a: CalendarEvent, b: CalendarEvent) {
  if (a.startTime && b.startTime && a.startTime !== b.startTime) return a.startTime.localeCompare(b.startTime)
  if (a.startTime && !b.startTime) return -1
  if (!a.startTime && b.startTime) return 1
  return (TYPE_ORDER[a.type] ?? 99) - (TYPE_ORDER[b.type] ?? 99)
}
