import { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  DndContext,
  DragOverlay,
  pointerWithin,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { useDragSensors, DRAG_TOUCH_STYLE } from '../hooks/useDragSensors'
import { supabase } from '../lib/supabase'
import useTasks from '../hooks/useTasks'
import useAuth from '../hooks/useAuth'
import type { Task } from '../hooks/useTasks'
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh'
import { format, startOfWeek, addDays, isSameDay, isToday, parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight, Plus, X, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Card } from '@/components/base/card/card'
import { Button } from '@/components/base/buttons/button'
import { Input } from '@/components/base/input/input'
import { Textarea } from '@/components/base/textarea/textarea'
import { Select, SelectItem } from '@/components/base/select/select'
import { SegmentedControl } from '@/components/application/tabs/segmented-control'
import { Modal } from '@/components/base/modal/modal'

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']

function formatKey(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

const EVENT_TYPES: string[] = ['class', 'exam', 'deadline', 'thesis', 'institutional']

const TYPE_ORDER: Record<string, number> = { class: 0, exam: 1, deadline: 2, thesis: 3, institutional: 4 }

/** Per-type color values, applied via inline style — the app's brand palette for the two
 *  types outside Bootstrap's default theme colors (thesis=purple, institutional=gold) has
 *  no Bootstrap-native subtle/emphasis utility family, so every type uses the same raw
 *  hex/rgba approach for consistency instead of mixing Bootstrap utility classes for three
 *  types and inline styles for the other two. */
// Driven off the app's tokens rather than raw hex so the calendar follows the
// theme (including dark mode) instead of holding the light palette's literal
// values. `text` uses the `-dark` token in each pair — those are the
// text-safe values; the base tokens are for dots, fills, and edges, where the
// contrast floor is 3:1 rather than 4.5:1.
const MOCKUP_COLORS: Record<string, { dot: string; bg: string; text: string; border: string }> = {
  class:         { dot: 'var(--color-cyan)',    bg: 'color-mix(in srgb, var(--color-cyan) 8%, transparent)',    text: 'var(--color-cyan)',         border: 'color-mix(in srgb, var(--color-cyan) 28%, transparent)' },
  exam:          { dot: 'var(--color-rose)',    bg: 'color-mix(in srgb, var(--color-rose) 8%, transparent)',    text: 'var(--color-rose-dark)',    border: 'color-mix(in srgb, var(--color-rose) 28%, transparent)' },
  deadline:      { dot: 'var(--color-amber)',   bg: 'color-mix(in srgb, var(--color-amber) 8%, transparent)',   text: 'var(--color-amber-dark)',   border: 'color-mix(in srgb, var(--color-amber) 28%, transparent)' },
  thesis:        { dot: 'var(--color-purple)',  bg: 'color-mix(in srgb, var(--color-purple) 10%, transparent)', text: 'var(--color-purple-dark)',  border: 'color-mix(in srgb, var(--color-purple) 28%, transparent)' },
  institutional: { dot: 'var(--color-gold)',    bg: 'color-mix(in srgb, var(--color-gold) 10%, transparent)',   text: 'var(--color-gold-dark)',    border: 'color-mix(in srgb, var(--color-gold) 28%, transparent)' },
}

const LEGEND_LABELS: Record<string, string> = {
  class: 'Class Schedule',
  exam: 'Exams',
  deadline: 'Deadlines / Tasks',
  thesis: 'Thesis Milestones',
  institutional: 'Institutional Events',
}

function compactEventTitle(title: string) {
  return title.replace(/\s+20\d{2}\b/, '').trim()
}

/** tasks.due_date is date-like text; normalize to the yyyy-MM-dd key used by the grid. */
function toDateKey(value: string | null | undefined) {
  return value ? value.slice(0, 10) : ''
}

/** Unified calendar chip: personal/course/project tasks, project due dates, institutional events. */
interface CalendarEvent {
  id: string | number
  kind: 'task' | 'project' | 'event'
  title: string
  date: string
  time?: string
  type: string
  link?: string
  createdBy?: string
}

/** Sort chips by time (empty time last), then by type order. */
function compareEntries(a: CalendarEvent, b: CalendarEvent) {
  if (a.time && b.time && a.time !== b.time) return a.time.localeCompare(b.time)
  if (a.time && !b.time) return -1
  if (!a.time && b.time) return 1
  return (TYPE_ORDER[a.type] ?? 99) - (TYPE_ORDER[b.type] ?? 99)
}

interface AcademicCalendarProps {
  /** Hides the page-level header area (for embedding in tabs) */
  embedded?: boolean
  /** Shows delete buttons on events (admin-only feature) */
  showDelete?: boolean
  /** Callback fired after an event is successfully added */
  onEventAdded?: () => void
}

export default function AcademicCalendar({ embedded = false, showDelete = false, onEventAdded }: AcademicCalendarProps) {
  const { tasks } = useTasks()
  const { user } = useAuth()
  const navigate = useNavigate()
  const today = useMemo(() => new Date(), [])
  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth())
  const [selectedDate, setSelectedDate] = useState(today)
  const [view, setView] = useState<'day' | 'week' | 'month'>('month')

  // Add Event modal state
  const [showEventModal, setShowEventModal] = useState(false)
  const [eventForm, setEventForm] = useState({
    title: '',
    description: '',
    event_type: user?.role === 'instructor' ? 'class' : 'institutional',
    event_date: format(today, 'yyyy-MM-dd'),
    start_time: '',
    end_time: '',
    location: '',
  })
  const [saving, setSaving] = useState(false)
  const [eventError, setEventError] = useState('')

  // Deleting a campus-wide event is confirmed in a dialog rather than on first click:
  // the trigger is a tiny inline glyph and the blast radius is every student and
  // instructor who sees the academic calendar.
  const [eventPendingDelete, setEventPendingDelete] = useState<{ id: string; title: string } | null>(null)
  const [deletingEvent, setDeletingEvent] = useState(false)

  // Student quick-create personal task modal state
  const [quickCreateDate, setQuickCreateDate] = useState<string | null>(null)
  const [quickTitle, setQuickTitle] = useState('')
  const [quickSaving, setQuickSaving] = useState(false)
  const quickTitleRef = useRef<HTMLInputElement>(null)

  // Focus the title field when this modal first opens — equivalent to
  // autoFocus but triggered post-mount (jsx-a11y/no-autofocus).
  useEffect(() => {
    if (quickCreateDate) quickTitleRef.current?.focus()
  }, [quickCreateDate])

  // Local task state layered on top of useTasks (which does not refetch itself):
  // tasks created here appear immediately, drag reschedules are optimistic.
  const [createdTasks, setCreatedTasks] = useState<Task[]>([])
  const [dueDateOverrides, setDueDateOverrides] = useState<Record<string, string>>({})

  async function handleAddEvent(e: React.FormEvent) {
    e.preventDefault()
    if (!eventForm.title.trim()) { setEventError('Title is required'); return }
    setSaving(true)
    setEventError('')

    const { error } = await supabase.from('institutional_events').insert([{
      title: eventForm.title.trim(),
      description: eventForm.description.trim() || null,
      event_type: eventForm.event_type,
      event_date: eventForm.event_date,
      start_time: eventForm.start_time || null,
      end_time: eventForm.end_time || null,
      location: eventForm.location.trim() || null,
      created_by: user?.id,
    }])

    setSaving(false)
    if (error) { setEventError(error.message); return }

    setShowEventModal(false)
    setEventForm({
      title: '',
      description: '',
      event_type: user?.role === 'instructor' ? 'class' : 'institutional',
      event_date: format(today, 'yyyy-MM-dd'),
      start_time: '',
      end_time: '',
      location: '',
    })
    fetchCalendarData()
    onEventAdded?.()
  }

  async function handleDeleteEvent() {
    if (!eventPendingDelete) return
    const { id, title } = eventPendingDelete
    setDeletingEvent(true)
    const { error } = await supabase.from('institutional_events').delete().eq('id', id)
    setDeletingEvent(false)
    if (error) {
      toast.error('Failed to delete event', { description: error.message })
      return
    }
    setEventPendingDelete(null)
    toast.success(`"${title}" deleted`)
    fetchCalendarData()
  }

  async function handleQuickCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!user || !quickCreateDate) return
    const title = quickTitle.trim()
    if (!title) return
    setQuickSaving(true)
    const { data, error } = await supabase
      .from('tasks')
      .insert({
        title,
        due_date: quickCreateDate,
        status: 'todo',
        priority: 'medium',
        created_by: user.id,
      })
      .select()
      .single()
    setQuickSaving(false)
    if (error) {
      toast.error('Failed to add task', { description: error.message })
      return
    }
    setCreatedTasks(cur => [...cur, data as Task])
    toast.success('Task added', { description: `"${title}" on ${quickCreateDate}` })
    setQuickCreateDate(null)
    setQuickTitle('')
  }

  // Live events + project due dates from DB
  const [liveEvents, setLiveEvents] = useState<CalendarEvent[]>([])
  const [projectDues, setProjectDues] = useState<CalendarEvent[]>([])

  const fetchCalendarData = useCallback(async () => {
    try {
      const { data: ievents } = await supabase
        .from('institutional_events')
        .select('*')
        .gte('event_date', `${year}-01-01`)
        .lte('event_date', `${year}-12-31`)
        .order('event_date', { ascending: true })

      // NOTE: Tasks are not fetched here to avoid leaking personal tasks across users.
      // User's own tasks are merged into eventsByDate via useTasks + tasksByDate with user filtering.

      const mapped: CalendarEvent[] = (ievents ?? []).map((ev: Record<string, unknown>) => ({
        id: ev.id as string | number,
        kind: 'event' as const,
        title: ev.title as string,
        date: ev.event_date as string,
        time: [ev.start_time, ev.end_time].filter(Boolean).join('–') || undefined,
        type: (ev.event_type as string) === 'holiday' ? 'institutional' : ((ev.event_type as string) || 'institutional'),
      }))
      setLiveEvents(mapped)
    } catch {
      setLiveEvents([])
    }

    // Due dates of projects the user owns or is a member of (non-archived)
    const userId = user?.id
    if (!userId) { setProjectDues([]); return }
    try {
      const { data: memberships } = await supabase
        .from('project_members')
        .select('project_id')
        .eq('user_id', userId)
      const memberProjectIds = (memberships ?? []).map((m: Record<string, unknown>) => m.project_id as string)
      let query = supabase
        .from('projects')
        .select('id, name, due_date')
        .is('archived_at', null)
        .not('due_date', 'is', null)
      query = memberProjectIds.length > 0
        ? query.or(`created_by.eq.${userId},id.in.(${memberProjectIds.join(',')})`)
        : query.eq('created_by', userId)
      const { data: projects } = await query
      setProjectDues((projects ?? []).map((p: Record<string, unknown>) => ({
        id: p.id as string,
        kind: 'project' as const,
        title: p.name as string,
        date: toDateKey(p.due_date as string),
        type: 'thesis',
        link: `/projects/${p.id}`,
      })))
    } catch {
      setProjectDues([])
    }
  }, [year, user?.id])

  useEffect(() => {
    fetchCalendarData()
  }, [fetchCalendarData])

  // Realtime refresh for institutional events + tasks (tasks themselves still come from useTasks)
  const calendarSubscriptions = useMemo(() => [{ table: 'institutional_events' }, { table: 'tasks' }], [])
  useRealtimeRefresh({
    channelName: `academic-calendar:${user?.id ?? 'anon'}`,
    subscriptions: calendarSubscriptions,
    onRefresh: fetchCalendarData,
  })

  const allEvents = liveEvents

  // Current user's tasks with optimistic due-date overrides applied
  const myEffectiveTasks = useMemo(() => {
    return [...tasks, ...createdTasks]
      .filter(t => t.assigned_to === user?.id || t.created_by === user?.id)
      .map(t => (dueDateOverrides[t.id] ? { ...t, due_date: dueDateOverrides[t.id] } : t))
  }, [tasks, createdTasks, dueDateOverrides, user?.id])

  // Tasks by date
  const tasksByDate = useMemo(() => {
    const map: Record<string, Task[]> = {}
    for (const t of myEffectiveTasks) {
      const key = toDateKey(t.due_date)
      if (!key) continue
      if (!map[key]) map[key] = []
      map[key].push(t)
    }
    return map
  }, [myEffectiveTasks])

  // Events by date (merge project dues + user's own tasks as deadline events)
  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {}
    const push = (ev: CalendarEvent) => {
      if (!map[ev.date]) map[ev.date] = []
      map[ev.date].push(ev)
    }
    for (const ev of allEvents) push(ev)
    for (const ev of projectDues) push(ev)
    for (const t of myEffectiveTasks) {
      const key = toDateKey(t.due_date)
      if (!key) continue
      push({
        id: t.id,
        kind: 'task',
        title: t.title,
        date: key,
        type: 'deadline',
        link: t.project_id ? `/projects/${t.project_id}` : t.section_id ? `/courses/${t.section_id}` : '/tasks',
        createdBy: t.created_by,
      })
    }
    return map
  }, [allEvents, projectDues, myEffectiveTasks])

  // Build calendar grid
  const grid = useMemo(() => {
    const firstDow = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const daysInPrev = new Date(year, month, 0).getDate()
    const cells: { day: number; inMonth: boolean; date: Date; events: CalendarEvent[] }[] = []
    for (let i = firstDow - 1; i >= 0; i--) {
      const d = daysInPrev - i
      cells.push({ day: d, inMonth: false, date: new Date(year, month - 1, d), events: eventsByDate[formatKey(year, month - 1, d)] || [] })
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, inMonth: true, date: new Date(year, month, d), events: eventsByDate[formatKey(year, month, d)] || [] })
    }
    for (let d = 1; cells.length < 42; d++) {
      cells.push({ day: d, inMonth: false, date: new Date(year, month + 1, d), events: eventsByDate[formatKey(year, month + 1, d)] || [] })
    }
    return cells
  }, [year, month, eventsByDate])

  // Navigation. The arrows step by whatever unit the active view shows, so they always
  // move what you are actually looking at. Week and Day are both derived from
  // `selectedDate`, while the header label, the month grid and the right-panel stats all
  // read `year`/`month` — so stepping a day or a week has to carry those along, otherwise
  // the arrows appear to do nothing but relabel the header.
  const showMonthOf = (d: Date) => {
    setYear(d.getFullYear())
    setMonth(d.getMonth())
  }
  const step = (direction: -1 | 1) => {
    if (view === 'month') {
      showMonthOf(new Date(year, month + direction, 1))
      return
    }
    const next = addDays(selectedDate, direction * (view === 'week' ? 7 : 1))
    setSelectedDate(next)
    showMonthOf(next)
  }
  const goToday = () => { showMonthOf(today); setSelectedDate(today) }

  // Stats for right panel
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`
  const tasksThisMonth = myEffectiveTasks.filter(t => toDateKey(t.due_date).startsWith(monthPrefix)).length
  const examsThisMonth = allEvents.filter(e => e.date.startsWith(monthPrefix) && e.type === 'exam').length
  const totalEventsThisMonth = allEvents.filter(e => e.date.startsWith(monthPrefix)).length

  // Upcoming events (next 60 days)
  const upcomingEvents = useMemo(() => {
    const todayStr = format(today, 'yyyy-MM-dd')
    const endStr = format(addDays(today, 60), 'yyyy-MM-dd')
    const merged = [
      ...allEvents.map((e: CalendarEvent) => ({ date: e.date, title: e.title, type: e.type, time: e.time })),
      ...Object.entries(tasksByDate).flatMap(([date, ts]) =>
        ts.map(t => ({ date, title: t.title, type: 'deadline' as const, time: undefined }))
      ),
    ]
    return merged
      .filter(e => e.date >= todayStr && e.date <= endStr)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 6)
  }, [allEvents, tasksByDate, today])

  // Build week view rows
  const weekDays = useMemo(() => {
    const start = startOfWeek(selectedDate, { weekStartsOn: 0 })
    return Array.from({ length: 7 }, (_, i) => addDays(start, i))
  }, [selectedDate])

  // The nav label has to name the range the arrows actually move, or "August 2026" sits
  // unchanged above a week that just advanced.
  const navLabel =
    view === 'month'
      ? `${MONTHS[month]} ${year}`
      : view === 'day'
        ? format(selectedDate, 'MMMM d, yyyy')
        : weekDays[0].getMonth() === weekDays[6].getMonth()
          ? `${format(weekDays[0], 'MMM d')} – ${format(weekDays[6], 'd, yyyy')}`
          : `${format(weekDays[0], 'MMM d')} – ${format(weekDays[6], 'MMM d, yyyy')}`

  // Chip navigation
  const handleChipClick = (ev: CalendarEvent) => (e: React.MouseEvent) => {
    if (!ev.link) return
    e.stopPropagation()
    navigate(ev.link)
  }

  const handleChipKeyDown = (ev: CalendarEvent) => (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    handleChipClick(ev)(e as unknown as React.MouseEvent)
  }

  // Drag-to-reschedule (own tasks only)
  const sensors = useDragSensors()
  const [activeDragTitle, setActiveDragTitle] = useState<string | null>(null)

  function handleDragStart(event: DragStartEvent) {
    const task = myEffectiveTasks.find(t => t.id === String(event.active.id))
    setActiveDragTitle(task?.title ?? null)
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveDragTitle(null)
    const { active, over } = event
    if (!over || !user) return
    const taskId = String(active.id)
    const newDate = String(over.id)
    const task = myEffectiveTasks.find(t => t.id === taskId)
    if (!task) return
    const canReschedule = task.created_by === user.id
    if (!canReschedule) return
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate)) return
    const oldDate = toDateKey(task.due_date)
    if (!oldDate || oldDate === newDate) return
    // Optimistic local update; revert on error
    setDueDateOverrides(cur => ({ ...cur, [taskId]: newDate }))
    const { error } = await supabase.from('tasks').update({ due_date: newDate }).eq('id', taskId)
    if (error) {
      setDueDateOverrides(cur => {
        const next = { ...cur }
        delete next[taskId]
        return next
      })
      toast.error('Failed to reschedule task', { description: error.message })
      return
    }
    toast.success(`Task moved to ${newDate}`, { description: task.title })
  }

  return (
    <div>
      {/* Header — only shown when not embedded */}
      {!embedded && (
        <header className="d-flex align-items-start justify-content-end gap-3 flex-wrap">
          <div className="d-flex align-items-center gap-2">
            <SegmentedControl
              options={[
                { id: 'day', label: 'Day' },
                { id: 'week', label: 'Week' },
                { id: 'month', label: 'Month' },
              ]}
              value={view}
              onChange={(id) => setView(id as 'day' | 'week' | 'month')}
            />
            {user?.role !== 'student' && (
              <Button size="sm" color="primary" iconLeading={Plus} onClick={() => setShowEventModal(true)}>
                {user?.role === 'instructor' ? 'Add Class' : 'Add Event'}
              </Button>
            )}
          </div>
        </header>
      )}

      <div className={`row g-4 ${embedded ? '' : 'mt-1'}`}>
        {/* ===== CALENDAR GRID ===== */}
        <div className="col-12 col-lg-9">
          {/* Date navigation — steps by month, week, or day to match the active view. */}
          <div className="d-flex align-items-center justify-content-between mb-3">
            <Button size="sm" color="secondary" iconLeading={ChevronLeft} aria-label={`Previous ${view}`} onClick={() => step(-1)} />
            <div className="d-flex align-items-center gap-3">
              <h2 className="small fw-semibold mb-0 text-center" style={{ color: 'var(--color-deep-50)' }}>{navLabel}</h2>
              <Button size="sm" color="secondary" onClick={goToday}>Today</Button>
            </div>
            <Button size="sm" color="secondary" iconLeading={ChevronRight} aria-label={`Next ${view}`} onClick={() => step(1)} />
          </div>

          <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          {/* ========== MONTH VIEW ========== */}
          {view === 'month' && (
            <section className="rounded-3 border shadow-sm overflow-hidden" style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
              {/* Day headers */}
              <div className="d-grid text-center border-bottom" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', borderColor: 'var(--color-border-cream)' }}>
                {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(h => (
                  <div key={h} className="py-2 fw-semibold text-uppercase" style={{ fontSize: '0.65rem', letterSpacing: '0.06em', color: 'var(--color-deep-400)' }}>{h}</div>
                ))}
              </div>

              {/* Grid */}
              {/* `minmax(0, 1fr)`, not `1fr`: a bare `1fr` is `minmax(auto, 1fr)`, and that `auto`
                  floor is the track's max-content width — so a long event title stretched its column
                  and pushed the last days of the week off-screen on narrow viewports. */}
              <div className="d-grid" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
                {grid.map((cell, idx) => {
                  const sel = isSameDay(cell.date, selectedDate)
                  const tod = isToday(cell.date)
                  const dateKey = format(cell.date, 'yyyy-MM-dd')
                  return (
                    <DroppableDay
                      key={idx}
                      id={dateKey}
                      onClick={() => {
                        setSelectedDate(cell.date)
                        // `showMonthOf` rather than `setMonth`: the leading/trailing cells can
                        // belong to a different YEAR too, and setting only the month sent a
                        // click on 31 Dec from a January grid to December of the wrong year.
                        if (!cell.inMonth) showMonthOf(cell.date)
                        // Phone cells only have room for dots, so a tap has to lead somewhere
                        // legible — Day view already renders exactly this date's agenda.
                        if (window.matchMedia('(max-width: 991.98px)').matches) setView('day')
                      }}
                      className="calendar-day-cell calendar-month-cell p-2 border-bottom border-end"
                      style={{
                        borderColor: 'var(--color-border-cream)',
                        cursor: 'pointer',
                        opacity: cell.inMonth ? 1 : 0.35,
                        backgroundColor: sel ? 'color-mix(in srgb, var(--color-accent) 7%, transparent)' : undefined,
                        boxShadow: sel ? 'inset 0 0 0 1px color-mix(in srgb, var(--color-accent) 40%, transparent)' : undefined,
                      }}
                    >
                      <div className="d-flex align-items-start justify-content-between">
                        <div
                          className="d-inline-flex align-items-center justify-content-center rounded-circle fw-medium mb-1"
                          style={{
                            height: 24, width: 24, fontSize: '0.7rem',
                            backgroundColor: tod ? 'var(--color-accent)' : undefined,
                            // `--color-canvas` rather than a hard-coded #fff: the accent fill
                            // inverts between themes (dark maroon on light, lifted red on
                            // dark), so a fixed white foreground measured 3.57:1 on the dark
                            // "today" roundel. Canvas inverts with it — 8.94:1 light, 5.34:1 dark.
                            color: tod ? 'var(--color-canvas)' : sel ? 'var(--color-accent-dark)' : cell.inMonth ? 'var(--color-deep-100)' : 'var(--color-deep-400)',
                            fontWeight: tod ? 700 : undefined,
                          }}
                        >
                          {cell.day}
                        </div>
                        {user?.role === 'student' && cell.inMonth && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setQuickTitle(''); setQuickCreateDate(dateKey) }}
                            className="calendar-add-btn btn btn-link p-0 text-secondary"
                            aria-label={`Add personal task on ${format(cell.date, 'MMMM d, yyyy')}`}
                            title="Add personal task"
                          >
                            <Plus size={12} />
                          </button>
                        )}
                      </div>

                      {/* Event blocks — full chips only from lg up. A 7-column grid on a phone
                          gives each day ~50px, where a titled chip truncates to a single letter
                          ("B…"), so narrow screens get colour-coded dots instead and the tap
                          above opens the day's agenda. */}
                      <div className="d-none d-lg-flex flex-column gap-1">
                        {cell.events.slice(0, 3).map((ev: CalendarEvent, i: number) => {
                          const c = MOCKUP_COLORS[ev.type] || MOCKUP_COLORS.class
                          const chipStyle: React.CSSProperties = {
                            backgroundColor: c.bg,
                            borderColor: c.border,
                            color: c.text,
                            fontSize: '0.625rem',
                            lineHeight: 1.2,
                          }
                          const body = (
                            <>
                              <span className="rounded-circle flex-shrink-0 mt-1" style={{ height: 6, width: 6, backgroundColor: c.dot }} />
                              <span className="flex-grow-1 text-truncate">{compactEventTitle(ev.title)}</span>
                              {showDelete && ev.kind === 'event' && (
                                <button
                                  onClick={(e) => { e.stopPropagation(); setEventPendingDelete({ id: String(ev.id), title: ev.title }) }}
                                  className="btn btn-link p-0 ms-1 flex-shrink-0 text-danger position-relative d-inline-flex align-items-center justify-content-center"
                                  style={{ width: 14, height: 14 }}
                                  aria-label={`Delete ${ev.title}`}
                                >
                                  <Trash2 size={10} />
                                  {/* Hit slop: keeps the glyph visually tiny inside the dense chip while
                                      giving the button a 32x32 pointer target (absolute, so zero layout cost). */}
                                  <span
                                    aria-hidden="true"
                                    className="position-absolute top-50 start-50"
                                    style={{ width: 32, height: 32, transform: 'translate(-50%, -50%)' }}
                                  />
                                </button>
                              )}
                            </>
                          )
                          return ev.kind === 'task' && ev.createdBy === user?.id ? (
                            <DraggableChip key={`${ev.id}-${i}`} id={String(ev.id)} className="border rounded-1 px-1 py-1 d-flex align-items-start gap-1" style={chipStyle} title={ev.title} onClick={handleChipClick(ev)}>
                              {body}
                            </DraggableChip>
                          ) : (
                            <div
                              key={`${ev.id}-${i}`}
                              className="border rounded-1 px-1 py-1 d-flex align-items-start gap-1"
                              style={{ ...chipStyle, cursor: ev.link ? 'pointer' : undefined }}
                              title={ev.title}
                              onClick={handleChipClick(ev)}
                              role={ev.link ? 'button' : undefined}
                              tabIndex={ev.link ? 0 : undefined}
                              onKeyDown={ev.link ? handleChipKeyDown(ev) : undefined}
                            >
                              {body}
                            </div>
                          )
                        })}
                        {cell.events.length > 3 && (
                          <div className="text-secondary ps-1" style={{ fontSize: '0.55rem' }}>+{cell.events.length - 3} more</div>
                        )}
                      </div>

                      <div className="d-flex d-lg-none flex-wrap align-items-center gap-1 mt-1">
                        {cell.events.slice(0, 4).map((ev: CalendarEvent, i: number) => (
                          <span
                            key={`${ev.id}-dot-${i}`}
                            className="rounded-circle flex-shrink-0"
                            style={{ height: 5, width: 5, backgroundColor: (MOCKUP_COLORS[ev.type] || MOCKUP_COLORS.class).dot }}
                          />
                        ))}
                        {cell.events.length > 4 && (
                          <span style={{ fontSize: '0.5rem', color: 'var(--color-deep-400)' }}>+{cell.events.length - 4}</span>
                        )}
                        {/* Dots alone encode meaning in colour and position, which a screen reader
                            cannot convey — this restores the count in text. */}
                        {cell.events.length > 0 && (
                          <span className="visually-hidden">{cell.events.length} event{cell.events.length === 1 ? '' : 's'}</span>
                        )}
                      </div>
                    </DroppableDay>
                  )
                })}
              </div>
            </section>
          )}

          {/* ========== WEEK VIEW ========== */}
          {view === 'week' && (
            <section className="rounded-3 border shadow-sm overflow-hidden" style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
              {/* Header hidden below lg: the grid stacks into one column there, so each row
                  carries its own weekday label instead of a shared 7-column header. */}
              <div className="d-none d-lg-grid text-center border-bottom" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', borderColor: 'var(--color-border-warm)' }}>
                {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((h, i) => (
                  <div
                    key={h}
                    className="py-2 fw-semibold text-uppercase"
                    style={{ fontSize: '0.65rem', letterSpacing: '0.06em', color: isSameDay(weekDays[i], today) ? 'var(--color-accent)' : 'var(--color-deep-400)' }}
                  >{h}</div>
                ))}
              </div>
              <div className="d-grid calendar-week-grid">
                {weekDays.map((d, idx) => {
                  const key = format(d, 'yyyy-MM-dd')
                  const dayEvents = (eventsByDate[key] || []).slice().sort(compareEntries)
                  const sel = isSameDay(d, selectedDate)
                  const tod = isToday(d)
                  return (
                    <DroppableDay
                      key={idx}
                      id={key}
                      onClick={() => setSelectedDate(d)}
                      className="calendar-day-cell calendar-week-cell p-2"
                      style={{
                        cursor: 'pointer',
                        backgroundColor: sel ? 'color-mix(in srgb, var(--color-accent) 6%, transparent)' : undefined,
                        boxShadow: sel ? 'inset 0 0 0 1px color-mix(in srgb, var(--color-accent) 28%, transparent)' : undefined,
                      }}
                    >
                      <div className="d-flex align-items-center justify-content-between mb-1">
                        <div className="d-flex align-items-center gap-2">
                          <div
                            className="d-inline-flex align-items-center justify-content-center rounded-circle fw-medium flex-shrink-0"
                            style={{
                              height: 24, width: 24, fontSize: '0.7rem',
                              backgroundColor: tod ? 'var(--color-accent)' : undefined,
                              // Same theme-inverting foreground as the month-view roundel above.
                              color: tod ? 'var(--color-canvas)' : sel ? 'var(--color-accent-dark)' : 'var(--color-deep-100)',
                              fontWeight: tod ? 700 : undefined,
                            }}
                          >
                            {d.getDate()}
                          </div>
                          {/* Replaces the 7-column header, which is hidden once the grid stacks. */}
                          <span
                            className="d-lg-none fw-semibold text-uppercase"
                            style={{ fontSize: 'var(--text-2xs)', letterSpacing: 'var(--tracking-label)', color: tod ? 'var(--color-accent)' : 'var(--color-deep-400)' }}
                          >
                            {format(d, 'EEEE')}
                          </span>
                        </div>
                        {user?.role === 'student' && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setQuickTitle(''); setQuickCreateDate(key) }}
                            className="calendar-add-btn btn btn-link p-0 text-secondary"
                            aria-label={`Add personal task on ${format(d, 'MMMM d, yyyy')}`}
                            title="Add personal task"
                          >
                            <Plus size={12} />
                          </button>
                        )}
                      </div>
                      <div className="d-flex flex-column gap-1">
                        {dayEvents.slice(0, 6).map((ev: CalendarEvent, i: number) => {
                          const c = MOCKUP_COLORS[ev.type] || MOCKUP_COLORS.class
                          const chipStyle: React.CSSProperties = { backgroundColor: c.bg, borderColor: c.border, color: c.text, fontSize: '0.625rem', lineHeight: 1.2 }
                          const body = (
                            <>
                              {ev.time && <span className="fw-semibold">{ev.time} </span>}
                              {ev.title}
                            </>
                          )
                          return ev.kind === 'task' && ev.createdBy === user?.id ? (
                            <DraggableChip key={`${ev.id}-${i}`} id={String(ev.id)} className="calendar-week-chip border rounded-1 px-1 py-1 text-truncate" style={chipStyle} title={ev.title} onClick={handleChipClick(ev)}>
                              {body}
                            </DraggableChip>
                          ) : (
                            <div
                              key={`${ev.id}-${i}`}
                              className="calendar-week-chip border rounded-1 px-1 py-1 text-truncate"
                              style={{ ...chipStyle, cursor: ev.link ? 'pointer' : undefined }}
                              title={ev.title}
                              onClick={handleChipClick(ev)}
                              role={ev.link ? 'button' : undefined}
                              tabIndex={ev.link ? 0 : undefined}
                              onKeyDown={ev.link ? handleChipKeyDown(ev) : undefined}
                            >
                              {body}
                            </div>
                          )
                        })}
                      </div>
                    </DroppableDay>
                  )
                })}
              </div>
            </section>
          )}
          <DragOverlay>
            {activeDragTitle ? (
              <div className="rounded-2 border px-2 py-1 shadow-lg" style={{ borderColor: 'color-mix(in srgb, var(--color-accent) 45%, transparent)', backgroundColor: 'var(--color-surface)', fontSize: '0.625rem' }}>{activeDragTitle}</div>
            ) : null}
          </DragOverlay>
          </DndContext>

          {/* ========== DAY VIEW ========== */}
          {view === 'day' && (
            <section className="rounded-3 border p-4 shadow-sm" style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
              <h3 className="small fw-semibold mb-4" style={{ color: 'var(--color-deep-50)' }}>
                {format(selectedDate, 'EEEE, MMMM d, yyyy')}
              </h3>
              {(() => {
                const key = format(selectedDate, 'yyyy-MM-dd')
                const dayEvents = eventsByDate[key] || []
                if (dayEvents.length === 0) return <p className="small text-secondary">No events scheduled for this day.</p>
                return (
                  <div className="d-flex flex-column gap-3">
                    {(['class', 'exam', 'deadline', 'thesis', 'institutional'] as const).map(type => {
                      const typeEvents = dayEvents.filter((e: CalendarEvent) => e.type === type)
                      if (typeEvents.length === 0) return null
                      const c = MOCKUP_COLORS[type]
                      return (
                        <div key={type}>
                          <h4 className="d-flex align-items-center gap-2 fw-semibold text-uppercase mb-2" style={{ fontSize: '0.65rem', letterSpacing: '0.06em', color: 'var(--color-deep-400)' }}>
                            <span className="rounded-circle" style={{ height: 8, width: 8, backgroundColor: c.dot }} />
                            {LEGEND_LABELS[type]}
                          </h4>
                          <div className="d-flex flex-column gap-2">
                            {typeEvents.map((ev: CalendarEvent) => (
                              <div
                                key={ev.id}
                                className="border rounded-3 px-3 py-2"
                                style={{ backgroundColor: c.bg, borderColor: c.border, cursor: ev.link ? 'pointer' : undefined }}
                                onClick={handleChipClick(ev)}
                                role={ev.link ? 'button' : undefined}
                                tabIndex={ev.link ? 0 : undefined}
                                onKeyDown={ev.link ? handleChipKeyDown(ev) : undefined}
                              >
                                <div className="d-flex align-items-start justify-content-between gap-2">
                                  <div className="small fw-semibold" style={{ color: 'var(--color-deep-50)' }}>{ev.title}</div>
                                  <div className="d-flex align-items-center gap-2">
                                    <span className="rounded-circle flex-shrink-0" style={{ height: 6, width: 6, backgroundColor: c.dot }} />
                                    {showDelete && ev.kind === 'event' && (
                                      <button
                                        onClick={(e) => { e.stopPropagation(); setEventPendingDelete({ id: String(ev.id), title: ev.title }) }}
                                        className="btn btn-link p-0 text-danger d-inline-flex align-items-center justify-content-center flex-shrink-0"
                                        style={{ width: 32, height: 32 }}
                                        aria-label={`Delete ${ev.title}`}
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {ev.time && <div className="mt-1 text-secondary" style={{ fontSize: '0.625rem' }}>{ev.time}</div>}
                              </div>
                            ))}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )
              })()}
            </section>
          )}
        </div>

        {/* ===== RIGHT PANEL ===== */}
        <div className="col-12 col-lg-3 d-flex flex-column gap-3">
          {/* Legend */}
          <Card noPadding className="p-3">
            <h3 className="fw-semibold text-uppercase mb-3" style={{ fontSize: '0.65rem', letterSpacing: '0.06em', color: 'var(--color-deep-400)' }}>Event Legend</h3>
            <div className="d-flex flex-column gap-2">
              <div className="d-flex align-items-center gap-2 small">
                <span className="rounded-circle flex-shrink-0" style={{ height: 10, width: 10, backgroundColor: 'var(--color-accent)' }} />
                <span className="text-secondary">Today</span>
              </div>
              {EVENT_TYPES.map(type => {
                const c = MOCKUP_COLORS[type]
                return (
                  <div key={type} className="d-flex align-items-center gap-2 small">
                    <span className="rounded-circle flex-shrink-0" style={{ height: 10, width: 10, backgroundColor: c.dot }} />
                    <span className="text-secondary">{LEGEND_LABELS[type]}</span>
                  </div>
                )
              })}
            </div>
          </Card>

          {/* Stats cards */}
          <section className="d-flex flex-column gap-3">
            <div className="rounded-3 border p-3 shadow-sm" style={{ borderColor: 'color-mix(in srgb, var(--color-accent) 28%, transparent)', backgroundColor: 'color-mix(in srgb, var(--color-accent) 9%, transparent)' }}>
              <div className="fs-4 fw-bold" style={{ color: 'var(--color-accent-dark)' }}>{tasksThisMonth}</div>
              <div className="fw-medium text-uppercase" style={{ fontSize: '0.65rem', letterSpacing: '0.06em', color: 'var(--color-deep-400)' }}>Tasks This Month</div>
            </div>
            <div className="rounded-3 border p-3 shadow-sm" style={{ borderColor: 'rgba(229, 72, 77, 0.25)', backgroundColor: 'rgba(229, 72, 77, 0.08)' }}>
              <div className="fs-4 fw-bold" style={{ color: '#c22a3e' }}>{examsThisMonth}</div>
              <div className="fw-medium text-uppercase" style={{ fontSize: '0.65rem', letterSpacing: '0.06em', color: 'var(--color-deep-400)' }}>Exams Ahead</div>
            </div>
            <div className="rounded-3 border p-3 shadow-sm" style={{ borderColor: 'color-mix(in srgb, var(--color-purple) 28%, transparent)', backgroundColor: 'color-mix(in srgb, var(--color-purple) 11%, transparent)' }}>
              <div className="fs-4 fw-bold" style={{ color: 'var(--color-purple-dark)' }}>{totalEventsThisMonth}</div>
              <div className="fw-medium text-uppercase" style={{ fontSize: '0.65rem', letterSpacing: '0.06em', color: 'var(--color-deep-400)' }}>Events This Month</div>
            </div>
          </section>

          {/* Upcoming events */}
          <section className="rounded-3 border p-3 shadow-sm" style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
            <h3 className="fw-semibold text-uppercase mb-3" style={{ fontSize: '0.65rem', letterSpacing: '0.06em', color: 'var(--color-deep-400)' }}>Upcoming</h3>
            {upcomingEvents.length === 0 ? (
              <div className="rounded-4 border border-dashed px-3 py-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
                <p className="small fw-medium mb-0" style={{ color: 'var(--color-deep-200)' }}>No upcoming events</p>
                <p className="mt-1 mb-0" style={{ fontSize: '0.65rem', color: 'var(--color-deep-300)' }}>Deadlines and campus events will appear here.</p>
              </div>
            ) : (
              <div className="d-flex flex-column gap-3">
                {upcomingEvents.map((ev, i) => {
                  const c = MOCKUP_COLORS[ev.type] || MOCKUP_COLORS.class
                  const d = parseISO(ev.date)
                  return (
                    <div key={`${ev.title}-${i}`} className="d-flex gap-2">
                      <div className="d-flex flex-column align-items-center flex-shrink-0" style={{ width: 32 }}>
                        <span className="fw-semibold" style={{ fontSize: '0.6rem', lineHeight: 1.2, color: 'var(--color-deep-50)' }}>{format(d, 'MMM')}</span>
                        <span className="small fw-bold" style={{ lineHeight: 1.2, color: 'var(--color-deep-50)' }}>{format(d, 'd')}</span>
                      </div>
                      <div className="flex-grow-1" style={{ minWidth: 0 }}>
                        <div className="small fw-medium text-truncate" style={{ color: 'var(--color-deep-50)' }}>{ev.title}</div>
                        <div className="d-flex align-items-center gap-2 mt-1">
                          <span className="rounded-circle flex-shrink-0" style={{ height: 6, width: 6, backgroundColor: c.dot }} />
                          <span className="text-secondary text-truncate" style={{ fontSize: '0.6rem' }}>{LEGEND_LABELS[ev.type]}</span>
                          {ev.time && <span className="text-secondary" style={{ fontSize: '0.6rem' }}>· {ev.time}</span>}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Add Event Modal */}
      <Modal isOpen={showEventModal} onClose={() => setShowEventModal(false)} ariaLabelledBy="academic-calendar-event-modal-title">
        <div className="d-flex align-items-center justify-content-between mb-3">
          <h2 id="academic-calendar-event-modal-title" className="h6 mb-0" style={{ color: 'var(--color-deep-50)' }}>{user?.role === 'instructor' ? 'New Class' : 'New Event'}</h2>
          <button onClick={() => setShowEventModal(false)} className="btn btn-link p-1 text-secondary" aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleAddEvent} className="d-flex flex-column gap-3">
          <Input
            label="Title"
            isRequired
            value={eventForm.title}
            onChange={e => setEventForm(f => ({ ...f, title: e.target.value }))}
            placeholder="Event title"
          />
          <Textarea
            label="Description"
            value={eventForm.description}
            onChange={e => setEventForm(f => ({ ...f, description: e.target.value }))}
            placeholder="Optional description"
            rows={3}
          />
          <div className="row g-3">
            <div className="col-6">
              <label htmlFor="academic-calendar-event-date" className="form-label small">Date</label>
              <input id="academic-calendar-event-date" className="form-control" type="date" required value={eventForm.event_date} onChange={e => setEventForm(f => ({ ...f, event_date: e.target.value }))} />
            </div>
            <div className="col-6">
              <Select
                label="Type"
                value={eventForm.event_type}
                onChange={e => setEventForm(f => ({ ...f, event_type: e.target.value }))}
              >
                {user?.role === 'instructor' ? (
                  <SelectItem id="class" label="Class" />
                ) : (
                  <>
                    <SelectItem id="institutional" label="Event" />
                    <SelectItem id="exam" label="Exam" />
                    <SelectItem id="deadline" label="Deadline" />
                    <SelectItem id="thesis" label="Thesis" />
                    <SelectItem id="class" label="Class" />
                  </>
                )}
              </Select>
            </div>
          </div>
          <div className="row g-3">
            <div className="col-6">
              <label htmlFor="academic-calendar-event-start-time" className="form-label small">Start Time</label>
              <input id="academic-calendar-event-start-time" className="form-control" type="time" value={eventForm.start_time} onChange={e => setEventForm(f => ({ ...f, start_time: e.target.value }))} />
            </div>
            <div className="col-6">
              <label htmlFor="academic-calendar-event-end-time" className="form-label small">End Time</label>
              <input id="academic-calendar-event-end-time" className="form-control" type="time" value={eventForm.end_time} onChange={e => setEventForm(f => ({ ...f, end_time: e.target.value }))} />
            </div>
          </div>
          <Input
            label="Location"
            value={eventForm.location}
            onChange={e => setEventForm(f => ({ ...f, location: e.target.value }))}
            placeholder="Room / building"
          />
          {eventError && (
            <div className="rounded-3 px-3 py-2 small" style={{ backgroundColor: 'rgba(229, 72, 77, 0.08)', border: '1px solid rgba(229, 72, 77, 0.2)', color: '#e5484d' }}>{eventError}</div>
          )}
          <div className="d-flex gap-2 pt-1">
            <Button type="button" color="secondary" size="sm" className="flex-grow-1" onClick={() => setShowEventModal(false)}>Cancel</Button>
            <Button type="submit" color="primary" size="sm" className="flex-grow-1" isDisabled={saving}>
              {saving ? 'Saving...' : user?.role === 'instructor' ? 'Create Class' : 'Create Event'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Quick-create personal task modal (students only) */}
      <Modal isOpen={!!quickCreateDate && user?.role === 'student'} onClose={() => setQuickCreateDate(null)} maxWidth={360} ariaLabelledBy="academic-calendar-quick-create-title">
        <div className="d-flex align-items-center justify-content-between mb-3">
          <h2 id="academic-calendar-quick-create-title" className="h6 mb-0" style={{ color: 'var(--color-deep-50)' }}>New Personal Task</h2>
          <button onClick={() => setQuickCreateDate(null)} className="btn btn-link p-1 text-secondary" aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleQuickCreate} className="d-flex flex-column gap-3">
          <Input
            label="Title"
            isRequired
            ref={quickTitleRef}
            value={quickTitle}
            onChange={e => setQuickTitle(e.target.value)}
            placeholder="e.g. Review Chapter 4"
          />
          <div>
            <label htmlFor="academic-calendar-quick-date" className="form-label small">Date</label>
            <input id="academic-calendar-quick-date" className="form-control" type="date" readOnly value={quickCreateDate ?? ''} />
          </div>
          <div className="d-flex gap-2 pt-1">
            <Button type="button" color="secondary" size="sm" className="flex-grow-1" onClick={() => setQuickCreateDate(null)}>Cancel</Button>
            <Button type="submit" color="primary" size="sm" className="flex-grow-1" isDisabled={quickSaving}>
              {quickSaving ? 'Adding...' : 'Add Task'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete-event confirmation (admin only — `showDelete`) */}
      <Modal
        isOpen={!!eventPendingDelete}
        onClose={() => setEventPendingDelete(null)}
        maxWidth={400}
        ariaLabelledBy="academic-calendar-delete-event-title"
      >
        <div className="d-flex align-items-start gap-3 mb-4">
          <div className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0 bg-danger-subtle" style={{ width: 36, height: 36 }}>
            <Trash2 size={18} className="text-danger" />
          </div>
          <div>
            <h2 id="academic-calendar-delete-event-title" className="h6 mb-1" style={{ color: 'var(--color-deep-50)' }}>Delete &ldquo;{eventPendingDelete?.title}&rdquo;?</h2>
            <p className="small mb-0" style={{ color: 'var(--color-deep-300)' }}>
              This campus event will be removed from the academic calendar for every student and instructor. This cannot be undone.
            </p>
          </div>
        </div>
        <div className="d-flex gap-2">
          <Button type="button" color="secondary" size="sm" className="flex-grow-1" onClick={() => setEventPendingDelete(null)}>Cancel</Button>
          <Button type="button" color="primary-destructive" size="sm" className="flex-grow-1" isDisabled={deletingEvent} onClick={handleDeleteEvent}>
            {deletingEvent ? 'Deleting...' : 'Delete Event'}
          </Button>
        </div>
      </Modal>
    </div>
  )
}

/** Day cell droppable target (id = yyyy-MM-dd) for drag-to-reschedule. */
function DroppableDay({ id, className, style, onClick, children }: { id: string; className: string; style?: React.CSSProperties; onClick?: () => void; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <div
      ref={setNodeRef}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } } : undefined}
      className={className}
      style={{
        ...style,
        ...(isOver ? { backgroundColor: 'color-mix(in srgb, var(--color-accent) 11%, transparent)', boxShadow: 'inset 0 0 0 2px color-mix(in srgb, var(--color-accent) 45%, transparent)' } : null),
      }}
    >
      {children}
    </div>
  )
}

/** Draggable task chip (id = task id). Only used for tasks owned by the current user. */
function DraggableChip({ id, className, style, title, onClick, children }: { id: string; className: string; style?: React.CSSProperties; title: string; onClick?: (e: React.MouseEvent) => void; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id })
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      className={className}
      style={{ ...DRAG_TOUCH_STYLE, ...style, opacity: isDragging ? 0.4 : 1, cursor: isDragging ? 'grabbing' : 'grab' }}
      title={title}
      onClick={onClick}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && onClick) {
          e.preventDefault()
          onClick(e as unknown as React.MouseEvent)
        }
      }}
    >
      {children}
    </div>
  )
}
