import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { useNavigate } from 'react-router-dom'
import { getProfiles } from '../../lib/profilePii'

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
  statusColor: string
  statusBg: string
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
            let statusColor = 'text-emerald'
            let statusBg = 'bg-emerald-500/15'
            let progressColor = 'bg-emerald'
            if (p.status === 'delayed' || progress < 30) {
              displayStatus = 'Delayed'
              statusColor = 'text-rose'
              statusBg = 'bg-rose-500/15'
              progressColor = 'bg-rose'
            } else if (p.status === 'at_risk' || (progress < 50 && progress >= 30)) {
              displayStatus = 'At Risk'
              statusColor = 'text-amber'
              statusBg = 'bg-amber-500/15'
              progressColor = 'bg-amber'
            } else if (progress >= 70) {
              progressColor = 'bg-accent-light'
              statusColor = 'text-accent-light'
              statusBg = 'bg-accent-light/15'
            }

            return {
              id: p.id,
              name: p.name,
              status: displayStatus,
              statusColor,
              statusBg,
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
    <div className="glass-card p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-deep-50">Group Project Status</h3>
        <button onClick={() => navigate('/instructor-dashboard?tab=projects')} className="text-xs text-accent-light hover:text-accent font-medium">All Groups →</button>
      </div>
      {groupProjects.length === 0 ? (
        <div className="text-center py-8 text-deep-400 text-xs">No group projects yet.</div>
      ) : (
        <div className="space-y-4">
          {groupProjects.map((proj, i) => (
            <div key={proj.id || i} className="flex items-start gap-3 p-3 rounded-lg bg-deep-600/20 hover:bg-deep-600/40 transition-colors">
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-0.5">
                  <span className="text-xs font-semibold text-deep-100">{proj.name}</span>
                  <span className={`tag-pill text-[8px] ${proj.statusBg} ${proj.statusColor}`}>{proj.status}</span>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-deep-400 mb-2">
                  <span>👥 {proj.members}</span>
                  <span>📅 {proj.due}</span>
                </div>
                <div className="progress-bar">
                  <div className={`progress-bar-fill ${proj.progressColor}`} style={{ width: `${proj.progress}%` }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default GroupProjectsOverview
