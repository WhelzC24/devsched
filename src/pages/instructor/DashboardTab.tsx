import { useState, useEffect, type ElementType } from 'react'
import { Calendar, Download, Plus, AlertTriangle, X, Save } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import useAuth from '../../hooks/useAuth'
import useTasks from '../../hooks/useTasks'
import useOnlineStatus from '../../hooks/useOnlineStatus'
import WorkloadHeatmap from './WorkloadHeatmap'
import GroupProjectsOverview from './GroupProjectsOverview'
import StudentTableOverview from './StudentTableOverview'
import RecentAlertsCard from '../RecentAlertsCard'
import { taskContextLabel } from '../../features/academic/taskContext'
import { getProfiles } from '../../lib/profilePii'
import { Card } from '@/components/base/card/card'
import { Button } from '@/components/base/buttons/button'
import { Modal } from '@/components/base/modal/modal'
import { Skeleton } from '../../components/Skeleton'
import { canSaveDeadlineReschedules } from './dashboardRescheduleModel'

type BottleneckTask = {
  id: string
  title: string
  due_date: string
  created_by: string
  creator_name: string
  context: string
  isOwn: boolean
}

type BottleneckInfo = {
  date: string
  dateLabel: string
  tasks: BottleneckTask[]
} | null

type DashboardStat = {
  icon: ElementType
  value: string | number
  label: string
  sub: string
  iconColor: string
  iconBg: string
}

