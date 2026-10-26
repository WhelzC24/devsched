import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, BarChart3, Briefcase, CheckCircle2, Clock, MessageSquare, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Card } from '@/components/base/card/card'
import { Pill } from '@/components/base/badges/pill'
import { Button } from '@/components/base/buttons/button'
import { ProgressBar } from '@/components/base/progress-bar/progress-bar'
import { DashboardSkeleton } from '@/components/Skeleton'
import { supabase } from '../../lib/supabase'
import { getProfiles } from '../../lib/profilePii'
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh'

const projectSubscriptions = ['projects', 'project_members', 'tasks', 'project_comments', 'project_activity'].map(table => ({ table }))

type Project = {
  submission_state?: 'in_progress' | 'submitted'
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
  deadlineLabel: string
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
  const [loadError, setLoadError] = useState<string | null>(null)

  const loadProjects = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const [projectsResult, membersResult, tasksResult, commentsResult, activityResult] = await Promise.all([
        supabase.from('projects').select('id, name, description, status, due_date, archived_at, project_type, created_by, section_id, submission_state, course_sections(name, code, year_level, section)').order('created_at', { ascending: false }),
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
          .filter(task => task.status !== 'completed' && task.status !== 'cancelled')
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
          deadlineLabel: project.submission_state === 'submitted' ? 'Submitted'
            : projectTasks.length > 0 && projectTasks.every(task => task.status === 'completed' || task.status === 'cancelled')
              ? 'All tasks closed' : project.status === 'cancelled' ? 'Cancelled' : `Next due: ${nextDueDate ? formatDate(nextDueDate) : 'No deadline'}`,
          courseName: formatCourseName(singleSection(project.course_sections)),
          yearLevel: singleSection(project.course_sections)?.year_level ?? null,
          sectionName: singleSection(project.course_sections)?.section ?? null,
        }
      }))
    } catch (error) {
      setLoadError('Project data unavailable. Please retry.')
      toast.error('Project oversight failed to load', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    queueMicrotask(() => { void loadProjects() })
  }, [loadProjects])
  useRealtimeRefresh({ channelName: 'admin-project-oversight', subscriptions: projectSubscriptions, onRefresh: loadProjects })

  const totals = useMemo(() => projects.reduce((acc, project) => ({
    projects: acc.projects + 1,
    archived: acc.archived + (project.archived_at ? 1 : 0),
    members: acc.members + project.members,
    tasks: acc.tasks + project.tasks,
    completed: acc.completed + project.completedTasks,
  }), { projects: 0, archived: 0, members: 0, tasks: 0, completed: 0 }), [projects])

  if (loading && !projects.length) {
    return <DashboardSkeleton />
  }

  const statCards = [
    { icon: Briefcase, value: totals.projects, label: 'Projects', sub: `${totals.archived} archived`, tone: 'text-primary bg-primary-subtle' },
    { icon: Users, value: totals.members, label: 'Members', sub: 'Team seats', tone: 'text-success bg-success-subtle' },
    { icon: BarChart3, value: totals.tasks, label: 'Tasks', sub: 'Board cards', tone: 'text-warning bg-warning-subtle' },
    { icon: CheckCircle2, value: totals.completed, label: 'Done', sub: 'Completed cards', tone: 'text-info-emphasis bg-info-subtle' },
  ]

  return (
    <div className="d-flex flex-column gap-4">
      {loadError && <div role="alert" className="alert alert-warning">{loadError} <button className="btn btn-sm btn-outline-secondary" onClick={() => void loadProjects()}>Retry</button></div>}
      <div className="row g-3">
        {statCards.map(stat => (
          <div key={stat.label} className="col-6 col-lg-3">
            <Card>
              <div className={`d-flex align-items-center justify-content-center rounded-3 ${stat.tone}`} style={{ width: 36, height: 36 }}>
                <stat.icon size={18} />
              </div>
              <div className="mt-3 fs-3 fw-bold" style={{ color: 'var(--color-deep-50)' }}>{stat.value}</div>
              <div style={{ fontSize: '11px', color: 'var(--color-deep-300)' }}>{stat.label}</div>
              <div className="mt-1" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>{stat.sub}</div>
            </Card>
          </div>
        ))}
      </div>

      <Card>
        <div className="mb-4">
          <h3 className="small fw-bold mb-0" style={{ color: 'var(--color-deep-50)' }}>Project Oversight</h3>
          <p className="mt-1 small mb-0" style={{ color: 'var(--color-deep-400)' }}>Administrative visibility into collaborative boards, workload, comments, and activity.</p>
        </div>
        <div className="row g-3">
          {projects.length === 0 ? (
            <div className="col-12">
              <div className="border border-dashed rounded-3 p-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
                <Briefcase size={24} className="d-block mx-auto mb-2" style={{ color: 'var(--color-deep-400)', opacity: 0.5 }} aria-hidden="true" />
                <p className="mb-0" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-400)' }}>No project boards have been created yet. Students and instructors create them from their own workspaces.</p>
              </div>
            </div>
          ) : projects.map(project => {
            const progress = project.tasks > 0 ? Math.round((project.completedTasks / project.tasks) * 100) : 0
            return (
              <div key={project.id} className="col-xl-6">
              <Card style={{ backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 20%, transparent)' }}>
                <div className="d-flex align-items-start justify-content-between gap-3">
                  <div>
                    <div className="small fw-bold" style={{ color: 'var(--color-deep-50)' }}>{project.name}</div>
                    <div className="mt-1" style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>Owner: {project.owner?.full_name || project.owner?.email || 'Unassigned'} · {project.archived_at ? 'Archived' : project.status || 'active'}</div>
                    <div className="mt-2 d-flex flex-wrap gap-2">
                      <Pill color="neutral" size="sm">{project.courseName || 'Not assigned'}</Pill>
                      <Pill color={project.project_type === 'individual' ? 'purple' : 'coral'} size="sm">{project.project_type === 'individual' ? 'Individual Project' : 'Group Project'}</Pill>
                      <Pill color="neutral" size="sm">{project.yearLevel || 'No year'}</Pill>
                      <Pill color="neutral" size="sm">{project.sectionName || 'No section'}</Pill>
                    </div>
                  </div>
                  <Button href={`/projects/${project.id}`} color="primary" size="sm">
                    Open Workspace
                  </Button>
                </div>
                {project.description && (
                  <p
                    className="mt-3 small mb-0"
                    style={{ color: 'var(--color-deep-300)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                  >
                    {project.description}
                  </p>
                )}
                <div className="mt-4">
                  <ProgressBar value={progress} showValue label={project.deadlineLabel} />
                </div>
                <div className="mt-4 row row-cols-2 row-cols-sm-4 g-2" style={{ fontSize: '11px' }}>
                  <div className="col">
                    <div className="rounded-3 px-3 py-2" style={{ backgroundColor: 'var(--color-surface)' }}>
                      <Users size={14} className="mb-1 text-success" />
                      <div>{project.members} members</div>
                    </div>
                  </div>
                  <div className="col">
                    <div className="rounded-3 px-3 py-2" style={{ backgroundColor: 'var(--color-surface)' }}>
                      <Clock size={14} className="mb-1 text-warning" />
                      <div>{project.tasks} tasks</div>
                    </div>
                  </div>
                  <div className="col">
                    <div className="rounded-3 px-3 py-2" style={{ backgroundColor: 'var(--color-surface)' }}>
                      <MessageSquare size={14} className="mb-1 text-primary" />
                      <div>{project.comments} comments</div>
                    </div>
                  </div>
                  <div className="col">
                    <div className="rounded-3 px-3 py-2" style={{ backgroundColor: 'var(--color-surface)' }}>
                      <Activity size={14} className="mb-1 text-danger" />
                      <div>{project.activity} updates</div>
                    </div>
                  </div>
                </div>
              </Card>
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}
