import { InputBase } from '@/components/base/input/input'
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
      <div data-ds-ui="" className="ds-dashboard">
        {/* Greeting header + actions */}
        <div className="tw:flex tw:flex-wrap tw:items-start tw:justify-between tw:gap-6">
          <div>
            <h2 className="tw:text-3xl tw:font-semibold tw:mb-0" style={{ letterSpacing: '-0.025em', color: 'var(--foreground)' }}>
              Good {(() => {
                const h = new Date().getHours()
                if (h < 12) return 'morning'
                if (h < 17) return 'afternoon'
                return 'evening'
              })()}, {displayName.split(' ')[0]}
            </h2>
            <p className="tw:mt-1 tw:text-sm tw:mb-0" style={{ color: 'var(--muted-foreground)' }}>{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
          </div>
          <div className="instructor-dashboard-actions tw:flex tw:items-center tw:gap-2">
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
        <div className="ds-dashboard-grid ds-dashboard-cols-2 ds-dashboard-lg-4 ds-dashboard-gap-3">
          {stats.map((stat, i) => (
            <div key={i} className="ds-dashboard-cell">
              <Card className="tw:h-full">
                <div className="tw:flex tw:items-start tw:justify-between tw:mb-4">
                  <div className="tw:flex tw:items-center tw:justify-center tw:rounded-lg" style={{ width: 36, height: 36, backgroundColor: stat.iconBg }}>
                    <stat.icon size={18} style={{ color: stat.iconColor }} aria-hidden="true" />
                  </div>
                </div>
                {statsLoading ? (
                  <>
                    <Skeleton className="tw:mb-1" style={{ height: 30, width: '48%' }} />
                    <div className="tw:font-medium" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{stat.label}</div>
                    <Skeleton className="tw:mt-1" style={{ height: 11, width: '70%' }} />
                  </>
                ) : (
                  <>
                    <div className="tw:text-3xl tw:font-semibold tw:mb-1" style={{ color: 'var(--foreground)' }}>{stat.value}</div>
                    <div className="tw:font-medium" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{stat.label}</div>
                    <div className="tw:font-medium tw:mt-1" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{stat.sub}</div>
                  </>
                )}
              </Card>
            </div>
          ))}
        </div>

        {/* Bottleneck alert — only shown when detected */}
        {loadingBottleneck ? (
          <div className="tw:rounded-lg tw:border tw:px-6 tw:py-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
            <p className="tw:mb-0" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>Checking for deadline conflicts…</p>
          </div>
        ) : bottleneck && (
          <div className="tw:flex tw:flex-wrap tw:items-start tw:gap-4 tw:rounded-lg tw:border tw:px-6 tw:py-4" style={{ borderColor: 'color-mix(in srgb, var(--destructive) 30%, transparent)', backgroundColor: 'color-mix(in srgb, var(--destructive) 8%, transparent)' }}>
            <div className="tw:flex tw:shrink-0 tw:items-center tw:justify-center tw:rounded-lg" style={{ width: 36, height: 36, backgroundColor: 'color-mix(in srgb, var(--destructive) 15%, transparent)' }}>
              <AlertTriangle size={18} className="tw:text-destructive" aria-hidden="true" />
            </div>
            <div className="tw:grow" style={{ minWidth: 0 }}>
              <h3 className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--destructive)' }}>Deadline Bottleneck Detected — {bottleneck.dateLabel}</h3>
              <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>
                {bottleneck.tasks.length} deliverables due on the same day (
                {bottleneck.tasks.map(t => t.title).join(', ')}).
                {ownTasksInBottleneck.length > 0 && (
                  <> You own {ownTasksInBottleneck.length} of these.</>
                )}
              </p>
            </div>
            <Button size="sm" color="primary" iconLeading={Calendar} className="tw:shrink-0" isDisabled={!isOnline} title={!isOnline ? 'Requires an internet connection to reschedule course or project tasks.' : undefined} onClick={() => setShowReschedule(true)}>
              Reschedule Recommended Deadline
            </Button>
          </div>
        )}

        {/* Heatmap + Group Projects + Alerts */}
        <div className="ds-dashboard-grid ds-dashboard-cols-1 ds-dashboard-xl-3 ds-dashboard-gap-4">
          <div className="ds-dashboard-cell"><WorkloadHeatmap /></div>
          <div className="ds-dashboard-cell"><GroupProjectsOverview /></div>
          <div className="ds-dashboard-cell"><RecentAlertsCard search={search} /></div>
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
            <div className="ds-dashboard-panel-heading tw:mb-6">
              <div>
                <h2 id="reschedule-modal-title" className="tw:text-xl tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>Reschedule Deadlines</h2>
                <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>{bottleneck.dateLabel} — {bottleneck.tasks.length} deliverables</p>
              </div>
              <button
                onClick={() => setShowReschedule(false)}
                aria-label="Close"
                className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:p-1 tw:rounded-md tw:no-underline"
                style={{ color: 'var(--muted-foreground)' }}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className="tw:flex tw:flex-col tw:gap-4 tw:mb-6">
              {bottleneck.tasks.map(task => (
                <div
                  key={task.id}
                  className="tw:flex tw:flex-wrap tw:items-center tw:gap-4 tw:rounded-md tw:border tw:p-4"
                  style={task.isOwn
                    ? { backgroundColor: 'color-mix(in srgb, var(--primary) 8%, transparent)', borderColor: 'color-mix(in srgb, var(--primary) 20%, transparent)' }
                    : { backgroundColor: 'var(--muted)', borderColor: 'var(--border)' }}
                >
                  <div className="tw:grow" style={{ minWidth: 0 }}>
                    <div className="tw:font-semibold tw:truncate" style={{ fontSize: '.9375rem', color: 'var(--foreground)' }}>{task.title}</div>
                    <div className="tw:mt-1" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
                      {task.creator_name} · {task.context}
                    </div>
                  </div>
                  {task.isOwn ? (
                    <InputBase
                      type="date"
                      aria-label={`Reschedule due date for ${task.title}`}
                      wrapperClassName="tw:w-full tw:sm:w-40"

                      value={rescheduleDate[task.id] || task.due_date}
                      onChange={e => setRescheduleDate(prev => ({ ...prev, [task.id]: e.target.value }))}
                    />
                  ) : (
                    <span className="tw:shrink-0 tw:text-right" style={{ width: 160, fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
                      {task.due_date} · Not your task
                    </span>
                  )}
                </div>
              ))}
            </div>

            {ownTasksInBottleneck.length === 0 && (
              <div className="tw:rounded-md tw:border tw:px-4 tw:py-2 tw:mb-6" style={{ fontSize: '.9375rem', backgroundColor: 'color-mix(in srgb, var(--warning-foreground) 8%, transparent)', borderColor: 'color-mix(in srgb, var(--warning-foreground) 20%, transparent)', color: 'var(--warning-foreground)' }}>
                None of these tasks were created by you — you can only reschedule your own deliverables.
              </div>
            )}

            <div className="tw:flex tw:gap-2">
              <Button size="sm" color="secondary" className="tw:grow tw:justify-center" onClick={() => setShowReschedule(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                color="primary"
                iconLeading={Save}
                className="tw:grow tw:justify-center"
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
