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
import { useState, useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { Card } from '@/components/base/card/card'
import { PageLayout } from '../components/PageLayout'
import { PageSidebar } from '../components/PageSidebar'

type LiveEvent = {
  id: string
  title: string
  event_date: string
  created_at: string | null
}

export type ImportResult = {
  fileName: string
  imported: number
  errors: string[]
}

/** Event types AcademicCalendar can actually render. Anything else falls back to 'institutional'. */
const CALENDAR_EVENT_TYPES = ['class', 'exam', 'deadline', 'thesis', 'institutional']

/** Minimal RFC4180-ish CSV splitter: handles quoted fields containing commas, newlines and "" escapes. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++ } else quoted = false
      } else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field); field = ''
      rows.push(row); row = []
    } else field += c
  }
  row.push(field)
  if (row.some(v => v.trim() !== '')) rows.push(row)
  return rows.filter(r => r.some(v => v.trim() !== ''))
}

export default function AdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') || 'calendar'

  const [liveEvents, setLiveEvents] = useState<LiveEvent[]>([])
  const [uploadDrag, setUploadDrag] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<ImportResult | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function loadEvents() {
    return supabase
      .from('institutional_events')
      .select('id, title, event_date, created_at')
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data }) => { setLiveEvents((data || []) as LiveEvent[]) })
  }

  useEffect(() => { void loadEvents() }, [])

  function switchTab(tabId: string) { setSearchParams({ tab: tabId }) }

  async function importScheduleFile(file: File) {
    setImporting(true)
    setImportResult(null)
    try {
      if (!/\.csv$/i.test(file.name)) {
        toast.error('Unsupported file', { description: 'Upload a .csv file using the downloadable template.' })
        return
      }

      const rows = parseCsv(await file.text())
      if (rows.length < 2) {
        toast.error('Nothing to import', { description: 'The file has no data rows below the header.' })
        return
      }

      const { data: { session } } = await supabase.auth.getSession()
      const createdBy = session?.user?.id ?? null

      const errors: string[] = []
      const valid: Array<Record<string, string | null>> = []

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

      const { error } = await supabase.from('institutional_events').insert(valid)
      if (error) {
        setImportResult({ fileName: file.name, imported: 0, errors: [...errors, `Database error: ${error.message}`] })
        toast.error('Import failed', { description: error.message })
        return
      }

      setImportResult({ fileName: file.name, imported: valid.length, errors })
      toast.success(`Imported ${valid.length} event${valid.length === 1 ? '' : 's'}`, {
        description: errors.length ? `${errors.length} row(s) skipped — see details below.` : 'Now visible on the Institutional Calendar.',
      })
      await loadEvents()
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
    { id: 'calendar', label: 'Institutional Calendar', icon: Calendar },
    { id: 'schedule', label: 'Class Schedules', icon: Upload },
    { id: 'announcements', label: 'Announcements', icon: Megaphone },
    { id: 'courses', label: 'Course Oversight', icon: BookOpen },
    { id: 'projects', label: 'Project Oversight', icon: Briefcase },
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'audit', label: 'Audit Log', icon: Shield },
  ]

  const currentTab = tabs.find((item) => item.id === tab)

  return (
    <PageLayout
      sidebar={
        <PageSidebar title="Administrative tools">
          <div className="d-flex flex-column gap-3">
            <Card>
              <p className="label-eyebrow mb-2">Active workspace</p>
              <p className="mb-0 fw-semibold" style={{ fontSize: '12px', color: 'var(--color-deep-100)' }}>{currentTab?.label ?? 'Administration'}</p>
            </Card>
            <Card>
              <p className="label-eyebrow mb-2">Institutional events</p>
              <p className="mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-300)' }}>{liveEvents.length} recent event{liveEvents.length === 1 ? '' : 's'}</p>
            </Card>
          </div>
        </PageSidebar>
      }
    >
      <div className="d-flex flex-column gap-5">
        <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap">
          <div className="d-flex align-items-center gap-2">
            {(() => {
              if (!currentTab) return null
              const Icon = currentTab.icon
              return <><Icon size={20} className="text-success" aria-hidden="true" /><h2 className="fs-5 fw-bold mb-0" style={{ color: 'var(--color-deep-50)' }}>{currentTab.label}</h2></>
            })()}
          </div>
        </div>
        <TabTransition tabKey={tab}>
          {tab === 'calendar' && <CalendarTab />}
          {tab === 'schedule' && <ScheduleTab uploadDrag={uploadDrag} setUploadDrag={setUploadDrag} fileInputRef={fileInputRef} onFileSelected={handleFileSelected} onFileDropped={importScheduleFile} onDownloadTemplate={handleDownloadTemplate} importing={importing} importResult={importResult} recentEvents={liveEvents} />}
          {tab === 'announcements' && <AnnouncementsTab />}
          {tab === 'courses' && <CoursesOversightTab />}
          {tab === 'projects' && <ProjectsOversightTab />}
          {tab === 'overview' && <OverviewTab switchTab={switchTab} />}
          {tab === 'users' && <UsersTab />}
          {tab === 'audit' && <AuditLogsTab />}
        </TabTransition>
      </div>
    </PageLayout>
  )
}
