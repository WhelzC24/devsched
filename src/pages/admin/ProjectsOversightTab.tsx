import '@/styles/role-pages.css'
import { Button as UiButton } from '@/components/ui/button'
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
    { icon: Briefcase, value: totals.projects, label: 'Projects', sub: `${totals.archived} archived`, tone: 'tw:text-primary tw:bg-secondary' },
    { icon: Users, value: totals.members, label: 'Members', sub: 'Team seats', tone: 'tw:text-success-foreground tw:bg-success' },
    { icon: BarChart3, value: totals.tasks, label: 'Tasks', sub: 'Board cards', tone: 'tw:text-warning-foreground tw:bg-warning' },
    { icon: CheckCircle2, value: totals.completed, label: 'Done', sub: 'Completed cards', tone: 'tw:text-info-foreground tw:bg-info' },
  ]

  return (
    <div data-ds-ui="" className="tw:flex tw:flex-col tw:gap-6">
      {loadError && <div role="alert" className="tw:rounded-lg tw:p-4 tw:bg-warning tw:text-warning-foreground">{loadError} <UiButton variant="outline" className="tw:text-sm tw:border tw:rounded-md tw:px-3 tw:py-2" onClick={() => void loadProjects()}>Retry</UiButton></div>}
      <div className="tw:grid tw:grid-cols-2 tw:gap-3 tw:md:grid-cols-4">
        {statCards.map(stat => (
          <div key={stat.label} className="tw:min-w-0">
            <Card noPadding className="tw:h-full tw:p-4">
              <div className={`tw:flex tw:items-center tw:justify-center tw:rounded-lg ${stat.tone}`} style={{ width: 36, height: 36 }}>
                <stat.icon size={18} />
              </div>
              <div className="tw:mt-2 tw:text-3xl tw:font-semibold" style={{ color: 'var(--foreground)' }}>{stat.value}</div>
              <div style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>{stat.label}</div>
              <div className="tw:mt-1" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{stat.sub}</div>
            </Card>
          </div>
        ))}
      </div>

      <Card>
        <div className="tw:mb-6">
          <h3 className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>Project Oversight</h3>
          <p className="tw:mt-1 tw:text-sm tw:mb-0" style={{ color: 'var(--muted-foreground)' }}>Administrative visibility into collaborative boards, workload, comments, and activity.</p>
        </div>
        <div className="ds-role-grid ds-role-gap-3">
          {projects.length === 0 ? (
            <div className="ds-role-full">
              <div className="tw:border tw:border-dashed tw:rounded-lg tw:p-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
                <Briefcase size={24} className="tw:block tw:mx-auto tw:mb-2" style={{ color: 'var(--muted-foreground)', opacity: 0.5 }} aria-hidden="true" />
                <p className="tw:mb-0" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>No project boards have been created yet. Students and instructors create them from their own workspaces.</p>
              </div>
            </div>
          ) : projects.map(project => {
            const progress = project.tasks > 0 ? Math.round((project.completedTasks / project.tasks) * 100) : 0
            return (
              <div data-ds-ui="" key={project.id} className="ds-role-xl-half">
              <Card style={{ backgroundColor: 'color-mix(in srgb, var(--muted) 20%, transparent)' }}>
                <div className="tw:flex tw:flex-col tw:items-start tw:justify-between tw:gap-4 tw:sm:flex-row">
                  <div className="tw:min-w-0 tw:flex-1 tw:[overflow-wrap:anywhere]">
                    <div className="tw:text-sm tw:font-semibold" style={{ color: 'var(--foreground)' }}>{project.name}</div>
                    <div className="tw:mt-1" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>Owner: {project.owner?.full_name || project.owner?.email || 'Unassigned'} · {project.archived_at ? 'Archived' : project.status || 'active'}</div>
                    <div className="tw:mt-2 tw:flex tw:flex-wrap tw:gap-2">
                      <Pill color="neutral" size="sm" className="tw:max-w-full tw:whitespace-normal tw:[overflow-wrap:anywhere]">{project.courseName || 'Not assigned'}</Pill>
                      <Pill color={project.project_type === 'individual' ? 'purple' : 'coral'} size="sm">{project.project_type === 'individual' ? 'Individual Project' : 'Group Project'}</Pill>
                      <Pill color="neutral" size="sm">{project.yearLevel || 'No year'}</Pill>
                      <Pill color="neutral" size="sm">{project.sectionName || 'No section'}</Pill>
                    </div>
                  </div>
                  <Button href={`/projects/${project.id}`} color="primary" size="sm" className="tw:shrink-0">
                    Open Workspace
                  </Button>
                </div>
                {project.description && (
                  <p
                    className="tw:mt-4 tw:text-sm tw:mb-0"
                    style={{ color: 'var(--muted-foreground)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                  >
                    {project.description}
                  </p>
                )}
                <div className="tw:mt-6">
                  <ProgressBar value={progress} showValue label={project.deadlineLabel} />
                </div>
                <div className="tw:mt-6 ds-role-grid ds-role-cols-2 ds-role-sm-4 ds-role-gap-2" style={{ fontSize: '.9375rem' }}>
                  <div className="ds-role-cell">
                    <div className="tw:rounded-lg tw:px-4 tw:py-2" style={{ backgroundColor: 'var(--card)' }}>
                      <Users size={14} className="tw:mb-1 tw:text-success-foreground" />
                      <div>{project.members} members</div>
                    </div>
                  </div>
                  <div className="ds-role-cell">
                    <div className="tw:rounded-lg tw:px-4 tw:py-2" style={{ backgroundColor: 'var(--card)' }}>
                      <Clock size={14} className="tw:mb-1 tw:text-warning-foreground" />
                      <div>{project.tasks} tasks</div>
                    </div>
                  </div>
                  <div className="ds-role-cell">
                    <div className="tw:rounded-lg tw:px-4 tw:py-2" style={{ backgroundColor: 'var(--card)' }}>
                      <MessageSquare size={14} className="tw:mb-1 tw:text-primary" />
                      <div>{project.comments} comments</div>
                    </div>
                  </div>
                  <div className="ds-role-cell">
                    <div className="tw:rounded-lg tw:px-4 tw:py-2" style={{ backgroundColor: 'var(--card)' }}>
                      <Activity size={14} className="tw:mb-1 tw:text-destructive" />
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
