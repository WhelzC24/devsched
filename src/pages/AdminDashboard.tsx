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
import { useState, useEffect, useRef } from 'react'
import { toast } from 'sonner'

type LiveEvent = {
  title: string
  created_at: string | null
}

export default function AdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') || 'calendar'

  const [liveEvents, setLiveEvents] = useState<LiveEvent[]>([])
  const [uploadDrag, setUploadDrag] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    supabase.from('institutional_events').select('*').order('event_date', { ascending: true }).then(({ data }) => {
      setLiveEvents((data || []) as LiveEvent[])
    })
  }, [])

  const recentUploads = [...liveEvents]
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
    .map((ev) => ({
      file: ev.title + ' events',
      events: '1 event',
      deployed: ev.created_at || '',
      status: 'Live',
      statusColor: 'text-emerald',
      statusBg: 'bg-emerald-500/15',
    }))

  function switchTab(tabId: string) { setSearchParams({ tab: tabId }) }

  function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) toast.success(`"${file.name}" selected`, { description: `${(file.size / 1024).toFixed(1)} KB — parsing...` })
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

  return (
    <div className="space-y-5">
      {/* Top bar */}
      {tab !== 'calendar' && (
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            {(() => {
              const current = tabs.find(t => t.id === tab)
              if (!current) return null
              const Icon = current.icon
              return (
                <>
                  <Icon className="h-5 w-5 text-accent-light" />
                  <h2 className="text-lg font-bold text-deep-50">{current.label}</h2>
                </>
              )
            })()}
          </div>
        </div>
      )}

      {/* Tab content */}
      {tab === 'calendar' && <CalendarTab />}
      {tab === 'schedule' && (
        <ScheduleTab
          uploadDrag={uploadDrag}
          setUploadDrag={setUploadDrag}
          fileInputRef={fileInputRef}
          onFileSelected={handleFileSelected}
          onDownloadTemplate={handleDownloadTemplate}
          recentUploads={recentUploads}
        />
      )}
      {tab === 'announcements' && <AnnouncementsTab />}
      {tab === 'courses' && <CoursesOversightTab />}
      {tab === 'projects' && <ProjectsOversightTab />}
      {tab === 'overview' && <OverviewTab switchTab={switchTab} />}
      {tab === 'users' && <UsersTab />}
      {tab === 'audit' && <AuditLogsTab />}
    </div>
  )
}
