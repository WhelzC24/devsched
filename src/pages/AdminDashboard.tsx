import '@/styles/role-pages.css'
import { insertCreatedRecord } from '../lib/createRecord'
import { useSearchParams } from 'react-router-dom'
import { BookOpen, Briefcase, Calendar, LayoutDashboard, Megaphone, Shield, Upload, Users } from 'lucide-react'
import CalendarTab from './admin/CalendarTab'
import ScheduleTab from './admin/ScheduleTab'
import AnnouncementsTab from './admin/AnnouncementsTab'
import OverviewTab from './admin/OverviewTab'
import UsersTab from './admin/UsersTab'
import AuditLogsTab from './admin/AuditLogsTab'
import CoursesOversightTab from './admin/CoursesOversightTab'
import ProjectsOversightTab from './admin/ProjectsOversightTab'
import { supabase } from '../lib/supabase'
import TabTransition from '../components/TabTransition'
import { useState, useRef } from 'react'
import { toast } from 'sonner'
import { CALENDAR_EVENT_TYPES, parseScheduleCsv } from '../features/academic-calendar/scheduleCsv'
import useOnlineStatus from '../hooks/useOnlineStatus'
import useAuth from '../hooks/useAuth'
import { useCreationNavigation } from '../hooks/useCreationNavigation'
import { useAdminRecentEvents } from '../hooks/useAdminRecentEvents'

export type ImportResult = {
  fileName: string
  imported: number
  errors: string[]
  createdEvents?: ImportedScheduleEvent[]
  refreshError?: string
}
export type ImportedScheduleEvent = { id: string; date: string; title: string }


