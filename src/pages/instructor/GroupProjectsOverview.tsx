import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Users, CalendarDays, FolderKanban } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import { getProfiles } from '../../lib/profilePii'
import { Card } from '@/components/base/card/card'
import { Pill, type PillColor } from '@/components/base/badges/pill'
import { ProgressBar, type ProgressBarColor } from '@/components/base/progress-bar/progress-bar'
import { Button } from '@/components/base/buttons/button'
import { Skeleton } from '../../components/Skeleton'

type ProjectRow = {
  id: string
  name: string
  status: string | null
  due_date: string | null
}

type ProjectMemberRow = {
  user_id: string
}

type TaskStatusRow = { status: string | null }

type GroupProject = {
  id: string
  name: string
  status: string
  statusPill: PillColor
  progress: number
  progressColor: ProgressBarColor
  members: string
  due: string
}

function GroupProjectsOverview() {
  const navigate = useNavigate()
  const [groupProjects, setGroupProjects] = useState<GroupProject[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadGroupProjects() {
      setLoading(true)
      try {
        const { data: projects } = await supabase
          .from('projects')
          .select('*')
          .is('archived_at', null)
          .order('created_at', { ascending: false })
          .limit(5)

        if (!projects) return

        const enriched = await Promise.all(
          (projects as ProjectRow[]).map(async (p) => {
            const { data: members } = await supabase
              .from('project_members')
              .select('user_id')
              .eq('project_id', p.id)

            const memberRows = (members || []) as ProjectMemberRow[]
            const profilesById = await getProfiles(memberRows.map(member => member.user_id))
            const memberNames = memberRows
              .map((m) => profilesById.get(m.user_id)?.full_name || profilesById.get(m.user_id)?.email || '—')
              .join(', ')

            const { data: tasks } = await supabase
              .from('tasks')
              .select('status')
              .eq('project_id', p.id)

            const totalTasks = tasks?.length || 0
            const doneTasks = ((tasks || []) as TaskStatusRow[]).filter(t => t.status === 'completed').length
            const progress = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0

            let displayStatus = 'On Track'
            let statusPill: PillColor = 'success'
            let progressColor: ProgressBarColor = 'success'
            if (p.status === 'delayed' || progress < 30) {
              displayStatus = 'Delayed'
              statusPill = 'error'
              progressColor = 'error'
            } else if (p.status === 'at_risk' || (progress < 50 && progress >= 30)) {
              displayStatus = 'At Risk'
              statusPill = 'warning'
              progressColor = 'warning'
            } else if (progress >= 70) {
              progressColor = 'coral'
            }

            return {
              id: p.id,
              name: p.name,
              status: displayStatus,
              statusPill,
              progress,
              progressColor,
              members: memberNames || '—',
              due: p.due_date
                ? new Date(p.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                : 'TBD',
            }
          })
        )

        setGroupProjects(enriched)
      } catch (err) {
        console.error('Failed to load group projects:', err)
        toast.error('Failed to load group projects')
      } finally {
        setLoading(false)
      }
    }
    loadGroupProjects()
  }, [])

  return (
    <Card>
      <div className="d-flex align-items-center justify-content-between mb-4">
        <h3 className="small fw-bold mb-0" style={{ color: 'var(--color-deep-50)' }}>Group Project Status</h3>
        <button onClick={() => navigate('/courses')} className="btn btn-link p-0 fw-semibold text-decoration-none" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-accent)' }}>
          Manage in Courses →
        </button>
      </div>
      {loading ? (
        <div className="d-flex flex-column gap-3">
          <Skeleton style={{ height: 84, width: '100%' }} />
          <Skeleton style={{ height: 84, width: '100%' }} />
          <Skeleton style={{ height: 84, width: '100%' }} />
        </div>
      ) : groupProjects.length === 0 ? (
        <div className="rounded-3 border border-dashed p-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
          <FolderKanban className="mb-3" size={32} style={{ color: 'var(--color-deep-400)', opacity: 0.5 }} aria-hidden="true" />
          <p className="small fw-semibold mb-0" style={{ color: 'var(--color-deep-100)' }}>No group projects yet</p>
          <p className="mt-1 mb-3" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>
            Projects your students create inside a course workspace show their status here.
          </p>
          <Button size="sm" color="secondary" onClick={() => navigate('/courses')}>
            Go to Courses
          </Button>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {groupProjects.map((proj, i) => (
            <div key={proj.id || i} className="rounded-2 border px-3 py-3" style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
              <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                <span className="fw-semibold text-truncate" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-100)' }}>{proj.name}</span>
                <Pill color={proj.statusPill} size="sm" uppercase>{proj.status}</Pill>
              </div>
              <div className="d-flex align-items-center gap-3 mb-2" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>
                <span className="d-inline-flex align-items-center gap-1" style={{ minWidth: 0 }}>
                  <Users size={12} className="flex-shrink-0" aria-hidden="true" />
                  <span className="text-truncate">{proj.members}</span>
                </span>
                <span className="d-inline-flex align-items-center gap-1 flex-shrink-0">
                  <CalendarDays size={12} aria-hidden="true" />
                  {proj.due}
                </span>
              </div>
              <ProgressBar value={proj.progress} size="sm" color={proj.progressColor} aria-label={`${proj.name} progress`} />
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

export default GroupProjectsOverview
