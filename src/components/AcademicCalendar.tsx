import { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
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

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']

function formatKey(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

const EVENT_TYPES: string[] = ['class', 'exam', 'deadline', 'thesis', 'institutional']

const TYPE_ORDER: Record<string, number> = { class: 0, exam: 1, deadline: 2, thesis: 3, institutional: 4 }

const MOCKUP_COLORS: Record<string, { dot: string; bg: string; text: string; border: string }> = {
  class:         { dot: 'bg-cyan',    bg: 'bg-cyan/8',    text: 'text-cyan',        border: 'border-cyan/25' },
  exam:          { dot: 'bg-rose',    bg: 'bg-rose/8',    text: 'text-rose-dark',   border: 'border-rose/25' },
  deadline:      { dot: 'bg-amber',   bg: 'bg-amber/8',   text: 'text-amber-dark',  border: 'border-amber/25' },
  thesis:        { dot: 'bg-purple',  bg: 'bg-purple/10', text: 'text-purple-dark', border: 'border-purple/25' },
  institutional: { dot: 'bg-gold',    bg: 'bg-gold/10',   text: 'text-gold-dark',   border: 'border-gold/25' },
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

  async function handleDeleteEvent(id: string, title: string) {
    const { error } = await supabase.from('institutional_events').delete().eq('id', id)
    if (error) {
      toast.error('Failed to delete event', { description: error.message })
      return
    }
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

  // Navigation
  const prevMonth = () => { if (month === 0) { setYear(y => y - 1); setMonth(11) } else setMonth(m => m - 1) }
  const nextMonth = () => { if (month === 11) { setYear(y => y + 1); setMonth(0) } else setMonth(m => m + 1) }
  const goToday = () => { setYear(today.getFullYear()); setMonth(today.getMonth()); setSelectedDate(today) }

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
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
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
    <div className="space-y-0">
      {/* Header — only shown when not embedded */}
      {!embedded && (
        <header className="flex items-start justify-end gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <SegmentedControl
              aria-label="Calendar view"
              options={[
                { id: 'day', label: 'Day' },
                { id: 'week', label: 'Week' },
                { id: 'month', label: 'Month' },
              ]}
              selectedKeys={new Set([view])}
              onSelectionChange={(keys) => {
                const next = Array.from(keys)[0]
                if (next) setView(next as 'day' | 'week' | 'month')
              }}
            />
            {user?.role !== 'student' && (
              <Button size="sm" color="primary" iconLeading={Plus} onClick={() => setShowEventModal(true)}>
                {user?.role === 'instructor' ? 'Add Class' : 'Add Event'}
              </Button>
            )}
          </div>
        </header>
      )}

      <div className={`${embedded ? '' : 'mt-5'} grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]`}>
        {/* ===== CALENDAR GRID ===== */}
        <div>
          {/* Month navigation */}
          <div className="flex items-center justify-between mb-3">
            <Button size="sm" color="secondary" iconLeading={ChevronLeft} aria-label="Previous month" onClick={prevMonth} />
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-ink">{MONTHS[month]} {year}</h2>
              <Button size="sm" color="secondary" onClick={goToday}>Today</Button>
            </div>
            <Button size="sm" color="secondary" iconLeading={ChevronRight} aria-label="Next month" onClick={nextMonth} />
          </div>

          <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          {/* ========== MONTH VIEW ========== */}
          {view === 'month' && (
            <section className="rounded-lg border border-border-cream bg-surface shadow-sm overflow-hidden">
              {/* Day headers */}
              <div className="grid grid-cols-7 border-b border-border-cream text-center">
                {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(h => (
                  <div key={h} className="py-2 text-[11px] font-semibold text-deep-400 uppercase tracking-wider">{h}</div>
                ))}
              </div>

              {/* Grid */}
              <div className="grid grid-cols-7">
                {grid.map((cell, idx) => {
                  const sel = isSameDay(cell.date, selectedDate)
                  const tod = isToday(cell.date)
                  const dateKey = format(cell.date, 'yyyy-MM-dd')
                  return (
                    <DroppableDay
                      key={idx}
                      id={dateKey}
                      onClick={() => { setSelectedDate(cell.date); if (!cell.inMonth) setMonth(cell.date.getMonth()) }}
                      className={`group min-h-[92px] border-b border-r border-border-cream p-2 transition-colors cursor-pointer ${
                        cell.inMonth ? 'hover:bg-surface-warm/50' : 'opacity-35'
                      } ${sel ? 'bg-accent/6 ring-1 ring-inset ring-accent/30' : ''}`}
                    >
                      <div className="flex items-start justify-between">
                        <div className={`inline-flex items-center justify-center h-6 w-6 rounded-full text-[11px] font-medium mb-0.5 ${
                          tod ? 'bg-accent text-white font-bold' : sel ? 'text-accent-dark' : cell.inMonth ? 'text-deep-100' : 'text-deep-400'
                        }`}>
                          {cell.day}
                        </div>
                        {user?.role === 'student' && cell.inMonth && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setQuickTitle(''); setQuickCreateDate(dateKey) }}
                            className="opacity-60 group-hover:opacity-100 rounded p-0.5 text-deep-400 hover:text-accent hover:bg-accent/10 transition-opacity"
                            aria-label={`Add personal task on ${dateKey}`}
                            title="Add personal task"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        )}
                      </div>

                      {/* Event blocks */}
                      <div className="space-y-0.5">
                        {cell.events.slice(0, 3).map((ev: CalendarEvent, i: number) => {
                          const c = MOCKUP_COLORS[ev.type] || MOCKUP_COLORS.class
                          const cls = `${c.bg} ${c.border} border rounded px-1.5 py-0.5 text-[10px] leading-tight flex items-start gap-1 ${c.text}${ev.link ? ' hover:brightness-95' : ''}`
                          const body = (
                            <>
                              <span className={`mt-1 inline-block h-1.5 w-1.5 rounded-full shrink-0 ${c.dot}`} />
                              <span className="flex-1 line-clamp-2 break-words">{compactEventTitle(ev.title)}</span>
                              {showDelete && ev.kind === 'event' && (
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleDeleteEvent(String(ev.id), ev.title) }}
                                  className="ml-0.5 shrink-0 opacity-0 group-hover:opacity-100 hover:text-rose"
                                  aria-label={`Delete ${ev.title}`}
                                >
                                  <Trash2 className="h-2.5 w-2.5" />
                                </button>
                              )}
                            </>
                          )
                          return ev.kind === 'task' && ev.createdBy === user?.id ? (
                            <DraggableChip key={`${ev.id}-${i}`} id={String(ev.id)} className={cls} title={ev.title} onClick={handleChipClick(ev)}>
                              {body}
                            </DraggableChip>
                          ) : (
                            <div
                              key={`${ev.id}-${i}`}
                              className={`${cls}${ev.link ? ' cursor-pointer' : ''}`}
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
                          <div className="text-[9px] text-muted pl-1">+{cell.events.length - 3} more</div>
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
            <section className="rounded-lg border border-border-cream bg-surface shadow-sm overflow-hidden">
              <div className="grid grid-cols-7 border-b border-border-warm text-center">
                {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((h, i) => (
                  <div key={h} className={`py-2 text-[11px] font-semibold uppercase tracking-wider ${
                    isSameDay(weekDays[i], today) ? 'text-accent' : 'text-muted'
                  }`}>{h}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 min-h-[300px]">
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
                      className={`group border-r border-border-cream p-2 min-h-[200px] cursor-pointer transition-colors hover:bg-accent/3 ${
                        sel ? 'bg-accent/5 ring-1 ring-inset ring-accent/20' : ''
                      } ${idx === 6 ? 'border-r-0' : ''}`}
                    >
                      <div className="flex items-start justify-between mb-1">
                        <div className={`inline-flex items-center justify-center h-6 w-6 rounded-full text-[11px] font-medium ${
                          tod ? 'bg-accent text-white font-bold' : sel ? 'text-accent-dark' : 'text-deep-100'
                        }`}>
                          {d.getDate()}
                        </div>
                        {user?.role === 'student' && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setQuickTitle(''); setQuickCreateDate(key) }}
                            className="opacity-60 group-hover:opacity-100 rounded p-0.5 text-deep-400 hover:text-accent hover:bg-accent/10 transition-opacity"
                            aria-label={`Add personal task on ${key}`}
                            title="Add personal task"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <div className="space-y-0.5">
                        {dayEvents.slice(0, 6).map((ev: CalendarEvent, i: number) => {
                          const c = MOCKUP_COLORS[ev.type] || MOCKUP_COLORS.class
                          const cls = `${c.bg} ${c.border} border rounded px-1 py-0.5 text-[10px] leading-tight truncate ${c.text}${ev.link ? ' hover:brightness-95' : ''}`
                          const body = (
                            <>
                              {ev.time && <span className="font-semibold">{ev.time} </span>}
                              {ev.title}
                            </>
                          )
                          return ev.kind === 'task' && ev.createdBy === user?.id ? (
                            <DraggableChip key={`${ev.id}-${i}`} id={String(ev.id)} className={cls} title={ev.title} onClick={handleChipClick(ev)}>
                              {body}
                            </DraggableChip>
                          ) : (
                            <div
                              key={`${ev.id}-${i}`}
                              className={`${cls}${ev.link ? ' cursor-pointer' : ''}`}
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
              <div className="rounded-md border border-accent/40 bg-surface px-2 py-1 text-[10px] shadow-lg">{activeDragTitle}</div>
            ) : null}
          </DragOverlay>
          </DndContext>

          {/* ========== DAY VIEW ========== */}
          {view === 'day' && (
            <section className="rounded-lg border border-border-cream bg-surface p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-ink mb-4">
                {format(selectedDate, 'EEEE, MMMM d, yyyy')}
              </h3>
              {(() => {
                const key = format(selectedDate, 'yyyy-MM-dd')
                const dayEvents = eventsByDate[key] || []
                if (dayEvents.length === 0) return <p className="text-sm text-muted">No events scheduled for this day.</p>
                return (
                  <div className="space-y-3">
                    {(['class', 'exam', 'deadline', 'thesis', 'institutional'] as const).map(type => {
                      const typeEvents = dayEvents.filter((e: CalendarEvent) => e.type === type)
                      if (typeEvents.length === 0) return null
                      const c = MOCKUP_COLORS[type]
                      return (
                        <div key={type}>
                          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5 mb-2">
                            <span className={`inline-block h-2 w-2 rounded-full ${c.dot}`} />
                            {LEGEND_LABELS[type]}
                          </h4>
                          <div className="space-y-1.5">
                            {typeEvents.map((ev: CalendarEvent) => (
                              <div
                                key={ev.id}
                                className={`${c.bg} ${c.border} border rounded-lg px-3 py-2${ev.link ? ' cursor-pointer hover:brightness-95' : ''}`}
                                onClick={handleChipClick(ev)}
                                role={ev.link ? 'button' : undefined}
                                tabIndex={ev.link ? 0 : undefined}
                                onKeyDown={ev.link ? handleChipKeyDown(ev) : undefined}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="text-xs font-semibold text-ink">{ev.title}</div>
                                  <div className="flex items-center gap-2">
                                    <span className={`inline-block h-1.5 w-1.5 rounded-full shrink-0 ${c.dot}`} />
                                    {showDelete && ev.kind === 'event' && (
                                      <button
                                        onClick={(e) => { e.stopPropagation(); handleDeleteEvent(String(ev.id), ev.title) }}
                                        className="text-muted hover:text-rose"
                                        aria-label={`Delete ${ev.title}`}
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {ev.time && <div className="mt-0.5 text-[10px] text-muted">{ev.time}</div>}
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
        <div className="space-y-4">
          {/* Legend */}
          <Card noPadding className="p-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted mb-3">Event Legend</h3>
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 text-xs">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-accent shrink-0" />
                <span className="text-muted">Today</span>
              </div>
              {EVENT_TYPES.map(type => {
                const c = MOCKUP_COLORS[type]
                return (
                  <div key={type} className="flex items-center gap-2.5 text-xs">
                    <span className={`inline-block h-2.5 w-2.5 rounded-full shrink-0 ${c.dot}`} />
                    <span className="text-muted">{LEGEND_LABELS[type]}</span>
                  </div>
                )
              })}
            </div>
          </Card>

          {/* Stats cards */}
          <section className="space-y-3">
            <div className="rounded-lg border border-accent/20 bg-accent/8 p-4 shadow-sm">
              <div className="text-xl font-bold text-accent-dark">{tasksThisMonth}</div>
              <div className="text-[11px] text-deep-400 font-medium uppercase tracking-wider">Tasks This Month</div>
            </div>
            <div className="rounded-lg border border-rose/25 bg-rose/8 p-4 shadow-sm">
              <div className="text-xl font-bold text-rose-dark">{examsThisMonth}</div>
              <div className="text-[11px] text-deep-400 font-medium uppercase tracking-wider">Exams Ahead</div>
            </div>
            <div className="rounded-lg border border-purple/25 bg-purple/10 p-4 shadow-sm">
              <div className="text-xl font-bold text-purple-dark">{totalEventsThisMonth}</div>
              <div className="text-[11px] text-deep-400 font-medium uppercase tracking-wider">Events This Month</div>
            </div>
          </section>

          {/* Upcoming events */}
          <section className="rounded-lg border border-border-cream bg-surface p-4 shadow-sm">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-deep-400 mb-3">Upcoming</h3>
            {upcomingEvents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border-warm bg-surface px-3 py-4 text-center">
                <p className="text-xs font-medium text-deep-200">No upcoming events</p>
                <p className="mt-1 text-[11px] text-deep-300">Deadlines and campus events will appear here.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingEvents.map((ev, i) => {
                  const c = MOCKUP_COLORS[ev.type] || MOCKUP_COLORS.class
                  const d = parseISO(ev.date)
                  return (
                    <div key={`${ev.title}-${i}`} className="flex gap-2.5">
                      <div className="flex flex-col items-center shrink-0 w-8">
                        <span className="text-[10px] font-semibold text-ink leading-tight">{format(d, 'MMM')}</span>
                        <span className="text-sm font-bold text-ink leading-tight">{format(d, 'd')}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium text-ink line-clamp-2">{ev.title}</div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className={`inline-block h-1.5 w-1.5 rounded-full ${c.dot}`} />
                          <span className="text-[10px] text-muted truncate">{LEGEND_LABELS[ev.type]}</span>
                          {ev.time && <span className="text-[10px] text-muted">· {ev.time}</span>}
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
      {showEventModal && (
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- decorative backdrop; mouse-only convenience close, keyboard/AT users have the equivalent close button below
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowEventModal(false)}>
          {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- stopPropagation guard only, no real interactive action */}
          <div className="w-full max-w-md rounded-xl border border-border-warm bg-surface p-6 shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-ink">{user?.role === 'instructor' ? 'New Class' : 'New Event'}</h2>
              <button onClick={() => setShowEventModal(false)} className="p-1 rounded-lg text-deep-400 hover:text-deep-100 hover:bg-surface-warm transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddEvent} className="space-y-3">
              <Input
                label="Title"
                isRequired
                value={eventForm.title}
                onChange={value => setEventForm(f => ({ ...f, title: value }))}
                placeholder="Event title"
              />
              <Textarea
                label="Description"
                value={eventForm.description}
                onChange={value => setEventForm(f => ({ ...f, description: value }))}
                placeholder="Optional description"
                rows={3}
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="academic-calendar-event-date" className="text-[11px] font-semibold uppercase tracking-wider text-muted mb-1 block">Date *</label>
                  <input id="academic-calendar-event-date" className="input-field w-full" type="date" value={eventForm.event_date} onChange={e => setEventForm(f => ({ ...f, event_date: e.target.value }))} required />
                </div>
                <Select
                  label="Type"
                  selectedKey={eventForm.event_type}
                  onSelectionChange={key => setEventForm(f => ({ ...f, event_type: String(key) }))}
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="academic-calendar-event-start-time" className="text-[11px] font-semibold uppercase tracking-wider text-muted mb-1 block">Start Time</label>
                  <input id="academic-calendar-event-start-time" className="input-field w-full" type="time" value={eventForm.start_time} onChange={e => setEventForm(f => ({ ...f, start_time: e.target.value }))} />
                </div>
                <div>
                  <label htmlFor="academic-calendar-event-end-time" className="text-[11px] font-semibold uppercase tracking-wider text-muted mb-1 block">End Time</label>
                  <input id="academic-calendar-event-end-time" className="input-field w-full" type="time" value={eventForm.end_time} onChange={e => setEventForm(f => ({ ...f, end_time: e.target.value }))} />
                </div>
              </div>
              <Input
                label="Location"
                value={eventForm.location}
                onChange={value => setEventForm(f => ({ ...f, location: value }))}
                placeholder="Room / building"
              />
              {eventError && (
                <div className="rounded-lg bg-rose/8 border border-rose/20 px-4 py-2.5 text-xs text-rose">{eventError}</div>
              )}
              <div className="flex gap-2 pt-1">
                <Button type="button" color="secondary" size="sm" className="flex-1" onClick={() => setShowEventModal(false)}>Cancel</Button>
                <Button type="submit" color="primary" size="sm" className="flex-1" isDisabled={saving}>
                  {saving ? 'Saving...' : user?.role === 'instructor' ? 'Create Class' : 'Create Event'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick-create personal task modal (students only) */}
      {quickCreateDate && user?.role === 'student' && (
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- decorative backdrop; mouse-only convenience close, keyboard/AT users have the equivalent close button below
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setQuickCreateDate(null)}>
          {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- stopPropagation guard only, no real interactive action */}
          <div className="w-full max-w-sm rounded-xl border border-border-warm bg-surface p-6 shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-ink">New Personal Task</h2>
              <button onClick={() => setQuickCreateDate(null)} className="p-1 rounded-lg text-deep-400 hover:text-deep-100 hover:bg-surface-warm transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleQuickCreate} className="space-y-3">
              <Input
                label="Title"
                isRequired
                ref={quickTitleRef}
                value={quickTitle}
                onChange={value => setQuickTitle(value)}
                placeholder="e.g. Review Chapter 4"
              />
              <div>
                <label htmlFor="academic-calendar-quick-task-date" className="text-[11px] font-semibold uppercase tracking-wider text-muted mb-1 block">Date</label>
                <input id="academic-calendar-quick-task-date" className="input-field w-full" type="date" value={quickCreateDate} readOnly />
              </div>
              <div className="flex gap-2 pt-1">
                <Button type="button" color="secondary" size="sm" className="flex-1" onClick={() => setQuickCreateDate(null)}>Cancel</Button>
                <Button type="submit" color="primary" size="sm" className="flex-1" isDisabled={quickSaving}>
                  {quickSaving ? 'Adding...' : 'Add Task'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

/** Day cell droppable target (id = yyyy-MM-dd) for drag-to-reschedule. */
function DroppableDay({ id, className, onClick, children }: { id: string; className: string; onClick?: () => void; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <div
      ref={setNodeRef}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } } : undefined}
      className={`${className}${isOver ? ' bg-accent/10 ring-2 ring-inset ring-accent/40' : ''}`}
    >
      {children}
    </div>
  )
}

/** Draggable task chip (id = task id). Only used for tasks owned by the current user. */
function DraggableChip({ id, className, title, onClick, children }: { id: string; className: string; title: string; onClick?: (e: React.MouseEvent) => void; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id })
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      className={`${className} cursor-grab active:cursor-grabbing`}
      style={{ opacity: isDragging ? 0.4 : 1 }}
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
