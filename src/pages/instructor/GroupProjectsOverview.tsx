import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Users, CalendarDays } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { getProfiles } from '../../lib/profilePii'
import { Card } from '@/components/base/card/card'
import { Pill, type PillColor } from '@/components/base/badges/pill'
import { ProgressBar } from '@/components/base/progress-bar/progress-bar'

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
  progressColor: string
  members: string
  due: string
}

function GroupProjectsOverview() {
  const navigate = useNavigate()
  const [groupProjects, setGroupProjects] = useState<GroupProject[]>([])

  useEffect(() => {
    async function loadGroupProjects() {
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
            let progressColor = 'bg-emerald'
            if (p.status === 'delayed' || progress < 30) {
              displayStatus = 'Delayed'
              statusPill = 'error'
              progressColor = 'bg-rose'
            } else if (p.status === 'at_risk' || (progress < 50 && progress >= 30)) {
              displayStatus = 'At Risk'
              statusPill = 'warning'
              progressColor = 'bg-amber'
            } else if (progress >= 70) {
              progressColor = 'bg-accent-light'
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
      }
    }
    loadGroupProjects()
  }, [])

  return (
    <Card>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-deep-50">Group Project Status</h3>
        <button onClick={() => navigate('/instructor-dashboard?tab=projects')} className="text-xs font-semibold text-accent hover:text-accent-dark">
          All Groups →
        </button>
      </div>
      {groupProjects.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-warm bg-surface px-4 py-8 text-center">
          <p className="text-sm font-medium text-deep-200">No group projects yet</p>
          <p className="mt-1 text-xs text-deep-400">Projects your students create will show status here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {groupProjects.map((proj, i) => (
            <div key={proj.id || i} className="rounded-lg border border-border-cream bg-surface px-3 py-3 transition-colors hover:border-accent/30">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-deep-100 truncate">{proj.name}</span>
                <Pill color={proj.statusPill} size="sm" uppercase>{proj.status}</Pill>
              </div>
              <div className="flex items-center gap-3 text-[10px] text-deep-400 mb-2">
                <span className="inline-flex min-w-0 items-center gap-1">
                  <Users className="h-3 w-3 shrink-0" />
                  <span className="truncate">{proj.members}</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1">
                  <CalendarDays className="h-3 w-3" />
                  {proj.due}
                </span>
              </div>
              <ProgressBar value={proj.progress} size="sm" fillClassName={proj.progressColor} />
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

export default GroupProjectsOverview