export default function AdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams()
  const isOnline = useOnlineStatus()

  const { user } = useAuth()
  const creationNavigation = useCreationNavigation({ accountId: user?.id, scopeKey: 'admin-schedule' })
  const { events: liveEvents, status: eventsStatus, error: eventsError, refresh: loadEvents } = useAdminRecentEvents(user?.id)
  const [uploadDrag, setUploadDrag] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<ImportResult | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function switchTab(tabId: string) { setSearchParams({ tab: tabId }) }

  async function importScheduleFile(file: File) {
    if (!isOnline) {
      toast.error('Requires an internet connection to import a schedule.')
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }
    setImporting(true)
    let context = creationNavigation.begin()
    setImportResult(null)
    try {
      if (!/\.csv$/i.test(file.name)) {
        toast.error('Unsupported file', { description: 'Upload a .csv file using the downloadable template.' })
        return
      }

      const contents = await file.text()
      if (!creationNavigation.isCurrent(context)) return
      const rows = parseScheduleCsv(contents)
      context = creationNavigation.begin(contents, rows.length - 1)
      if (rows.length < 2) {
        toast.error('Nothing to import', { description: 'The file has no data rows below the header.' })
        return
      }

      const { data: { session } } = await supabase.auth.getSession()
      const createdBy = session?.user?.id ?? null
      if (!creationNavigation.isCurrent(context) || createdBy !== user?.id) return

      const errors: string[] = []
      const valid: Array<Record<string, string | null> & { id: string; title: string; event_date: string }> = []

      // Header row is skipped; columns are positional:
      // Title,Type,Date,Start Time,End Time,Location,Description
      rows.slice(1).forEach((cols, i) => {
        const lineNo = i + 2
        const [title, type, date, start, end, location, description] = cols.map(c => (c ?? '').trim())

        if (!title) { errors.push(`Row ${lineNo}: missing title`); return }
        if (!date) { errors.push(`Row ${lineNo}: missing date`); return }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(new Date(`${date}T00:00:00`).getTime())) {
          errors.push(`Row ${lineNo}: invalid date "${date}" — use YYYY-MM-DD`); return
        }
        const timeOk = (v: string) => v === '' || /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v)
        if (!timeOk(start)) { errors.push(`Row ${lineNo}: invalid start time "${start}" — use HH:MM`); return }
        if (!timeOk(end)) { errors.push(`Row ${lineNo}: invalid end time "${end}" — use HH:MM`); return }

        const normalizedType = type.toLowerCase()
        valid.push({
          id: context.ids[i],
          title,
          event_type: CALENDAR_EVENT_TYPES.includes(normalizedType) ? normalizedType : 'institutional',
          event_date: date,
          start_time: start || null,
          end_time: end || null,
          location: location || null,
          description: description || null,
          created_by: createdBy,
        })
      })

      if (valid.length === 0) {
        setImportResult({ fileName: file.name, imported: 0, errors })
        toast.error('No rows imported', { description: `${errors.length} row(s) had problems.` })
        return
      }

      await insertCreatedRecord('institutional_events', valid)

      setImportResult({ fileName: file.name, imported: valid.length, errors, createdEvents: valid.map(row => ({ id: row.id, date: row.event_date, title: row.title })) })
      toast.success(`Imported ${valid.length} event${valid.length === 1 ? '' : 's'}`, {
        description: errors.length ? `${errors.length} row(s) skipped — see details below.` : 'Now visible on the Institutional Calendar.',
      })
      try { await loadEvents() }
      catch { setImportResult(current => current ? { ...current, refreshError: 'Events were imported, but the recent list could not refresh.' } : current) }
      const params = new URLSearchParams(searchParams)
      params.set('tab', 'schedule')
      creationNavigation.reveal(context, { id: valid[0].id, href: `/admin-dashboard?${params}`, elementId: 'schedule-import-result', label: 'Schedule import' })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not read the file.'
      setImportResult({ fileName: file.name, imported: 0, errors: [message] })
      toast.error('Import failed', { description: message })
    } finally {
      setImporting(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) void importScheduleFile(file)
  }

  function handleDownloadTemplate() {
    const csv = 'Title,Type,Date,Start Time,End Time,Location,Description\n'
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'template_schedule_upload.csv'; a.click()
    URL.revokeObjectURL(url)
    toast.success('Template downloaded', { description: 'template_schedule_upload.csv' })
  }

  // ─── Tabs (thesis-aligned: Administrative Module first) ───
  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'calendar', label: 'Institutional Calendar', icon: Calendar },
    { id: 'schedule', label: 'Class Schedules', icon: Upload },
    { id: 'announcements', label: 'Announcements', icon: Megaphone },
    { id: 'courses', label: 'Course Oversight', icon: BookOpen },
    { id: 'projects', label: 'Project Oversight', icon: Briefcase },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'audit', label: 'Audit Log', icon: Shield },
  ]

  const currentTab = tabs.find((item) => item.id === searchParams.get('tab')) ?? tabs[0]
  const tab = currentTab.id

  return (
    <div data-tour-target="admin-workspace" className="tw:min-w-0 tw:space-y-5">
      <header className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3">
        <h2 className="tw:flex tw:items-center tw:gap-3 tw:text-xl tw:font-semibold">
          <span className="tw:inline-flex tw:rounded-lg tw:bg-secondary tw:p-2 tw:text-primary">
            <currentTab.icon size={20} aria-hidden="true" />
          </span>
          {currentTab.label}
        </h2>
        {(tab === 'calendar' || tab === 'schedule') && <span className="tw:text-sm tw:text-muted-foreground">
          {liveEvents === undefined
            ? eventsStatus === 'loading' ? 'Loading recent events...' : 'Recent events unavailable'
            : `${liveEvents.length} recent event${liveEvents.length === 1 ? '' : 's'}${eventsStatus === 'saved' ? ' (saved)' : ''}`}
        </span>}
      </header>
        <TabTransition tabKey={tab}>
          {tab === 'calendar' && <CalendarTab />}
          {tab === 'schedule' && <ScheduleTab uploadDrag={uploadDrag} setUploadDrag={setUploadDrag} fileInputRef={fileInputRef} onFileSelected={handleFileSelected} onFileDropped={importScheduleFile} onDownloadTemplate={handleDownloadTemplate} importing={importing} importResult={importResult} recentEvents={liveEvents} isOnline={isOnline} eventsStatus={eventsStatus} eventsError={eventsError} onRefreshEvents={loadEvents} onViewImported={item => creationNavigation.reveal(creationNavigation.begin(), { id: item.id, href: `/admin-dashboard?tab=calendar&date=${encodeURIComponent(item.date)}&view=day`, elementId: `calendar-event-${item.id}`, label: 'Calendar entry' })} />}
          {tab === 'announcements' && <AnnouncementsTab accountId={user?.id} />}
          {tab === 'courses' && <CoursesOversightTab accountId={user?.id} />}
          {tab === 'projects' && <ProjectsOversightTab />}
          {tab === 'overview' && <OverviewTab switchTab={switchTab} />}
          {tab === 'users' && <UsersTab />}
          {tab === 'audit' && <AuditLogsTab />}
        </TabTransition>
    </div>
  )
}
