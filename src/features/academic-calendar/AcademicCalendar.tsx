import './academic-calendar.css'
import { Input as DateInput } from '@/components/ui/input'
import { insertCreatedRecord } from '../../lib/createRecord'
import { useState, useMemo, useEffect, useRef } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  DndContext,
  DragOverlay,
  pointerWithin,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { useDragSensors } from '../../hooks/useDragSensors'
import { DraggableChip, DroppableDay } from './CalendarDragTargets'
import { supabase } from '../../lib/supabase'
import useTasks from '../../hooks/useTasks'
import { TaskLoadError } from '../tasks/TaskLoadError'
import useAuth from '../../hooks/useAuth'
import { useCreationNavigation } from '../../hooks/useCreationNavigation'
import useOnlineStatus from '../../hooks/useOnlineStatus'
import type { Task } from '../../hooks/useTasks'
import { format, startOfWeek, addDays, addMonths, isSameDay, isToday, parseISO } from 'date-fns'
import { AlertTriangle, ChevronLeft, ChevronRight, CloudUpload, Plus, X, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Card } from '@/components/base/card/card'
import { Button } from '@/components/base/buttons/button'
import { Input } from '@/components/base/input/input'
import { Textarea } from '@/components/base/textarea/textarea'
import { Select, SelectItem } from '@/components/base/select/select'
import { SegmentedControl } from '@/components/application/tabs/segmented-control'
import { Modal } from '@/components/base/modal/modal'
import { calendarDateKey, compactEventTitle, taskDateKey } from './calendarDateModel'
import { compareEntries, EVENT_TYPES, LEGEND_LABELS, MOCKUP_COLORS, MONTHS, selectUpcomingEntries, type CalendarEvent } from './calendarEventModel'
import { useCalendarEvents } from './useCalendarEvents'
import { readCalendarUrlState, writeCalendarUrlState, type CalendarUrlState } from './calendarUrlState'


interface AcademicCalendarProps {
  /** Hides the page-level header area (for embedding in tabs) */
  embedded?: boolean
  /** Shows delete buttons on events (admin-only feature) */
  showDelete?: boolean
  /** Callback fired after an event is successfully added */
  onEventAdded?: () => void
}

type InstructorSection = { id: string; name: string; code: string; section: string | null }

function isPersonalTask(task: Task) {
  return !task.project_id && !task.section_id
}

function TaskSyncMarker({ state }: { state?: Task['offlineMutationState'] }) {
  if (state === 'pending' || state === 'pending-delete') {
    return (
      <span
        aria-label="Saved locally; syncs when online."
        className="tw:inline-flex tw:shrink-0 tw:items-center"
        title="Saved locally; syncs when online."
      >
        <CloudUpload size={11} aria-hidden="true" />
      </span>
    )
  }

  if (state === 'needs-attention') {
    return (
      <span
        aria-label="Sync needs attention. Review this task on the task board."
        className="tw:inline-flex tw:shrink-0 tw:items-center"
        title="Sync needs attention. Review this task on the task board."
      >
        <AlertTriangle size={11} aria-hidden="true" />
      </span>
    )
  }

  return null
}