function DashboardTab({ stats, statsLoading }: { stats: DashboardStat[]; statsLoading: boolean }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { updateTask } = useTasks()
  const isOnline = useOnlineStatus()
  const [searchParams] = useSearchParams()
  const search = searchParams.toString() ? `?${searchParams.toString()}` : ''
  const displayName = user?.full_name || user?.email?.split('@')[0] || 'Instructor'

  const [bottleneck, setBottleneck] = useState<BottleneckInfo>(null)
  const [loadingBottleneck, setLoadingBottleneck] = useState(true)
  const [showReschedule, setShowReschedule] = useState(false)
  const [rescheduleDate, setRescheduleDate] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!user) return
    async function detectBottlenecks() {
      try {
        const today = new Date()
        const horizon = new Date(today)
        horizon.setDate(horizon.getDate() + 60)
        const todayStr = today.toISOString().split('T')[0]
        const horizonStr = horizon.toISOString().split('T')[0]

        const { data: tasks } = await supabase
          .from('tasks')
          .select('id, title, due_date, created_by, section_id, project_id, assigned_to')
          .not('due_date', 'is', null)
          .gte('due_date', todayStr)
          .lte('due_date', horizonStr)
          .order('due_date', { ascending: true })

        if (!tasks || tasks.length === 0) { setLoadingBottleneck(false); return }

        const nameMap: Record<string, string> = {}
        const profilesById = await getProfiles(tasks.map(task => task.created_by))
        for (const [id, profile] of profilesById) {
          nameMap[id] = profile.full_name || profile.email || 'Unknown'
        }

        const grouped: Record<string, BottleneckTask[]> = {}
        for (const t of tasks) {
          if (!grouped[t.due_date]) grouped[t.due_date] = []
          grouped[t.due_date].push({
            id: t.id,
            title: t.title || 'Untitled Task',
            due_date: t.due_date,
            created_by: t.created_by,
            creator_name: nameMap[t.created_by] || 'Unknown',
            context: taskContextLabel(t),
            isOwn: t.created_by === user?.id,
          })
        }

        const bottleneckDate = Object.entries(grouped)
          .filter(([, ts]) => ts.length >= 3)
          .sort(([a], [b]) => a.localeCompare(b))[0]

        if (bottleneckDate) {
          const [date, tasksOnDate] = bottleneckDate
          const d = new Date(date + 'T00:00:00')
          setBottleneck({
            date,
            dateLabel: d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }),
            tasks: tasksOnDate,
          })
          const init: Record<string, string> = {}
          for (const t of tasksOnDate) init[t.id] = t.due_date
          setRescheduleDate(init)
        }
      } catch (err) {
        console.error('Failed to detect bottlenecks:', err)
        toast.error('Failed to check for deadline conflicts')
      } finally {
        setLoadingBottleneck(false)
      }
    }
    detectBottlenecks()
  }, [user])

  async function handleReschedule() {
    if (!user || !isOnline) return
    setSaving(true)
    let updated = 0
    let failed = 0

    for (const task of bottleneck?.tasks || []) {
      const newDate = rescheduleDate[task.id]
      if (!task.isOwn || newDate === task.due_date) continue

      try {
        await updateTask(task.id, { due_date: newDate })
        updated++
      } catch (error) {
        failed++
        toast.error(`Failed to reschedule "${task.title}"`, {
          description: error instanceof Error ? error.message : 'Unable to save the new date.',
        })
      }
    }

    setSaving(false)
    if (updated > 0) {
      toast.success(`${updated} deadline${updated > 1 ? 's' : ''} rescheduled`)
      setBottleneck(null)
      setShowReschedule(false)
    }
    if (failed === 0 && updated === 0) {
      toast.info('No changes made — select a new date for at least one of your tasks')
    }
  }

  const ownTasksInBottleneck = bottleneck?.tasks.filter(t => t.isOwn) || []

  function handleExportReport() {
    if (!bottleneck || bottleneck.tasks.length === 0) {
      toast.info('No data to export')
      return
    }
    const rows = [['Date', 'Task', 'Context', 'Assigned To', 'Priority']]
    for (const t of bottleneck.tasks) {
      rows.push([bottleneck.date, t.title, t.context, t.creator_name || '', ''])
    }
    const csv = rows.map(r => r.map(c => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'instructor_report.csv'
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Bottleneck report exported', { description: 'instructor_report.csv' })
  }

  return (
    <>
      <div className="d-flex flex-column gap-4">
        {/* Greeting header + actions */}
        <div className="d-flex flex-wrap align-items-start justify-content-between gap-4">
          <div>
            <h2 className="fs-3 fw-bold mb-0" style={{ letterSpacing: 'var(--tracking-display)', color: 'var(--color-deep-50)' }}>
              Good {(() => {
                const h = new Date().getHours()
                if (h < 12) return 'morning'
                if (h < 17) return 'afternoon'
                return 'evening'
              })()}, {displayName.split(' ')[0]}
            </h2>
            <p className="mt-1 small mb-0" style={{ color: 'var(--color-deep-300)' }}>{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
          </div>
          <div className="instructor-dashboard-actions d-flex align-items-center gap-2 flex-shrink-0">
            <Button size="sm" color="secondary" iconLeading={Calendar} onClick={() => navigate(`/calendar${search}`)}>
              View Calendar
            </Button>
            <Button size="sm" color="secondary" iconLeading={Download} onClick={handleExportReport}>
              Export Bottleneck Report
            </Button>
            <Button size="sm" color="primary" iconLeading={Plus} onClick={() => navigate('/courses')}>
              Open Courses
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="row row-cols-2 row-cols-lg-4 g-3">
          {stats.map((stat, i) => (
            <div key={i} className="col">
              <Card className="h-100">
                <div className="d-flex align-items-start justify-content-between mb-3">
                  <div className="d-flex align-items-center justify-content-center rounded-3" style={{ width: 36, height: 36, backgroundColor: stat.iconBg }}>
                    <stat.icon size={18} style={{ color: stat.iconColor }} aria-hidden="true" />
                  </div>
                </div>
                {statsLoading ? (
                  <>
                    <Skeleton className="mb-1" style={{ height: 30, width: '48%' }} />
                    <div className="fw-medium" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>{stat.label}</div>
                    <Skeleton className="mt-1" style={{ height: 11, width: '70%' }} />
                  </>
                ) : (
                  <>
                    <div className="fs-3 fw-bold mb-1" style={{ color: stat.iconColor }}>{stat.value}</div>
                    <div className="fw-medium" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>{stat.label}</div>
                    <div className="fw-medium mt-1" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>{stat.sub}</div>
                  </>
                )}
              </Card>
            </div>
          ))}
        </div>

        {/* Bottleneck alert — only shown when detected */}
        {loadingBottleneck ? (
          <div className="rounded-3 border px-4 py-3" style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
            <p className="mb-0" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>Checking for deadline conflicts…</p>
          </div>
        ) : bottleneck && (
          <div className="d-flex align-items-start gap-3 rounded-3 border px-4 py-3" style={{ borderColor: 'color-mix(in srgb, var(--color-rose) 30%, transparent)', backgroundColor: 'color-mix(in srgb, var(--color-rose) 8%, transparent)' }}>
            <div className="d-flex flex-shrink-0 align-items-center justify-content-center rounded-3" style={{ width: 36, height: 36, backgroundColor: 'color-mix(in srgb, var(--color-rose) 15%, transparent)' }}>
              <AlertTriangle size={18} className="text-danger" aria-hidden="true" />
            </div>
            <div className="flex-grow-1" style={{ minWidth: 0 }}>
              <h3 className="small fw-bold mb-0" style={{ color: 'var(--color-rose-dark)' }}>Deadline Bottleneck Detected — {bottleneck.dateLabel}</h3>
              <p className="mt-1 mb-0" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>
                {bottleneck.tasks.length} deliverables due on the same day (
                {bottleneck.tasks.map(t => t.title).join(', ')}).
                {ownTasksInBottleneck.length > 0 && (
                  <> You own {ownTasksInBottleneck.length} of these.</>
                )}
              </p>
            </div>
            <Button size="sm" color="primary" iconLeading={Calendar} className="flex-shrink-0" isDisabled={!isOnline} title={!isOnline ? 'Requires an internet connection to reschedule course or project tasks.' : undefined} onClick={() => setShowReschedule(true)}>
              Reschedule Recommended Deadline
            </Button>
          </div>
        )}

        {/* Heatmap + Group Projects + Alerts */}
        <div className="row row-cols-1 row-cols-xl-3 g-4">
          <div className="col"><WorkloadHeatmap /></div>
          <div className="col"><GroupProjectsOverview /></div>
          <div className="col"><RecentAlertsCard search={search} /></div>
        </div>

        {/* Student Table */}
        <StudentTableOverview />
      </div>

      {/* Reschedule Modal */}
      <Modal
        isOpen={showReschedule && !!bottleneck}
        onClose={() => setShowReschedule(false)}
        maxWidth={512}
        ariaLabelledBy="reschedule-modal-title"
      >
        {bottleneck && (
          <>
            <div className="d-flex align-items-center justify-content-between mb-4">
              <div>
                <h2 id="reschedule-modal-title" className="fs-5 fw-bold mb-0" style={{ color: 'var(--color-deep-50)' }}>Reschedule Deadlines</h2>
                <p className="mt-1 mb-0" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>{bottleneck.dateLabel} — {bottleneck.tasks.length} deliverables</p>
              </div>
              <button
                onClick={() => setShowReschedule(false)}
                aria-label="Close"
                className="btn btn-link p-1 rounded-2 text-decoration-none"
                style={{ color: 'var(--color-deep-400)' }}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className="d-flex flex-column gap-3 mb-4">
              {bottleneck.tasks.map(task => (
                <div
                  key={task.id}
                  className="d-flex align-items-center gap-3 rounded-2 border p-3"
                  style={task.isOwn
                    ? { backgroundColor: 'color-mix(in srgb, var(--color-accent) 8%, transparent)', borderColor: 'color-mix(in srgb, var(--color-accent) 20%, transparent)' }
                    : { backgroundColor: 'var(--color-surface-warm)', borderColor: 'var(--color-border-cream)' }}
                >
                  <div className="flex-grow-1" style={{ minWidth: 0 }}>
                    <div className="fw-semibold text-truncate" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-100)' }}>{task.title}</div>
                    <div className="mt-1" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>
                      {task.creator_name} · {task.context}
                    </div>
                  </div>
                  {task.isOwn ? (
                    <input
                      type="date"
                      aria-label={`Reschedule due date for ${task.title}`}
                      className="form-control form-control-sm flex-shrink-0"
                      style={{ width: 160 }}
                      value={rescheduleDate[task.id] || task.due_date}
                      onChange={e => setRescheduleDate(prev => ({ ...prev, [task.id]: e.target.value }))}
                    />
                  ) : (
                    <span className="flex-shrink-0 text-end" style={{ width: 160, fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>
                      {task.due_date} · Not your task
                    </span>
                  )}
                </div>
              ))}
            </div>

            {ownTasksInBottleneck.length === 0 && (
              <div className="rounded-2 border px-3 py-2 mb-4" style={{ fontSize: 'var(--text-xs)', backgroundColor: 'color-mix(in srgb, var(--color-amber) 8%, transparent)', borderColor: 'color-mix(in srgb, var(--color-amber) 20%, transparent)', color: 'var(--color-amber-dark)' }}>
                None of these tasks were created by you — you can only reschedule your own deliverables.
              </div>
            )}

            <div className="d-flex gap-2">
              <Button size="sm" color="secondary" className="flex-grow-1 justify-content-center" onClick={() => setShowReschedule(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                color="primary"
                iconLeading={Save}
                className="flex-grow-1 justify-content-center"
                isDisabled={!canSaveDeadlineReschedules(isOnline, saving, ownTasksInBottleneck.length)}
                title={!isOnline ? 'Requires an internet connection to reschedule course or project tasks.' : undefined}
                isLoading={saving}
                onClick={handleReschedule}
              >
                Save Changes
              </Button>
            </div>
          </>
        )}
      </Modal>
    </>
  )
}

export default DashboardTab
