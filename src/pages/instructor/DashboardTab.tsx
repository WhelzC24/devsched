import { useState, useEffect, type ElementType } from 'react'
import { Calendar, Download, Plus, AlertTriangle, X, Save } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import useAuth from '../../hooks/useAuth'
import WorkloadHeatmap from './WorkloadHeatmap'
import GroupProjectsOverview from './GroupProjectsOverview'
import StudentTableOverview from './StudentTableOverview'
import RecentAlertsCard from '../RecentAlertsCard'
import { taskContextLabel } from '../taskContext'
import { getProfiles } from '../../lib/profilePii'
import { Card } from '@/components/base/card/card'
import { Button } from '@/components/base/buttons/button'
import { InputBase } from '@/components/base/input/input'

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
  color: string
  bg: string
}

function DashboardTab({ stats }: { stats: DashboardStat[] }) {
  const navigate = useNavigate()
  const { user } = useAuth()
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
      } finally {
        setLoadingBottleneck(false)
      }
    }
    detectBottlenecks()
  }, [user])

  async function handleReschedule() {
    if (!user) return
    setSaving(true)
    let updated = 0
    let failed = 0

    for (const task of bottleneck?.tasks || []) {
      const newDate = rescheduleDate[task.id]
      if (!task.isOwn || newDate === task.due_date) continue

      const { error } = await supabase
        .from('tasks')
        .update({ due_date: newDate })
        .eq('id', task.id)
        .eq('created_by', user.id)

      if (error) {
        failed++
        toast.error(`Failed to reschedule "${task.title}"`, { description: error.message })
      } else {
        updated++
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
    const rows = [['Date', 'Task', 'Context', 'Assigned To', 'Priority']]
    if (bottleneck) {
      for (const t of bottleneck.tasks) {
        rows.push([bottleneck.date, t.title, t.context, t.creator_name || '', ''])
      }
    }
    const csv = rows.map(r => r.map(c => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'instructor_report.csv'
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Report exported', { description: 'instructor_report.csv' })
  }

  return (
    <>
      <div className="space-y-5">
        {/* Greeting header + actions */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-deep-50 tracking-tight">
              Good {(() => {
                const h = new Date().getHours()
                if (h < 12) return 'morning'
                if (h < 17) return 'afternoon'
                return 'evening'
              })()}, {displayName.split(' ')[0]}
            </h1>
            <p className="mt-1 text-sm text-deep-300">{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button size="sm" color="secondary" iconLeading={Calendar} onClick={() => navigate(`/calendar${search}`)}>
              View Calendar
            </Button>
            <Button size="sm" color="secondary" iconLeading={Download} onClick={handleExportReport}>
              Export Report
            </Button>
            <Button size="sm" color="primary" iconLeading={Plus} onClick={() => navigate('/courses')}>
              Open Courses
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {stats.map((stat, i) => (
            <Card key={i} className="p-4">
              <div className="flex items-start justify-between mb-3">
                <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${stat.bg}`}>
                  <stat.icon className={`h-[18px] w-[18px] ${stat.color}`} />
                </div>
              </div>
              <div className="text-2xl font-bold text-gold-dark mb-0.5">{stat.value}</div>
              <div className="text-[11px] font-medium text-deep-300">{stat.label}</div>
              <div className="text-[10px] font-medium text-deep-300 mt-1">{stat.sub}</div>
            </Card>
          ))}
        </div>

        {/* Bottleneck alert — only shown when detected */}
        {loadingBottleneck ? (
          <div className="rounded-lg border border-border-cream bg-surface px-5 py-4">
            <p className="text-xs text-deep-300">Checking for deadline conflicts…</p>
          </div>
        ) : bottleneck && (
          <div className="flex items-start gap-3 rounded-lg border border-rose/30 bg-rose/8 px-5 py-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose/15">
              <AlertTriangle className="h-[18px] w-[18px] text-rose" />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-sm font-bold text-rose-dark">Deadline Bottleneck Detected — {bottleneck.dateLabel}</h4>
              <p className="text-xs text-deep-300 mt-1">
                {bottleneck.tasks.length} deliverables due on the same day (
                {bottleneck.tasks.map(t => t.title).join(', ')}).
                {ownTasksInBottleneck.length > 0 && (
                  <> You own {ownTasksInBottleneck.length} of these.</>
                )}
              </p>
            </div>
            <Button size="sm" color="primary" iconLeading={Calendar} className="shrink-0" onClick={() => setShowReschedule(true)}>
              Reschedule Recommended Deadline
            </Button>
          </div>
        )}

        {/* Heatmap + Group Projects + Alerts */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <WorkloadHeatmap />
          <GroupProjectsOverview />
          <RecentAlertsCard search={search} />
        </div>

        {/* Student Table */}
        <StudentTableOverview />
      </div>

      {/* Reschedule Modal */}
      {showReschedule && bottleneck && (
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- decorative backdrop; mouse-only convenience close, keyboard/AT users have the equivalent close button below
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowReschedule(false)}>
          {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- stopPropagation guard only, no real interactive action */}
          <div className="w-full max-w-lg rounded-xl border border-border-cream bg-surface p-6 shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold text-deep-50">Reschedule Deadlines</h2>
                <p className="text-xs text-deep-300 mt-0.5">{bottleneck.dateLabel} — {bottleneck.tasks.length} deliverables</p>
              </div>
              <button onClick={() => setShowReschedule(false)} className="p-1 rounded-lg text-deep-400 hover:text-deep-100 hover:bg-surface-warm transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 mb-5">
              {bottleneck.tasks.map(task => (
                <div key={task.id} className={`flex items-center gap-3 p-3 rounded-lg border ${task.isOwn ? 'bg-accent/8 border-accent/20' : 'bg-surface-warm border-border-cream'}`}>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-deep-100 truncate">{task.title}</div>
                    <div className="text-[10px] text-deep-300 mt-0.5">
                      {task.creator_name} · {task.context}
                    </div>
                  </div>
                  {task.isOwn ? (
                    <InputBase
                      type="date"
                      size="sm"
                      value={rescheduleDate[task.id] || task.due_date}
                      onChange={e => setRescheduleDate(prev => ({ ...prev, [task.id]: e.target.value }))}
                      wrapperClassName="w-40 shrink-0"
                    />
                  ) : (
                    <span className="text-[10px] text-deep-400 shrink-0 w-40 text-right">
                      {task.due_date} · Not your task
                    </span>
                  )}
                </div>
              ))}
            </div>

            {ownTasksInBottleneck.length === 0 && (
              <div className="rounded-lg bg-amber/8 border border-amber/20 px-4 py-2.5 text-xs text-amber-dark mb-4">
                None of these tasks were created by you — you can only reschedule your own deliverables.
              </div>
            )}

            <div className="flex gap-2">
              <Button size="sm" color="secondary" className="flex-1 justify-center" onClick={() => setShowReschedule(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                color="primary"
                iconLeading={Save}
                className="flex-1 justify-center"
                isDisabled={saving || ownTasksInBottleneck.length === 0}
                isLoading={saving}
                onClick={handleReschedule}
              >
                Save Changes
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default DashboardTab