export default function AcademicCalendar({ embedded = false, showDelete = false, onEventAdded }: AcademicCalendarProps) {
  const { tasks, createTask, updateTask, error: taskError, refresh: refreshTasks } = useTasks()
  const { user } = useAuth()
  const location = useLocation()
  const creationNavigation = useCreationNavigation({ accountId: user?.id, scopeKey: `calendar:${user?.role}:${embedded}` })
  const isOnline = useOnlineStatus()
  const navigate = useNavigate()
  const today = useMemo(() => new Date(), [])
  const [searchParams, setSearchParams] = useSearchParams()
  const { date: selectedDate, view } = useMemo(() => readCalendarUrlState(searchParams, today), [searchParams, today])
  const year = selectedDate.getFullYear()
  const month = selectedDate.getMonth()
  const setCalendarState = (next: CalendarUrlState) => setSearchParams(current => writeCalendarUrlState(current, next))
  const setSelectedDate = (date: Date) => setCalendarState({ date, view })
  const setView = (nextView: CalendarUrlState['view']) => setCalendarState({ date: selectedDate, view: nextView })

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
  const [instructorSections, setInstructorSections] = useState<InstructorSection[]>([])
  const [sectionsForUserId, setSectionsForUserId] = useState<string | null>(null)
  const [sectionsError, setSectionsError] = useState('')
  const [sectionsLoading, setSectionsLoading] = useState(true)
  const [sectionLoadAttempt, setSectionLoadAttempt] = useState(0)
  const [selectedSectionId, setSelectedSectionId] = useState('')
  const dayHeadingRef = useRef<HTMLHeadingElement>(null)
  const navHeadingRef = useRef<HTMLHeadingElement>(null)
  const focusDayAfterNavigation = useRef(false)
  const focusGridDate = useRef<string | null>(null)

  useEffect(() => {
    if (!focusGridDate.current) return
    const key = focusGridDate.current
    focusGridDate.current = null
    document.querySelector<HTMLButtonElement>(`[data-calendar-date="${key}"]`)?.focus()
  }, [selectedDate, view])

  function handleGridDayKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, date: Date) {
    let next: Date
    switch (event.key) {
      case 'ArrowLeft': next = addDays(date, -1); break
      case 'ArrowRight': next = addDays(date, 1); break
      case 'ArrowUp': next = addDays(date, -7); break
      case 'ArrowDown': next = addDays(date, 7); break
      case 'Home': next = startOfWeek(date, { weekStartsOn: 0 }); break
      case 'End': next = addDays(startOfWeek(date, { weekStartsOn: 0 }), 6); break
      case 'PageUp': next = addMonths(date, -1); break
      case 'PageDown': next = addMonths(date, 1); break
      default: return
    }
    event.preventDefault()
    event.stopPropagation()
    focusGridDate.current = format(next, 'yyyy-MM-dd')
    setSelectedDate(next)
  }

  useEffect(() => {
    if (view !== 'day' || !focusDayAfterNavigation.current) return
    focusDayAfterNavigation.current = false
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    dayHeadingRef.current?.scrollIntoView?.({ block: 'start', behavior: reducedMotion ? 'instant' : 'smooth' })
    dayHeadingRef.current?.focus()
  }, [view, selectedDate])

  function openEventModal() {
    setEventForm(form => ({ ...form, event_date: format(selectedDate, 'yyyy-MM-dd') }))
    setEventError('')
    setShowEventModal(true)
  }

  useEffect(() => {
    if (user?.role !== 'instructor') return
    let active = true
    void (async () => {
      const { data, error } = await supabase.from('course_sections')
        .select('id, name, code, section').eq('instructor_id', user.id)
      if (!active) return
      setInstructorSections((data ?? []) as InstructorSection[])
      setSectionsForUserId(user.id)
      setSectionsError(error ? 'Could not load your course sections. Please retry.' : '')
      setSectionsLoading(false)
    })()
    return () => { active = false }
  }, [user?.id, user?.role, sectionLoadAttempt])

  // Deleting a campus-wide event is confirmed in a dialog rather than on first click:
  // the trigger is a tiny inline glyph and the blast radius is every student and
  // instructor who sees the academic calendar.
  const [eventPendingDelete, setEventPendingDelete] = useState<{ id: string; title: string; kind: 'event' | 'course-class' } | null>(null)
  const [deletingEvent, setDeletingEvent] = useState(false)
  const [eventDetails, setEventDetails] = useState<CalendarEvent | null>(null)
  const [confirmDetailsDelete, setConfirmDetailsDelete] = useState(false)
  const [moveTask, setMoveTask] = useState<{ id: string; title: string; date: string } | null>(null)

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

  // Drag reschedules are optimistic; creation uses the shared task list.
  const [dueDateOverrides, setDueDateOverrides] = useState<Record<string, string>>({})

  useEffect(() => {
    const clearResolvedOverrides = () => setDueDateOverrides({})
    window.addEventListener('devsched-offline-sync-discarded', clearResolvedOverrides)
    window.addEventListener('devsched-offline-sync-updated', clearResolvedOverrides)
    return () => {
      window.removeEventListener('devsched-offline-sync-discarded', clearResolvedOverrides)
      window.removeEventListener('devsched-offline-sync-updated', clearResolvedOverrides)
    }
  }, [])

  async function handleAddEvent(e: React.FormEvent) {
    e.preventDefault()
    if (!isOnline) {
      setEventError('An internet connection is required to create calendar events.')
      return
    }
    if (!eventForm.title.trim()) { setEventError('Title is required'); return }
    if (eventForm.start_time && eventForm.end_time && eventForm.end_time <= eventForm.start_time) {
      setEventError('End time must be after start time.')
      return
    }
    if (user?.role === 'instructor' && !instructorSections.some(section => section.id === selectedSectionId)) {
      setEventError('Select one of your course sections.')
      return
    }
    setSaving(true)
    setEventError('')
    const context = creationNavigation.begin(JSON.stringify([eventForm, selectedSectionId]))
    const id = context.ids[0]
    const createdDate = eventForm.event_date

    const eventFields = {
      id,
      title: eventForm.title.trim(),
      description: eventForm.description.trim() || null,
      event_date: eventForm.event_date,
      start_time: eventForm.start_time || null,
      end_time: eventForm.end_time || null,
      location: eventForm.location.trim() || null,
      created_by: user?.id,
    }
    try {
      if (user?.role === 'instructor') {
        await insertCreatedRecord('course_calendar_events', [{ ...eventFields, section_id: selectedSectionId }])
      } else {
        await insertCreatedRecord('institutional_events', [{ ...eventFields, event_type: eventForm.event_type }])
      }
    } catch (error) {
      setEventError(error && typeof error === 'object' && 'message' in error ? String(error.message) : 'Calendar entry could not be saved.')
      return
    } finally { setSaving(false) }

    setShowEventModal(false)
    setSelectedSectionId('')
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
    const params = writeCalendarUrlState(searchParams, { date: parseISO(createdDate), view: 'day' })
    creationNavigation.reveal(context, { id, href: `${location.pathname}?${params}`, elementId: `calendar-${user?.role === 'instructor' ? 'course-class' : 'event'}-${id}`, label: 'Calendar entry' })
  }

  async function deleteCalendarEvent(target: { id: string; title: string; kind: 'event' | 'course-class' }) {
    if (!isOnline) {
      toast.error('An internet connection is required to delete calendar events.')
      return
    }
    const { id, title, kind } = target
    setDeletingEvent(true)
    const { data, error } = await supabase.from(kind === 'course-class' ? 'course_calendar_events' : 'institutional_events').delete().eq('id', id).select('id')
    setDeletingEvent(false)
    if (error || data?.length !== 1) {
      toast.error('Failed to delete event', { description: error?.message ?? 'No event was deleted. Your access may have changed.' })
      if (!error) fetchCalendarData()
      return
    }
    setEventPendingDelete(null)
    setEventDetails(null)
    setConfirmDetailsDelete(false)
    toast.success(`"${title}" deleted`)
    fetchCalendarData()
  }

  function handleDeleteEvent() {
    if (eventPendingDelete) void deleteCalendarEvent(eventPendingDelete)
  }

  async function handleQuickCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!user || !quickCreateDate) return
    const title = quickTitle.trim()
    if (!title) return
    const context = creationNavigation.begin()
    setQuickSaving(true)
    try {
      const created = await createTask(title, { dueDate: quickCreateDate })
      toast.success('Task added', { description: `"${title}" on ${quickCreateDate}` })
      setQuickCreateDate(null)
      setQuickTitle('')
      const params = writeCalendarUrlState(searchParams, { date: parseISO(quickCreateDate), view: 'day' })
      creationNavigation.reveal(context, { id: created.id, href: `${location.pathname}?${params}`, elementId: `calendar-task-${created.id}`, label: 'Task' })
    } catch (error) {
      toast.error('Failed to add task', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setQuickSaving(false)
    }
  }

  // Live events + project due dates from DB
  const { liveEvents, projectDues, error: calendarError, loading: calendarLoading, refresh: fetchCalendarData } = useCalendarEvents(year, month, today, user?.id)

  const allEvents = liveEvents

  // Current user's tasks with optimistic due-date overrides applied
  const myEffectiveTasks = useMemo(() => {
    return tasks
      .filter(t => t.assigned_to === user?.id || t.created_by === user?.id)
      .map(t => (dueDateOverrides[t.id] ? { ...t, due_date: dueDateOverrides[t.id] } : t))
  }, [tasks, dueDateOverrides, user?.id])

  const tasksById = useMemo(
    () => new Map(myEffectiveTasks.map(task => [task.id, task])),
    [myEffectiveTasks],
  )

  const canDragTask = (event: CalendarEvent) => {
    const task = event.kind === 'task' ? tasksById.get(String(event.id)) : undefined
    return Boolean(task && event.createdBy === user?.id && (isOnline || isPersonalTask(task)))
  }

  const canDeleteCalendarEvent = (event: CalendarEvent) =>
    (event.kind === 'event' && showDelete) ||
    (event.kind === 'course-class' && (showDelete || (user?.role === 'instructor' && sectionsForUserId === user.id && instructorSections.some(section => section.id === event.sectionId))))

  const taskChipTitle = (event: CalendarEvent) => {
    if (event.kind === 'task' && event.createdBy === user?.id && !canDragTask(event)) {
      return `${event.title} - Requires an internet connection to reschedule`
    }
    return event.title
  }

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
      const key = taskDateKey(t.due_date)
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
      cells.push({ day: d, inMonth: false, date: new Date(year, month - 1, d), events: eventsByDate[calendarDateKey(year, month - 1, d)] || [] })
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, inMonth: true, date: new Date(year, month, d), events: eventsByDate[calendarDateKey(year, month, d)] || [] })
    }
    for (let d = 1; cells.length < 42; d++) {
      cells.push({ day: d, inMonth: false, date: new Date(year, month + 1, d), events: eventsByDate[calendarDateKey(year, month + 1, d)] || [] })
    }
    return cells
  }, [year, month, eventsByDate])

  // Navigation. The arrows step by whatever unit the active view shows, so they always
  // move what you are actually looking at. Week and Day are both derived from
  // `selectedDate`, while the header label, the month grid and the right-panel stats all
  // read `year`/`month` — so stepping a day or a week has to carry those along, otherwise
  // the arrows appear to do nothing but relabel the header.
  const step = (direction: -1 | 1) => {
    if (view === 'month') {
      const lastDay = new Date(year, month + direction + 1, 0).getDate()
      setSelectedDate(new Date(year, month + direction, Math.min(selectedDate.getDate(), lastDay)))
      return
    }
    const next = addDays(selectedDate, direction * (view === 'week' ? 7 : 1))
    setSelectedDate(next)
  }
  const goToday = () => setSelectedDate(today)

  // Stats for right panel
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`
  const tasksThisMonth = myEffectiveTasks.filter(t => taskDateKey(t.due_date).startsWith(monthPrefix)).length
  const examsThisMonth = allEvents.filter(e => e.date.startsWith(monthPrefix) && e.type === 'exam').length
  const totalEventsThisMonth = allEvents.filter(e => e.date.startsWith(monthPrefix)).length

  // Upcoming events (next 60 days)
  const upcomingEvents = useMemo(() => {
    const todayStr = format(today, 'yyyy-MM-dd')
    const endStr = format(addDays(today, 60), 'yyyy-MM-dd')
    return selectUpcomingEntries(Object.values(eventsByDate).flat(), todayStr, endStr)
  }, [eventsByDate, today])
  const selectedDayEvents = (eventsByDate[format(selectedDate, 'yyyy-MM-dd')] ?? []).slice().sort(compareEntries)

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
    e.stopPropagation()
    if (ev.link) navigate(ev.link)
    else if (ev.kind === 'event' || ev.kind === 'course-class') setEventDetails(ev)
  }

  const handleChipKeyDown = (ev: CalendarEvent) => (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return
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
    await rescheduleTask(task, newDate)
  }

  async function rescheduleTask(task: Task, newDate: string) {
    if (!user) return false
    const taskId = task.id
    const canReschedule = task.created_by === user.id
    if (!canReschedule) return false
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate)) return false
    const oldDate = taskDateKey(task.due_date)
    if (!oldDate || oldDate === newDate) return true
    // Only personal task moves can be persisted while offline. Course and project
    // work stays put until its online-only authority path is available.
    if (!isOnline && !isPersonalTask(task)) return false
    setDueDateOverrides(cur => ({ ...cur, [taskId]: newDate }))
    try {
      await updateTask(taskId, { due_date: newDate })
      toast.success(`Task moved to ${newDate}`, { description: task.title })
      return true
    } catch (error) {
      setDueDateOverrides(cur => {
        const next = { ...cur }
        delete next[taskId]
        return next
      })
      toast.error('Failed to reschedule task', {
        description: error instanceof Error ? error.message : 'Unable to save the new date.',
      })
      return false
    }
  }

  async function handleMoveTask(event: React.FormEvent) {
    event.preventDefault()
    if (!moveTask) return
    const task = myEffectiveTasks.find(item => item.id === moveTask.id)
    if (task && await rescheduleTask(task, moveTask.date)) setMoveTask(null)
  }

  return (
    <div data-ds-ui="" className="ds-calendar">
      <TaskLoadError error={taskError} onRetry={refreshTasks} />
      {calendarError && (
        <div role="alert" className="tw:rounded-lg tw:border tw:p-4 tw:mb-4 tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2" style={{ borderColor: 'var(--destructive)', backgroundColor: 'var(--card)' }}>
          <span className="tw:text-sm">Some calendar data is unavailable: {calendarError}. {liveEvents.length > 0 ? 'Available events remain visible.' : 'Retry to load it.'}</span>
          <Button size="sm" color="secondary" aria-label="Retry calendar events" onClick={() => { void fetchCalendarData() }}>Retry</Button>
        </div>
      )}
      {calendarLoading && liveEvents.length === 0 && !calendarError && (
        <p role="status" className="tw:text-sm tw:text-muted-foreground">Loading calendar events...</p>
      )}
      {/* Header — only shown when not embedded */}
      {!embedded && (
        <header className="tw:flex tw:items-start tw:justify-end tw:gap-4 tw:flex-wrap">
          <div className="tw:flex tw:items-center tw:justify-end tw:gap-2 tw:flex-wrap">
            <SegmentedControl
              appearance="animated"
              aria-label="Calendar view"
              options={[
                { id: 'day', label: 'Day' },
                { id: 'week', label: 'Week' },
                { id: 'month', label: 'Month' },
              ]}
              value={view}
              onChange={(id) => setView(id as 'day' | 'week' | 'month')}
            />
            {user?.role !== 'student' && (
              <Button size="sm" color="primary" iconLeading={Plus} isDisabled={!isOnline} title={!isOnline ? 'Requires an internet connection to create calendar events.' : undefined} onClick={openEventModal}>
                {user?.role === 'instructor' ? 'Add Class' : 'Add Event'}
              </Button>
            )}
          </div>
        </header>
      )}

      <div className={`ds-calendar-grid ds-calendar-gap-4 ${embedded ? '' : 'mt-1'}`}>
        {/* ===== CALENDAR GRID ===== */}
        <div className="ds-calendar-full ds-calendar-main">
          {/* Date navigation — steps by month, week, or day to match the active view. */}
          <div className="tw:flex tw:items-center tw:justify-between tw:mb-4">
            <Button size="sm" color="secondary" iconLeading={ChevronLeft} aria-label={`Previous ${view}`} onClick={() => step(-1)} />
            <div className="tw:flex tw:items-center tw:gap-4">
              <h2 ref={navHeadingRef} tabIndex={-1} className="tw:text-sm tw:font-semibold tw:mb-0 tw:text-center" style={{ color: 'var(--foreground)' }}>{navLabel}</h2>
              <Button size="sm" color="secondary" onClick={goToday}>Today</Button>
            </div>
            <Button size="sm" color="secondary" iconLeading={ChevronRight} aria-label={`Next ${view}`} onClick={() => step(1)} />
          </div>

          <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          {/* ========== MONTH VIEW ========== */}
          {view === 'month' && (
            <section className="tw:rounded-lg tw:border tw:shadow-sm tw:overflow-hidden" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
              {/* Day headers */}
              <div className="tw:grid tw:text-center tw:border-b" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', borderColor: 'var(--border)' }}>
                {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(h => (
                  <div key={h} className="tw:py-2 tw:font-semibold tw:uppercase" style={{ fontSize: '.75rem', letterSpacing: '0.06em', color: 'var(--muted-foreground)' }}>{h}</div>
                ))}
              </div>

              {/* Grid */}
              {/* `minmax(0, 1fr)`, not `1fr`: a bare `1fr` is `minmax(auto, 1fr)`, and that `auto`
                  floor is the track's max-content width — so a long event title stretched its column
                  and pushed the last days of the week off-screen on narrow viewports. */}
              <div className="tw:grid" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
                {grid.map((cell, idx) => {
                  const sel = isSameDay(cell.date, selectedDate)
                  const tod = isToday(cell.date)
                  const dateKey = format(cell.date, 'yyyy-MM-dd')
                  return (
                    <DroppableDay
                      key={idx}
                      id={dateKey}
                      className="calendar-day-cell calendar-month-cell tw:p-1 tw:lg:p-2 tw:border-b tw:border-r"
                      style={{
                        borderColor: 'var(--border)',
                        cursor: 'pointer',
                        backgroundColor: sel ? 'color-mix(in srgb, var(--primary) 7%, transparent)' : undefined,
                        boxShadow: sel ? 'inset 0 0 0 1px color-mix(in srgb, var(--primary) 40%, transparent)' : undefined,
                      }}
                    >
                      <div className="tw:flex tw:items-start tw:justify-between">
                        <button
                          type="button"
                          data-calendar-date={dateKey}
                          onClick={() => {
                            if (window.matchMedia('(max-width: 1023.98px)').matches) {
                              focusDayAfterNavigation.current = true
                              setCalendarState({ date: cell.date, view: 'day' })
                            } else setSelectedDate(cell.date)
                          }}
                          tabIndex={sel ? 0 : -1}
                          aria-label={`${format(cell.date, 'EEEE, MMMM d, yyyy')}, ${cell.events.length} event${cell.events.length === 1 ? '' : 's'}`}
                          aria-current={tod ? 'date' : undefined}
                          aria-pressed={sel}
                          onKeyDown={event => handleGridDayKeyDown(event, cell.date)}
                          className="calendar-date-button tw:inline-flex tw:items-center tw:justify-center tw:rounded-full tw:font-medium tw:mb-1"
                          style={{
                            height: 24, width: 24, fontSize: '0.7rem',
                            color: tod ? 'var(--primary-foreground)' : sel ? 'var(--primary)' : cell.inMonth ? 'var(--foreground)' : 'var(--muted-foreground)',
                            fontWeight: tod ? 700 : undefined,
                          }}
                        >
                          <span className="calendar-date-number" style={{ backgroundColor: tod ? 'var(--primary)' : undefined }}>
                            {cell.day}
                          </span>
                        </button>
                        {user?.role === 'student' && cell.inMonth && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setQuickTitle(''); setQuickCreateDate(dateKey) }}
                            className="calendar-add-btn ds-calendar-action tw:p-0 tw:text-muted-foreground"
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
                      <div className="tw:hidden tw:lg:flex tw:flex-col tw:gap-1">
                        {cell.events.slice(0, 3).map((ev: CalendarEvent, i: number) => {
                          const c = MOCKUP_COLORS[ev.type] || MOCKUP_COLORS.class
                          const chipStyle: React.CSSProperties = {
                            backgroundColor: c.bg,
                            borderColor: c.border,
                            color: c.text,
                            fontSize: '.75rem',
                            lineHeight: 1.2,
                          }
                          const task = ev.kind === 'task' ? tasksById.get(String(ev.id)) : undefined
                          const body = (
                            <>
                              <span className="tw:rounded-full tw:shrink-0 tw:mt-1" style={{ height: 6, width: 6, backgroundColor: c.dot }} />
                              <span className="tw:grow tw:truncate">{compactEventTitle(ev.title)}</span>
                              <TaskSyncMarker state={task?.offlineMutationState} />
                              {canDeleteCalendarEvent(ev) && (
                                <button
                                  onClick={(e) => { e.stopPropagation(); setEventPendingDelete({ id: String(ev.id), title: ev.title, kind: ev.kind as 'event' | 'course-class' }) }}
                                  className="ds-calendar-action tw:p-0 tw:ml-1 tw:shrink-0 tw:text-destructive tw:relative tw:inline-flex tw:items-center tw:justify-center"
                                  style={{ width: 14, height: 14 }}
                                  aria-label={`Delete ${ev.title}`}
                                  disabled={!isOnline}
                                  title={!isOnline ? 'Requires an internet connection to delete calendar events.' : undefined}
                                >
                                  <Trash2 size={10} />
                                  {/* Hit slop: keeps the glyph visually tiny inside the dense chip while
                                      giving the button a 32x32 pointer target (absolute, so zero layout cost). */}
                                  <span
                                    aria-hidden="true"
                                    className="tw:absolute tw:top-1/2 tw:left-1/2"
                                    style={{ width: 32, height: 32, transform: 'translate(-50%, -50%)' }}
                                  />
                                </button>
                              )}
                            </>
                          )
                          return ev.kind === 'task' && ev.createdBy === user?.id ? (
                            <DraggableChip key={`${ev.id}-${i}`} id={String(ev.id)} disabled={!canDragTask(ev)} className="tw:border tw:rounded-sm tw:px-1 tw:py-1 tw:flex tw:items-start tw:gap-1" style={chipStyle} title={taskChipTitle(ev)} onClick={handleChipClick(ev)}>
                              {body}
                            </DraggableChip>
                          ) : (
                            <div
                              key={`${ev.id}-${i}`}
                              className="tw:border tw:rounded-sm tw:px-1 tw:py-1 tw:flex tw:items-start tw:gap-1"
                              style={{ ...chipStyle, cursor: ev.link || ev.kind === 'event' || ev.kind === 'course-class' ? 'pointer' : undefined }}
                              title={ev.title}
                              onClick={handleChipClick(ev)}
                              role={ev.link || ev.kind === 'event' || ev.kind === 'course-class' ? 'button' : undefined}
                              tabIndex={ev.link || ev.kind === 'event' || ev.kind === 'course-class' ? 0 : undefined}
                              onKeyDown={ev.link || ev.kind === 'event' || ev.kind === 'course-class' ? handleChipKeyDown(ev) : undefined}
                            >
                              {body}
                            </div>
                          )
                        })}
                        {cell.events.length > 3 && (
                          <button type="button" className="ds-calendar-action tw:p-0 tw:pl-1 tw:text-left" style={{ fontSize: '.75rem' }} onClick={event => { event.stopPropagation(); focusDayAfterNavigation.current = true; setCalendarState({ date: cell.date, view: 'day' }) }}>+{cell.events.length - 3} more</button>
                        )}
                      </div>

                      <div className="tw:flex tw:lg:hidden tw:flex-wrap tw:items-center tw:gap-1 tw:mt-1">
                        {cell.events.slice(0, 4).map((ev: CalendarEvent, i: number) => (
                          <span
                            key={`${ev.id}-dot-${i}`}
                            className="tw:rounded-full tw:shrink-0"
                            style={{ height: 5, width: 5, backgroundColor: (MOCKUP_COLORS[ev.type] || MOCKUP_COLORS.class).dot }}
                          />
                        ))}
                        {cell.events.length > 4 && (
                          <span style={{ fontSize: '0.5rem', color: 'var(--muted-foreground)' }}>+{cell.events.length - 4}</span>
                        )}
                        {/* Dots alone encode meaning in colour and position, which a screen reader
                            cannot convey — this restores the count in text. */}
                        {cell.events.length > 0 && (
                          <span className="tw:sr-only">{cell.events.length} event{cell.events.length === 1 ? '' : 's'}</span>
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
            <section className="tw:rounded-lg tw:border tw:shadow-sm tw:overflow-hidden" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
              {/* Header hidden below lg: the grid stacks into one column there, so each row
                  carries its own weekday label instead of a shared 7-column header. */}
              <div className="tw:hidden tw:lg:grid tw:text-center tw:border-b" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', borderColor: 'var(--border)' }}>
                {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((h, i) => (
                  <div
                    key={h}
                    className="tw:py-2 tw:font-semibold tw:uppercase"
                    style={{ fontSize: '.75rem', letterSpacing: '0.06em', color: isSameDay(weekDays[i], today) ? 'var(--primary)' : 'var(--muted-foreground)' }}
                  >{h}</div>
                ))}
              </div>
              <div className="tw:grid calendar-week-grid">
                {weekDays.map((d, idx) => {
                  const key = format(d, 'yyyy-MM-dd')
                  const dayEvents = (eventsByDate[key] || []).slice().sort(compareEntries)
                  const sel = isSameDay(d, selectedDate)
                  const tod = isToday(d)
                  return (
                    <DroppableDay
                      key={idx}
                      id={key}
                      className="calendar-day-cell calendar-week-cell tw:p-2"
                      style={{
                        cursor: 'pointer',
                        backgroundColor: sel ? 'color-mix(in srgb, var(--primary) 6%, transparent)' : undefined,
                        boxShadow: sel ? 'inset 0 0 0 1px color-mix(in srgb, var(--primary) 28%, transparent)' : undefined,
                      }}
                    >
                      <div className="tw:flex tw:items-center tw:justify-between tw:mb-1">
                        <div className="tw:flex tw:items-center tw:gap-2">
                          <button
                            type="button"
                            data-calendar-date={key}
                            onClick={() => setSelectedDate(d)}
                            tabIndex={sel ? 0 : -1}
                            aria-label={`${format(d, 'EEEE, MMMM d, yyyy')}, ${dayEvents.length} event${dayEvents.length === 1 ? '' : 's'}`}
                            aria-current={tod ? 'date' : undefined}
                          aria-pressed={sel}
                            onKeyDown={event => handleGridDayKeyDown(event, d)}
                            className="calendar-date-button tw:inline-flex tw:items-center tw:justify-center tw:rounded-full tw:font-medium tw:shrink-0"
                            style={{
                              height: 24, width: 24, fontSize: '0.7rem',
                              // Same theme-inverting foreground as the month-view roundel above.
                              color: tod ? 'var(--primary-foreground)' : sel ? 'var(--primary)' : 'var(--foreground)',
                              fontWeight: tod ? 700 : undefined,
                            }}
                          >
                            <span className="calendar-date-number" style={{ backgroundColor: tod ? 'var(--primary)' : undefined }}>
                              {d.getDate()}
                            </span>
                          </button>
                          {/* Replaces the 7-column header, which is hidden once the grid stacks. */}
                          <span
                            className="tw:lg:hidden tw:font-semibold tw:uppercase"
                            style={{ fontSize: '.75rem', letterSpacing: '.04em', color: tod ? 'var(--primary)' : 'var(--muted-foreground)' }}
                          >
                            {format(d, 'EEEE')}
                          </span>
                        </div>
                        {user?.role === 'student' && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setQuickTitle(''); setQuickCreateDate(key) }}
                            className="calendar-add-btn ds-calendar-action tw:p-0 tw:text-muted-foreground"
                            aria-label={`Add personal task on ${format(d, 'MMMM d, yyyy')}`}
                            title="Add personal task"
                          >
                            <Plus size={12} />
                          </button>
                        )}
                      </div>
                      <div className="tw:flex tw:flex-col tw:gap-1">
                        {dayEvents.slice(0, 6).map((ev: CalendarEvent, i: number) => {
                          const c = MOCKUP_COLORS[ev.type] || MOCKUP_COLORS.class
                          const chipStyle: React.CSSProperties = { backgroundColor: c.bg, borderColor: c.border, color: c.text, fontSize: '.75rem', lineHeight: 1.2 }
                          const task = ev.kind === 'task' ? tasksById.get(String(ev.id)) : undefined
                          const body = (
                            <>
                              {ev.time && <span className="tw:font-semibold">{ev.time} </span>}
                              <span>{ev.title}</span>
                              <TaskSyncMarker state={task?.offlineMutationState} />
                            </>
                          )
                          return ev.kind === 'task' && ev.createdBy === user?.id ? (
                            <DraggableChip key={`${ev.id}-${i}`} id={String(ev.id)} disabled={!canDragTask(ev)} className="calendar-week-chip tw:border tw:rounded-sm tw:px-1 tw:py-1 tw:truncate" style={chipStyle} title={taskChipTitle(ev)} onClick={handleChipClick(ev)}>
                              {body}
                            </DraggableChip>
                          ) : (
                            <div
                              key={`${ev.id}-${i}`}
                              className="calendar-week-chip tw:border tw:rounded-sm tw:px-1 tw:py-1 tw:truncate"
                              style={{ ...chipStyle, cursor: ev.link || ev.kind === 'event' || ev.kind === 'course-class' ? 'pointer' : undefined }}
                              title={ev.title}
                              onClick={handleChipClick(ev)}
                              role={ev.link || ev.kind === 'event' || ev.kind === 'course-class' ? 'button' : undefined}
                              tabIndex={ev.link || ev.kind === 'event' || ev.kind === 'course-class' ? 0 : undefined}
                              onKeyDown={ev.link || ev.kind === 'event' || ev.kind === 'course-class' ? handleChipKeyDown(ev) : undefined}
                            >
                              {body}
                            </div>
                          )
                        })}
                        {dayEvents.length > 6 && (
                          <button type="button" className="ds-calendar-action tw:p-0 tw:text-left tw:text-sm" onClick={event => { event.stopPropagation(); focusDayAfterNavigation.current = true; setCalendarState({ date: d, view: 'day' }) }}>+{dayEvents.length - 6} more</button>
                        )}
                      </div>
                    </DroppableDay>
                  )
                })}
              </div>
            </section>
          )}
          <DragOverlay>
            {activeDragTitle ? (
              <div className="tw:rounded-md tw:border tw:px-2 tw:py-1 shadow-lg" style={{ borderColor: 'color-mix(in srgb, var(--primary) 45%, transparent)', backgroundColor: 'var(--card)', fontSize: '.75rem' }}>{activeDragTitle}</div>
            ) : null}
          </DragOverlay>
          </DndContext>

          {/* ========== DAY VIEW ========== */}
          {view === 'day' && (
            <section className="tw:rounded-lg tw:border tw:p-6 tw:shadow-sm" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
              <h3 ref={dayHeadingRef} tabIndex={-1} className="tw:text-sm tw:font-semibold tw:mb-6" style={{ color: 'var(--foreground)' }}>
                {format(selectedDate, 'EEEE, MMMM d, yyyy')}
              </h3>
              {(() => {
                const key = format(selectedDate, 'yyyy-MM-dd')
                const dayEvents = eventsByDate[key] || []
                if (dayEvents.length === 0) return <div><p className="tw:text-sm tw:text-muted-foreground">{calendarError ? 'Calendar data is incomplete. Retry above.' : calendarLoading ? 'Loading events for this day...' : 'No events scheduled for this day.'}</p>{user?.role === 'student' && <Button size="sm" color="primary" iconLeading={Plus} onClick={() => { setQuickTitle(''); setQuickCreateDate(key) }}>Add Personal Task</Button>}</div>
                return (
                  <div className="tw:flex tw:flex-col tw:gap-4">
                    {(['class', 'exam', 'deadline', 'thesis', 'institutional'] as const).map(type => {
                      const typeEvents = dayEvents.filter((e: CalendarEvent) => e.type === type)
                      if (typeEvents.length === 0) return null
                      const c = MOCKUP_COLORS[type]
                      return (
                        <div key={type}>
                          <h4 className="tw:flex tw:items-center tw:gap-2 tw:font-semibold tw:uppercase tw:mb-2" style={{ fontSize: '.75rem', letterSpacing: '0.06em', color: 'var(--muted-foreground)' }}>
                            <span className="tw:rounded-full" style={{ height: 8, width: 8, backgroundColor: c.dot }} />
                            {LEGEND_LABELS[type]}
                          </h4>
                          <div className="tw:flex tw:flex-col tw:gap-2">
                            {typeEvents.map((ev: CalendarEvent) => (
                              <div
                                key={ev.id}
                                id={`calendar-${ev.kind}-${ev.id}`}
                                tabIndex={-1}
                                className="tw:border tw:rounded-lg tw:px-4 tw:py-2"
                                style={{ backgroundColor: c.bg, borderColor: c.border }}
                              >
                                <div className="tw:flex tw:items-start tw:justify-between tw:gap-2">
                                  {ev.link ? (
                                    <a href={ev.link} className="tw:text-sm tw:font-semibold tw:break-words" onClick={event => { event.preventDefault(); navigate(ev.link!) }}>{ev.title}</a>
                                  ) : (
                                    <button type="button" className="ds-calendar-action tw:p-0 tw:text-sm tw:font-semibold tw:text-left tw:break-words" onClick={() => setEventDetails(ev)}>{ev.title}</button>
                                  )}
                                  <div className="tw:flex tw:items-center tw:gap-2">
                                    <span className="tw:rounded-full tw:shrink-0" style={{ height: 6, width: 6, backgroundColor: c.dot }} />
                                    {canDeleteCalendarEvent(ev) && (
                                      <button
                                        onClick={(e) => { e.stopPropagation(); setEventPendingDelete({ id: String(ev.id), title: ev.title, kind: ev.kind as 'event' | 'course-class' }) }}
                                        className="ds-calendar-action tw:p-0 tw:text-destructive tw:inline-flex tw:items-center tw:justify-center tw:shrink-0"
                                        style={{ width: 32, height: 32 }}
                                        aria-label={`Delete ${ev.title}`}
                                        disabled={!isOnline}
                                        title={!isOnline ? 'Requires an internet connection to delete calendar events.' : undefined}
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {ev.time && <div className="tw:mt-1 tw:text-muted-foreground" style={{ fontSize: '.75rem' }}>{ev.time}</div>}
                                {ev.kind === 'task' && canDragTask(ev) && <button type="button" className="ds-calendar-action tw:p-0 tw:mt-1 tw:text-sm" aria-label={`Move ${ev.title} to another date`} onClick={() => setMoveTask({ id: String(ev.id), title: ev.title, date: ev.date })}>Move date</button>}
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
        <div className="ds-calendar-full ds-calendar-aside tw:flex tw:flex-col tw:gap-4">
          {view === 'month' && (
            <section key={format(selectedDate, 'yyyy-MM-dd')} className="calendar-selected-agenda tw:rounded-lg tw:border tw:p-4 tw:shadow-sm tw:order-0" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
              <h3 className="tw:font-semibold tw:mb-2" style={{ fontSize: '0.8rem', color: 'var(--foreground)' }}>Selected day: {format(selectedDate, 'EEEE, MMMM d')}</h3>
              {selectedDayEvents.length === 0 ? (
                <p className="tw:text-sm tw:text-muted-foreground tw:mb-0">{calendarError ? 'Calendar data is incomplete. Retry above.' : calendarLoading ? 'Loading events for this day...' : 'Nothing scheduled for this day.'}</p>
              ) : (
                <div className="tw:flex tw:flex-col tw:gap-2">
                  {selectedDayEvents.map(ev => (
                    <div key={`${ev.kind}:${ev.id}`} className="tw:border-l tw:pl-2" style={{ borderColor: (MOCKUP_COLORS[ev.type] || MOCKUP_COLORS.class).dot }}>
                      {ev.link ? (
                        <a href={ev.link} className="tw:text-sm tw:font-semibold tw:block tw:break-words" onClick={event => { event.preventDefault(); navigate(ev.link!) }}>{ev.title}</a>
                      ) : (
                        <button type="button" className="ds-calendar-action tw:p-0 tw:text-sm tw:font-semibold tw:text-left tw:break-words" onClick={() => setEventDetails(ev)}>{ev.title}</button>
                      )}
                      <div className="tw:text-sm tw:text-muted-foreground">{LEGEND_LABELS[ev.type]}{ev.time ? ` · ${ev.time}` : ''}{ev.sectionLabel ? ` · ${ev.sectionLabel}` : ''}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
          {/* Legend */}
          <Card noPadding className="tw:p-4 tw:order-2 tw:xl:order-1">
            <h3 className="tw:font-semibold tw:uppercase tw:mb-4" style={{ fontSize: '.75rem', letterSpacing: '0.06em', color: 'var(--muted-foreground)' }}>Event Legend</h3>
            <div className="tw:flex tw:flex-col tw:gap-2">
              <div className="tw:flex tw:items-center tw:gap-2 tw:text-sm">
                <span className="tw:rounded-full tw:shrink-0" style={{ height: 10, width: 10, backgroundColor: 'var(--primary)' }} />
                <span className="tw:text-muted-foreground">Today</span>
              </div>
              {EVENT_TYPES.map(type => {
                const c = MOCKUP_COLORS[type]
                return (
                  <div key={type} className="tw:flex tw:items-center tw:gap-2 tw:text-sm">
                    <span className="tw:rounded-full tw:shrink-0" style={{ height: 10, width: 10, backgroundColor: c.dot }} />
                    <span className="tw:text-muted-foreground">{LEGEND_LABELS[type]}</span>
                  </div>
                )
              })}
            </div>
          </Card>

          {/* Stats cards */}
          <section className="tw:flex tw:flex-col tw:gap-4 tw:order-3 tw:xl:order-2">
            <div className="tw:rounded-lg tw:border tw:p-4 tw:shadow-sm" style={{ borderColor: 'color-mix(in srgb, var(--primary) 28%, transparent)', backgroundColor: 'color-mix(in srgb, var(--primary) 9%, transparent)' }}>
              <div className="tw:text-2xl tw:font-semibold" style={{ color: 'var(--primary)' }}>{tasksThisMonth}</div>
              <div className="tw:font-medium tw:uppercase" style={{ fontSize: '.75rem', letterSpacing: '0.06em', color: 'var(--muted-foreground)' }}>Tasks This Month</div>
            </div>
            <div className="tw:rounded-lg tw:border tw:p-4 tw:shadow-sm" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
              <div className="tw:text-2xl tw:font-semibold" style={{ color: 'var(--destructive)' }}>{examsThisMonth}</div>
              <div className="tw:font-medium tw:uppercase" style={{ fontSize: '.75rem', letterSpacing: '0.06em', color: 'var(--muted-foreground)' }}>Exams This Month</div>
            </div>
            <div className="tw:rounded-lg tw:border tw:p-4 tw:shadow-sm" style={{ borderColor: 'color-mix(in srgb, var(--info-foreground) 28%, transparent)', backgroundColor: 'color-mix(in srgb, var(--info-foreground) 11%, transparent)' }}>
              <div className="tw:text-2xl tw:font-semibold" style={{ color: 'var(--info-foreground)' }}>{totalEventsThisMonth}</div>
              <div className="tw:font-medium tw:uppercase" style={{ fontSize: '.75rem', letterSpacing: '0.06em', color: 'var(--muted-foreground)' }}>Events This Month</div>
            </div>
          </section>

          {/* Upcoming events */}
          <section className="tw:rounded-lg tw:border tw:p-4 tw:shadow-sm tw:order-1 tw:xl:order-3" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
            <h3 className="tw:font-semibold tw:uppercase tw:mb-4" style={{ fontSize: '.75rem', letterSpacing: '0.06em', color: 'var(--muted-foreground)' }}>Upcoming</h3>
            {upcomingEvents.length === 0 ? (
              <div className="tw:rounded-xl tw:border tw:border-dashed tw:px-4 tw:py-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
                <p className="tw:text-sm tw:font-medium tw:mb-0" style={{ color: 'var(--foreground)' }}>{calendarError ? 'Upcoming events unavailable' : calendarLoading ? 'Loading upcoming events...' : 'No upcoming events'}</p>
                {!calendarError && !calendarLoading && <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>Deadlines and campus events will appear here.</p>}
              </div>
            ) : (
              <div className="tw:flex tw:flex-col tw:gap-4">
                {upcomingEvents.map((ev, i) => {
                  const c = MOCKUP_COLORS[ev.type] || MOCKUP_COLORS.class
                  const d = parseISO(ev.date)
                  return (
                    <div key={`${ev.kind}:${ev.id}:${i}`} className="tw:flex tw:gap-2">
                      <div className="tw:flex tw:flex-col tw:items-center tw:shrink-0" style={{ width: 32 }}>
                        <span className="tw:font-semibold" style={{ fontSize: '.75rem', lineHeight: 1.2, color: 'var(--foreground)' }}>{format(d, 'MMM')}</span>
                        <span className="tw:text-sm tw:font-semibold" style={{ lineHeight: 1.2, color: 'var(--foreground)' }}>{format(d, 'd')}</span>
                      </div>
                      <div className="tw:grow" style={{ minWidth: 0 }}>
                        {ev.link ? (
                          <a href={ev.link} className="tw:text-sm tw:font-medium tw:block tw:truncate" onClick={event => { event.preventDefault(); navigate(ev.link!) }}>{ev.title}</a>
                        ) : (
                          <button type="button" className="ds-calendar-action tw:p-0 tw:text-sm tw:font-medium tw:text-left tw:truncate tw:w-full" onClick={() => setEventDetails(ev)} title={ev.title}>{ev.title}</button>
                        )}
                        <div className="tw:flex tw:items-center tw:gap-2 tw:mt-1">
                          <span className="tw:rounded-full tw:shrink-0" style={{ height: 6, width: 6, backgroundColor: c.dot }} />
                          <span className="tw:text-muted-foreground tw:truncate" style={{ fontSize: '.75rem' }}>{LEGEND_LABELS[ev.type]}</span>
                          {ev.time && <span className="tw:text-muted-foreground" style={{ fontSize: '.75rem' }}>· {ev.time}</span>}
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

      <Modal isOpen={!!eventDetails} onClose={() => { setEventDetails(null); setConfirmDetailsDelete(false) }} ariaLabelledBy="academic-calendar-details-title" focusFallbackRef={navHeadingRef}>
        <div className="tw:flex tw:items-start tw:justify-between tw:gap-2 tw:mb-4">
          <div className="tw:min-w-0 tw:flex-1">
            <p className="tw:text-sm tw:text-muted-foreground tw:mb-1">{eventDetails ? LEGEND_LABELS[eventDetails.type] : ''}</p>
            <h2 id="academic-calendar-details-title" className="tw:text-lg tw:font-semibold tw:mb-0">{eventDetails?.title}</h2>
          </div>
          <button type="button" onClick={() => { setEventDetails(null); setConfirmDetailsDelete(false) }} className="ds-calendar-action tw:p-1 tw:text-muted-foreground" aria-label="Close event details"><X size={20} /></button>
        </div>
        {eventDetails && (
          <div className="tw:min-w-0 tw:flex tw:flex-col tw:gap-2 tw:text-sm tw:[overflow-wrap:anywhere]">
            <div><strong>Date:</strong> {format(parseISO(eventDetails.date), 'EEEE, MMMM d, yyyy')}</div>
            {eventDetails.time && <div><strong>Time:</strong> {eventDetails.time}</div>}
            <div><strong>Audience:</strong> {eventDetails.sectionLabel ?? (eventDetails.kind === 'event' ? 'Campus-wide' : 'Course section')}</div>
            {eventDetails.location && <div><strong>Location:</strong> {eventDetails.location}</div>}
            {eventDetails.description && <p className="tw:mb-0 tw:break-words">{eventDetails.description}</p>}
            {canDeleteCalendarEvent(eventDetails) && (confirmDetailsDelete ? (
              <div className="tw:rounded-lg tw:border tw:p-4 tw:flex tw:flex-col tw:gap-2">
                <p className="tw:mb-0">Delete this {eventDetails.kind === 'course-class' ? 'class from its course section' : 'campus event for everyone'}? This cannot be undone.</p>
                <div className="tw:flex tw:gap-2">
                  <Button size="sm" color="secondary" onClick={() => setConfirmDetailsDelete(false)}>Cancel</Button>
                  <Button size="sm" color="primary-destructive" isDisabled={deletingEvent || !isOnline} onClick={() => { void deleteCalendarEvent({ id: String(eventDetails.id), title: eventDetails.title, kind: eventDetails.kind as 'event' | 'course-class' }) }}>{deletingEvent ? 'Deleting...' : 'Confirm Delete'}</Button>
                </div>
              </div>
            ) : <Button size="sm" color="primary-destructive" isDisabled={!isOnline} onClick={() => setConfirmDetailsDelete(true)}>Delete Event</Button>)}
          </div>
        )}
      </Modal>

      <Modal isOpen={!!moveTask} onClose={() => setMoveTask(null)} maxWidth={360} ariaLabelledBy="academic-calendar-move-task-title" focusFallbackRef={dayHeadingRef}>
        <h2 id="academic-calendar-move-task-title" className="tw:text-base tw:font-semibold tw:mb-4">Move {moveTask?.title}</h2>
        <form onSubmit={handleMoveTask} className="tw:flex tw:flex-col tw:gap-4">
          <label className="tw:text-sm" htmlFor="academic-calendar-new-due-date">New due date</label>
          <DateInput id="academic-calendar-new-due-date" type="date" required value={moveTask?.date ?? ''} onChange={event => setMoveTask(current => current ? { ...current, date: event.target.value } : null)} />
          <div className="tw:flex tw:gap-2">
            <Button type="button" color="secondary" size="sm" onClick={() => setMoveTask(null)}>Cancel</Button>
            <Button type="submit" color="primary" size="sm">Save date</Button>
          </div>
        </form>
      </Modal>

      {/* Add Event Modal */}
      <Modal isOpen={showEventModal} onClose={() => setShowEventModal(false)} ariaLabelledBy="academic-calendar-event-modal-title">
        <div className="tw:flex tw:items-center tw:justify-between tw:mb-4">
          <h2 id="academic-calendar-event-modal-title" className="tw:text-base tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>{user?.role === 'instructor' ? 'New Class' : 'New Event'}</h2>
          <button onClick={() => setShowEventModal(false)} className="ds-calendar-action tw:p-1 tw:text-muted-foreground" aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleAddEvent} className="tw:flex tw:flex-col tw:gap-4">
          {user?.role === 'instructor' && (
            <>
              <Select label="Course section" isRequired value={selectedSectionId} onChange={event => setSelectedSectionId(event.target.value)}>
                <option value="">Select a course section</option>
                {instructorSections.map(section => (
                  <SelectItem key={section.id} id={section.id} label={`${section.code} - ${section.name}${section.section ? ` (${section.section})` : ''}`} />
                ))}
              </Select>
              {sectionsError && <div className="tw:flex tw:items-center tw:justify-between tw:gap-2"><p role="alert" className="tw:text-sm tw:text-destructive tw:mb-0">{sectionsError}</p><Button type="button" size="sm" color="secondary" aria-label="Retry course sections" onClick={() => { setSectionsLoading(true); setSectionsError(''); setSectionLoadAttempt(attempt => attempt + 1) }}>Retry</Button></div>}
              {sectionsLoading && <p role="status" className="tw:text-sm tw:text-muted-foreground tw:mb-0">Loading your course sections...</p>}
              {!sectionsError && !sectionsLoading && instructorSections.length === 0 && (
                <p className="tw:text-sm tw:text-muted-foreground tw:mb-0">No assigned course sections. Create or join a course workspace before adding a class.</p>
              )}
            </>
          )}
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
          <div className="ds-calendar-grid ds-calendar-gap-3">
            <div className="ds-calendar-half">
              <label htmlFor="academic-calendar-event-date" className="form-label tw:text-sm">Date</label>
              <DateInput id="academic-calendar-event-date" type="date" required value={eventForm.event_date} onChange={e => setEventForm(f => ({ ...f, event_date: e.target.value }))} />
            </div>
            <div className="ds-calendar-half">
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
          <div className="ds-calendar-grid ds-calendar-gap-3">
            <div className="ds-calendar-half">
              <label htmlFor="academic-calendar-event-start-time" className="form-label tw:text-sm">Start Time</label>
              <DateInput id="academic-calendar-event-start-time" type="time" value={eventForm.start_time} onChange={e => setEventForm(f => ({ ...f, start_time: e.target.value }))} />
            </div>
            <div className="ds-calendar-half">
              <label htmlFor="academic-calendar-event-end-time" className="form-label tw:text-sm">End Time</label>
              <DateInput id="academic-calendar-event-end-time" type="time" value={eventForm.end_time} onChange={e => setEventForm(f => ({ ...f, end_time: e.target.value }))} />
            </div>
          </div>
          <Input
            label="Location"
            value={eventForm.location}
            onChange={e => setEventForm(f => ({ ...f, location: e.target.value }))}
            placeholder="Room / building"
          />
          {eventError && (
            <div className="tw:rounded-lg tw:px-4 tw:py-2 tw:text-sm" style={{ backgroundColor: 'var(--card)', border: '1px solid var(--destructive)', color: 'var(--destructive)' }}>{eventError}</div>
          )}
          <div className="tw:flex tw:gap-2 tw:pt-1">
            <Button type="button" color="secondary" size="sm" className="tw:grow" onClick={() => setShowEventModal(false)}>Cancel</Button>
            <Button type="submit" color="primary" size="sm" className="tw:grow" isDisabled={saving || !isOnline} title={!isOnline ? 'Requires an internet connection to create calendar events.' : undefined}>
              {saving ? 'Saving...' : user?.role === 'instructor' ? 'Create Class' : 'Create Event'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Quick-create personal task modal (students only) */}
      <Modal isOpen={!!quickCreateDate && user?.role === 'student'} onClose={() => setQuickCreateDate(null)} maxWidth={360} ariaLabelledBy="academic-calendar-quick-create-title">
        <div className="tw:flex tw:items-center tw:justify-between tw:mb-4">
          <h2 id="academic-calendar-quick-create-title" className="tw:text-base tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>New Personal Task</h2>
          <button onClick={() => setQuickCreateDate(null)} className="ds-calendar-action tw:p-1 tw:text-muted-foreground" aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleQuickCreate} className="tw:flex tw:flex-col tw:gap-4">
          <Input
            label="Title"
            isRequired
            ref={quickTitleRef}
            value={quickTitle}
            onChange={e => setQuickTitle(e.target.value)}
            placeholder="e.g. Review Chapter 4"
          />
          <div>
            <label htmlFor="academic-calendar-quick-date" className="form-label tw:text-sm">Date</label>
            <DateInput id="academic-calendar-quick-date" type="date" readOnly value={quickCreateDate ?? ''} />
          </div>
          <div className="tw:flex tw:gap-2 tw:pt-1">
            <Button type="button" color="secondary" size="sm" className="tw:grow" onClick={() => setQuickCreateDate(null)}>Cancel</Button>
            <Button type="submit" color="primary" size="sm" className="tw:grow" isDisabled={quickSaving}>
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
        focusFallbackRef={navHeadingRef}
      >
        <div className="tw:flex tw:items-start tw:gap-4 tw:mb-6">
          <div className="tw:flex tw:items-center tw:justify-center tw:rounded-lg tw:shrink-0 bg-danger-subtle" style={{ width: 36, height: 36 }}>
            <Trash2 size={18} className="tw:text-destructive" />
          </div>
          <div>
            <h2 id="academic-calendar-delete-event-title" className="tw:text-base tw:font-semibold tw:mb-1" style={{ color: 'var(--foreground)' }}>Delete &ldquo;{eventPendingDelete?.title}&rdquo;?</h2>
            <p className="tw:text-sm tw:mb-0" style={{ color: 'var(--muted-foreground)' }}>
              {eventPendingDelete?.kind === 'course-class' ? 'This class will be removed from its course section calendar.' : 'This campus event will be removed from the academic calendar for every student and instructor.'} This cannot be undone.
            </p>
          </div>
        </div>
        <div className="tw:flex tw:gap-2">
          <Button type="button" color="secondary" size="sm" className="tw:grow" onClick={() => setEventPendingDelete(null)}>Cancel</Button>
          <Button type="button" color="primary-destructive" size="sm" className="tw:grow" isDisabled={deletingEvent || !isOnline} title={!isOnline ? 'Requires an internet connection to delete calendar events.' : undefined} onClick={handleDeleteEvent}>
            {deletingEvent ? 'Deleting...' : 'Delete Event'}
          </Button>
        </div>
      </Modal>
    </div>
  )
}
