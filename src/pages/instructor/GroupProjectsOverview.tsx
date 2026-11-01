import useAuth from '../../hooks/useAuth'
import { useDashboardMetric } from '../../features/dashboard/useDashboardMetric'
import { DashboardResourceStatus } from '../../features/dashboard/DashboardResourceStatus'
import { deriveProjectStatus, type ProjectHealthInput } from '../../features/projects/projectStatus'
import { useProjectHealthClock } from '../../features/projects/useProjectHealthClock'
import { useNavigate } from 'react-router-dom'
import { Users, CalendarDays, FolderKanban } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { getProfiles } from '../../lib/profilePii'
import { Card } from '@/components/base/card/card'
import { Pill } from '@/components/base/badges/pill'
import { ProgressBar } from '@/components/base/progress-bar/progress-bar'
import { Button } from '@/components/base/buttons/button'
import { Skeleton } from '../../components/Skeleton'

type ProjectRow = {
  submission_state?: 'in_progress' | 'submitted'
  id: string
  name: string
  status: string | null
  due_date: string | null
}

type ProjectMemberRow = {
  user_id: string
}

type TaskStatusRow = { status: string | null; due_date: string | null }

type GroupProject = {
  id: string
  name: string
  health: ProjectHealthInput
  progress: number
  members: string
  due: string
}

const HEALTH_SUBSCRIPTIONS = [{ table: "projects" }, { table: "tasks" }]

function GroupProjectsOverview() {
  const navigate = useNavigate()
  const healthNow = useProjectHealthClock()
  const { user } = useAuth()
  const metric = useDashboardMetric<GroupProject[]>(user?.id, 'instructor-project-health', async () => {
        const { data: projects, error: projectError } = await supabase
          .from('projects')
          .select('*')
          .is('archived_at', null)
          .order('created_at', { ascending: false })
          .limit(5)

        if (projectError) throw projectError
        if (!projects) return []

        const enriched = await Promise.all(
          (projects as ProjectRow[]).map(async (p) => {
            const { data: members, error: memberError } = await supabase
              .from('project_members')
              .select('user_id')
              .eq('project_id', p.id)

            if (memberError) throw memberError
            const memberRows = (members || []) as ProjectMemberRow[]
            const profilesById = await getProfiles(memberRows.map(member => member.user_id))
            const memberNames = memberRows
              .map((m) => profilesById.get(m.user_id)?.full_name || profilesById.get(m.user_id)?.email || '—')
              .join(', ')

            const { data: tasks, error: taskError } = await supabase
              .from('tasks')
              .select('status, due_date')
              .eq('project_id', p.id)

            if (taskError) throw taskError
            const totalTasks = tasks?.length || 0
            const doneTasks = ((tasks || []) as TaskStatusRow[]).filter(t => t.status === 'completed').length
            const progress = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0

            return {
              id: p.id,
              name: p.name,
              health: { status: p.status, submissionState: p.submission_state, dueDate: p.due_date, tasks: (tasks || []) as TaskStatusRow[] },
              progress,
              members: memberNames || '—',
              due: p.due_date
                ? new Date(p.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                : 'TBD',
            }
          })
        )

    return enriched
  }, HEALTH_SUBSCRIPTIONS)
  const groupProjects = metric.data ?? []
  const loading = metric.loading && !metric.data

  return (
    <Card>
      <div className="ds-dashboard-panel-heading tw:mb-6">
        <h3 className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>Group Project Status</h3>
        <button onClick={() => navigate('/courses')} className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:p-0 tw:font-semibold tw:no-underline" style={{ fontSize: '.8125rem', color: 'var(--primary)' }}>
          Manage in Courses →
        </button>
      </div>
      <DashboardResourceStatus label="Group project status" resource={metric} />
      {loading ? (
        <div className="tw:flex tw:flex-col tw:gap-4">
          <Skeleton style={{ height: 84, width: '100%' }} />
          <Skeleton style={{ height: 84, width: '100%' }} />
          <Skeleton style={{ height: 84, width: '100%' }} />
        </div>
      ) : metric.data === undefined ? null : groupProjects.length === 0 ? (
        <div className="tw:rounded-lg tw:border tw:border-dashed tw:p-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
          <FolderKanban className="tw:mb-4" size={32} style={{ color: 'var(--muted-foreground)', opacity: 0.5 }} aria-hidden="true" />
          <p className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>No group projects yet</p>
          <p className="tw:mt-1 tw:mb-4" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>
            Projects your students create inside a course workspace show their status here.
          </p>
          <Button size="sm" color="secondary" onClick={() => navigate('/courses')}>
            Go to Courses
          </Button>
        </div>
      ) : (
        <div className="tw:flex tw:flex-col tw:gap-4">
          {groupProjects.map((proj, i) => {
            const health = deriveProjectStatus(proj.health, healthNow)
            return (
            <div key={proj.id || i} className="tw:rounded-md tw:border tw:px-4 tw:py-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
              <div className="tw:flex tw:items-center tw:justify-between tw:gap-2 tw:mb-2">
                <span className="tw:font-semibold tw:truncate" style={{ fontSize: '.8125rem', color: 'var(--foreground)' }}>{proj.name}</span>
                <Pill color={health.color} title={health.reason} size="sm" uppercase>{health.label}</Pill>
              </div>
              <div className="tw:flex tw:items-center tw:gap-4 tw:mb-2" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>
                <span className="tw:inline-flex tw:items-center tw:gap-1" style={{ minWidth: 0 }}>
                  <Users size={12} className="tw:shrink-0" aria-hidden="true" />
                  <span className="tw:truncate">{proj.members}</span>
                </span>
                <span className="tw:inline-flex tw:items-center tw:gap-1 tw:shrink-0">
                  <CalendarDays size={12} aria-hidden="true" />
                  {proj.due}
                </span>
              </div>
              <ProgressBar value={proj.progress} size="sm" color={health.color === 'neutral' ? 'info' : health.color} aria-label={`${proj.name} progress`} />
            </div>
          )})}
        </div>
      )}
    </Card>
  )
}

export default GroupProjectsOverview
