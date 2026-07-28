import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, BarChart3, Briefcase, CheckCircle2, Clock, Loader2, MessageSquare, Users } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import { getProfiles } from '../../lib/profilePii'

type Project = {
  id: string
  name: string
  description: string | null
  status: string | null
  due_date: string | null
  archived_at: string | null
  project_type: string | null
  created_by: string | null
  section_id: string | null
  course_sections: CourseSection | CourseSection[] | null
}

type CourseSection = {
  name: string
  code: string | null
  year_level: string | null
  section: string | null
}

type Profile = {
  id: string
  full_name: string | null
  email: string | null
}

type ProjectMember = {
  project_id: string
  user_id: string
}

type ProjectTask = {
  project_id: string | null
  status: string | null
  due_date: string | null
}

type ProjectRow = Project & {
  owner: Profile | null
  members: number
  tasks: number
  completedTasks: number
  comments: number
  activity: number
  nextDueDate: string | null
  courseName: string | null
  yearLevel: string | null
  sectionName: string | null
}

function formatDate(value: string | null) {
  if (!value) return 'No due date'
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function singleSection(section: CourseSection | CourseSection[] | null) {
  return Array.isArray(section) ? section[0] ?? null : section
}

function formatCourseName(section: CourseSection | null) {
  if (!section) return null
  return section.code ? `${section.code} - ${section.name}` : section.name
}

export default function ProjectsOversightTab() {
  const [loading, setLoading] = useState(true)
  const [projects, setProjects] = useState<ProjectRow[]>([])

  const loadProjects = useCallback(async () => {
    setLoading(true)
    try {
      const [projectsResult, membersResult, tasksResult, commentsResult, activityResult] = await Promise.all([
        supabase.from('projects').select('id, name, description, status, due_date, archived_at, project_type, created_by, section_id, course_sections(name, code, year_level, section)').order('created_at', { ascending: false }),
        supabase.from('project_members').select('project_id, user_id'),
        supabase.from('tasks').select('project_id, status, due_date').not('project_id', 'is', null),
        supabase.from('project_comments').select('id, project_id'),
        supabase.from('project_activity').select('id, project_id'),
      ])

      if (projectsResult.error) throw projectsResult.error
      if (membersResult.error) throw membersResult.error
      if (tasksResult.error) throw tasksResult.error
      if (commentsResult.error) throw commentsResult.error
      if (activityResult.error) throw activityResult.error

      const projectRows = (projectsResult.data ?? []) as Project[]
      const profilesById = await getProfiles(projectRows.map(project => project.created_by))
      const members = (membersResult.data ?? []) as ProjectMember[]
      const tasks = (tasksResult.data ?? []) as ProjectTask[]

      setProjects(projectRows.map(project => {
        const projectTasks = tasks.filter(task => task.project_id === project.id)
        const nextDueDate = projectTasks
          .map(task => task.due_date)
          .filter((date): date is string => Boolean(date))
          .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0] ?? project.due_date

        return {
          ...project,
          owner: project.created_by ? profilesById.get(project.created_by) ?? null : null,
          members: members.filter(member => member.project_id === project.id).length,
          tasks: projectTasks.length,
          completedTasks: projectTasks.filter(task => task.status === 'completed').length,
          comments: (commentsResult.data ?? []).filter(comment => comment.project_id === project.id).length,
          activity: (activityResult.data ?? []).filter(item => item.project_id === project.id).length,
          nextDueDate,
          courseName: formatCourseName(singleSection(project.course_sections)),
          yearLevel: singleSection(project.course_sections)?.year_level ?? null,
          sectionName: singleSection(project.course_sections)?.section ?? null,
        }
      }))
    } catch (error) {
      toast.error('Project oversight failed to load', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    queueMicrotask(() => { void loadProjects() })
  }, [loadProjects])

  const totals = useMemo(() => projects.reduce((acc, project) => ({
    projects: acc.projects + 1,
    archived: acc.archived + (project.archived_at ? 1 : 0),
    members: acc.members + project.members,
    tasks: acc.tasks + project.tasks,
    completed: acc.completed + project.completedTasks,
  }), { projects: 0, archived: 0, members: 0, tasks: 0, completed: 0 }), [projects])

  if (loading) {
    return <div className="glass-card flex items-center gap-2 p-5 text-sm text-deep-300"><Loader2 className="h-4 w-4 animate-spin" /> Loading project oversight...</div>
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { icon: Briefcase, value: totals.projects, label: 'Projects', sub: `${totals.archived} archived`, tone: 'text-accent bg-accent/10' },
          { icon: Users, value: totals.members, label: 'Members', sub: 'Team seats', tone: 'text-emerald bg-emerald/10' },
          { icon: BarChart3, value: totals.tasks, label: 'Tasks', sub: 'Board cards', tone: 'text-amber bg-amber/10' },
          { icon: CheckCircle2, value: totals.completed, label: 'Done', sub: 'Completed cards', tone: 'text-rose bg-rose/10' },
        ].map(stat => (
          <div key={stat.label} className="stat-card">
            <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${stat.tone}`}><stat.icon className="h-[18px] w-[18px]" /></div>
            <div className="mt-3 text-2xl font-bold text-deep-50">{stat.value}</div>
            <div className="text-[11px] text-deep-300">{stat.label}</div>
            <div className="mt-1 text-[10px] text-deep-400">{stat.sub}</div>
          </div>
        ))}
      </div>

      <div className="glass-card p-5">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-deep-50">Project Oversight</h3>
          <p className="mt-1 text-xs text-deep-400">Administrative visibility into collaborative boards, workload, comments, and activity.</p>
        </div>
        <div className="grid gap-3 xl:grid-cols-2">
          {projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-cream p-6 text-center text-xs text-deep-400 xl:col-span-2">No projects found.</div>
          ) : projects.map(project => {
            const progress = project.tasks > 0 ? Math.round((project.completedTasks / project.tasks) * 100) : 0
            return (
              <article key={project.id} className="rounded-xl border border-border-cream bg-surface-warm/20 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-deep-50">{project.name}</div>
                    <div className="mt-1 text-[11px] text-deep-400">Owner: {project.owner?.full_name || project.owner?.email || 'Unassigned'} · {project.archived_at ? 'Archived' : project.status || 'active'}</div>
                    <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-deep-400">
                      <span className="rounded bg-surface px-2 py-1">Course: {project.courseName || 'Not assigned'}</span>
                      <span className="rounded bg-surface px-2 py-1">Type: {project.project_type === 'individual' ? 'Individual Project' : 'Group Project'}</span>
                      <span className="rounded bg-surface px-2 py-1">Year: {project.yearLevel || 'No year'}</span>
                      <span className="rounded bg-surface px-2 py-1">Section: {project.sectionName || 'No section'}</span>
                    </div>
                  </div>
                  <Link to={`/projects/${project.id}`} className="btn btn-ghost px-3 py-2 text-xs">Open Workspace</Link>
                </div>
                {project.description && <p className="mt-3 line-clamp-2 text-xs text-deep-300">{project.description}</p>}
                <div className="mt-4 h-2 rounded-full bg-surface">
                  <div className="h-2 rounded-full bg-accent" style={{ width: `${progress}%` }} />
                </div>
                <div className="mt-2 text-[11px] font-medium text-deep-400">{progress}% complete · Next due: {formatDate(project.nextDueDate)}</div>
                <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                  <div className="rounded-lg bg-surface px-3 py-2"><Users className="mb-1 h-3.5 w-3.5 text-emerald" />{project.members} members</div>
                  <div className="rounded-lg bg-surface px-3 py-2"><Clock className="mb-1 h-3.5 w-3.5 text-amber" />{project.tasks} tasks</div>
                  <div className="rounded-lg bg-surface px-3 py-2"><MessageSquare className="mb-1 h-3.5 w-3.5 text-accent" />{project.comments} comments</div>
                  <div className="rounded-lg bg-surface px-3 py-2"><Activity className="mb-1 h-3.5 w-3.5 text-rose" />{project.activity} updates</div>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </div>
  )
}
