import '../features/tasks/task-overviews.css'
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh'
import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { format, parseISO } from 'date-fns'
import { Calendar, Briefcase } from 'lucide-react'
import useAuth from '../hooks/useAuth'
import { useOfflineResource } from '../hooks/useOfflineResource'
import useOnlineStatus from '../hooks/useOnlineStatus'
import TabTransition from '../components/TabTransition'
import { getProfiles } from '../lib/profilePii'
import { Card } from '../components/base/card/card'
import { Pill } from '../components/base/badges/pill'
import { AvatarStack } from '../components/base/avatar/avatar-stack'
import { ProgressBar } from '../components/base/progress-bar/progress-bar'
import { Button } from '../components/base/buttons/button'
import { SegmentedControl } from '../components/application/tabs/segmented-control'
import { CardSkeleton } from '../components/Skeleton'
import { deriveProjectStatus } from '../features/projects/projectStatus'
import { useProjectHealthClock } from '../features/projects/useProjectHealthClock'

type CourseSectionRef = {
  id: string
  name: string
  code: string | null
  year_level: string | null
  section: string | null
}

type ProjectRow = {
  submission_state?: 'in_progress' | 'submitted'
  due_date: string | null
  id: string
  name: string
  description: string | null
  status: string | null
  archived_at: string | null
  project_type: string | null
  section_id: string | null
  course_sections: CourseSectionRef | CourseSectionRef[] | null
}

type ProjectTaskAggRow = {
  project_id: string
  status: string | null
  due_date: string | null
}

type ProjectMemberAggRow = {
  project_id: string
  user_id: string
  role: string | null
}

type ProjectMemberSummary = {
  initials: string
  avatarUrl?: string | null
  name: string
}

type ProjectSummary = {
  submissionState: 'in_progress' | 'submitted'
  dueDate: string | null
  tasks: ProjectTaskAggRow[]
  id: string
  name: string
  description: string | null
  status: string | null
  archivedAt: string | null
  projectType: 'individual' | 'group'
  courseLabel: string | null
  yearLabel: string | null
  sectionLabel: string | null
  progress: number
  taskCount: number
  completedCount: number
  members: ProjectMemberSummary[]
  nextDueDate: string | null
}

function singleCourse(course: CourseSectionRef | CourseSectionRef[] | null) {
  return Array.isArray(course) ? course[0] ?? null : course
}

function formatCourseName(course: CourseSectionRef) {
  return course.code ? `${course.code} - ${course.name}` : course.name
}

function initialsOf(name: string) {
  return name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'PM'
}


function buildProjectSummary(
  row: ProjectRow,
  tasks: ProjectTaskAggRow[],
  members: ProjectMemberAggRow[],
  profilesById: Map<string, { full_name: string | null; email: string | null; avatar_url?: string | null }>,
): ProjectSummary {
  const course = singleCourse(row.course_sections)
  const completedCount = tasks.filter((t) => t.status === 'completed').length
  const progress = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0
  const nextDueDate = tasks
    .filter((t) => t.status !== 'completed' && t.due_date)
    .map((t) => t.due_date as string)
    .sort()[0] ?? null

  return {
    dueDate: row.due_date,
    submissionState: row.submission_state ?? 'in_progress',
    tasks,
    id: row.id,
    name: row.name,
    description: row.description,
    status: row.status,
    archivedAt: row.archived_at,
    projectType: row.project_type === 'individual' ? 'individual' : 'group',
    courseLabel: course ? formatCourseName(course) : null,
    yearLabel: course?.year_level ?? null,
    sectionLabel: course?.section ?? null,
    progress,
    taskCount: tasks.length,
    completedCount,
    members: members.map((member) => {
      const profile = profilesById.get(member.user_id)
      const name = profile?.full_name || profile?.email || 'Member'
      return { initials: initialsOf(name), name, avatarUrl: profile?.avatar_url ?? null }
    }),
    nextDueDate,
  }
}

/** Clamp long text to two lines — no Bootstrap utility for this, so it's a small shared inline style. */
const clamp2: React.CSSProperties = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }

const HEALTH_SUBSCRIPTIONS = [{ table: "projects" }, { table: "tasks" }]

function ProjectList({ user }: { user: ReturnType<typeof useAuth>['user'] }) {
  const healthNow = useProjectHealthClock()
  const isOnline = useOnlineStatus()
  const [projectView, setProjectView] = useState<'active' | 'archived'>('active')

  const loadProjects = useCallback(async () => {
    const { data, error } = await supabase
      .from('projects')
      .select('id, name, description, status, due_date, archived_at, project_type, section_id, submission_state, course_sections(id, name, code, year_level, section)')
      .order('created_at', { ascending: true })

    if (error) throw error
    const rows = (data ?? []) as ProjectRow[]
    const ids = rows.map(row => row.id)

    const [tasksResult, membersResult] = await Promise.all([
      ids.length
        ? supabase.from('tasks').select('project_id, status, due_date').in('project_id', ids)
        : Promise.resolve({ data: [] as ProjectTaskAggRow[], error: null }),
      ids.length
        ? supabase.from('project_members').select('project_id, user_id, role').in('project_id', ids)
        : Promise.resolve({ data: [] as ProjectMemberAggRow[], error: null }),
    ])

    if (tasksResult.error || membersResult.error) throw tasksResult.error ?? membersResult.error
    const taskRows = (tasksResult.data ?? []) as ProjectTaskAggRow[]
    const memberRows = (membersResult.data ?? []) as ProjectMemberAggRow[]
    const profilesById = await getProfiles(memberRows.map(member => member.user_id))

    const tasksByProject = new Map<string, ProjectTaskAggRow[]>()
    for (const task of taskRows) tasksByProject.set(task.project_id, [...(tasksByProject.get(task.project_id) ?? []), task])

    const membersByProject = new Map<string, ProjectMemberAggRow[]>()
    for (const member of memberRows) membersByProject.set(member.project_id, [...(membersByProject.get(member.project_id) ?? []), member])

    return rows.map(row => buildProjectSummary(row, tasksByProject.get(row.id) ?? [], membersByProject.get(row.id) ?? [], profilesById))
  }, [])

  const resource = useOfflineResource({ accountId: user?.id, resourceKey: `project-overviews:${user?.role}`, load: loadProjects, canLoadFresh: () => isOnline })
  const projects = resource.data ?? []
  const loading = resource.loading && !resource.data
  const { refresh } = resource
  useEffect(() => {
    const reconnect = () => { void refresh() }
    window.addEventListener('online', reconnect)
    return () => window.removeEventListener('online', reconnect)
  }, [refresh])

  useRealtimeRefresh({ channelName: user?.id ? `project-list-health:${user.id}` : null, subscriptions: HEALTH_SUBSCRIPTIONS, onRefresh: async () => { await refresh() } })

  const visibleProjects = projects.filter(project => projectView === 'archived' ? Boolean(project.archivedAt) : !project.archivedAt)

  return (
    <div data-ds-ui="" className="ds-project-overviews" data-tour-target="project-list">
      {/* Header */}
      <div className="tw:flex tw:flex-col tw:sm:flex-row tw:items-start tw:sm:items-center tw:justify-between tw:gap-4 tw:mb-6">
        <div className="tw:flex tw:items-center tw:gap-4">
          <div className={`tw:flex tw:items-center tw:justify-center tw:rounded-lg tw:shadow-sm tw:bg-secondary tw:text-primary`} style={{ width: 40, height: 40 }}>
            <Briefcase style={{ width: 20, height: 20 }} />
          </div>
          <div>
            <h2 className="tw:text-xl tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>Collaborative Projects</h2>
            <p className="tw:mb-0" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>Real-time team task tracking & milestone management</p>
          </div>
        </div>
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
          <SegmentedControl
            options={[{ id: 'active', label: 'Active' }, { id: 'archived', label: 'Archived' }]}
            value={projectView}
            onChange={(id) => setProjectView(id as 'active' | 'archived')}
          />
        </div>
      </div>

      {(resource.error || (!resource.loading && resource.data === undefined)) && <div role="alert" className="tw:mb-4 tw:flex tw:flex-wrap tw:items-center tw:gap-3 tw:rounded-lg tw:bg-warning tw:p-4 tw:text-warning-foreground"><span className="tw:min-w-0 tw:flex-1">Project list unavailable. {resource.data ? 'Showing last saved projects.' : 'Reconnect and try again.'}</span><Button color="secondary" onClick={() => void refresh()}>Retry</Button></div>}

      {/* Project grid */}
      <TabTransition tabKey={projectView}>
        {loading ? (
          <div className="ds-overview-grid ds-overview-cols-1 ds-overview-md-2 ds-overview-xl-3 ds-overview-gap-4">
            {[0, 1, 2].map(i => <div key={i} className="ds-overview-cell"><CardSkeleton /></div>)}
          </div>
        ) : resource.data === undefined ? null : visibleProjects.length === 0 ? (
          <div className="tw:rounded-lg tw:border tw:border-dashed tw:px-6 tw:py-8 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
            <p className="tw:mb-0 tw:text-sm tw:font-semibold" style={{ color: 'var(--foreground)' }}>No {projectView} projects</p>
            <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
              {projectView === 'active' ? 'Projects from your courses will appear here.' : 'Archived projects will show up here.'}
            </p>
          </div>
        ) : (
          <div className="ds-overview-grid ds-overview-cols-1 ds-overview-md-2 ds-overview-xl-3 ds-overview-gap-4">
            {visibleProjects.map((project) => {
              const statusInfo = deriveProjectStatus({ status: project.status, archivedAt: project.archivedAt, submissionState: project.submissionState, dueDate: project.dueDate, tasks: project.tasks }, healthNow)
              return (
                <div className="ds-overview-cell tw:flex" key={project.id}>
                  <Card className="tw:flex tw:h-full tw:w-full tw:flex-col">
                    <div className="tw:flex tw:items-start tw:justify-between tw:gap-4">
                      <div style={{ minWidth: 0 }}>
                        <h3 className="tw:truncate tw:font-semibold tw:mb-0" style={{ fontSize: '1.125rem', color: 'var(--foreground)' }}>{project.name}</h3>
                        {project.description && <p className="tw:mt-1 tw:mb-0" style={{ ...clamp2, fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>{project.description}</p>}
                      </div>
                      <Pill color={statusInfo.color} title={statusInfo.reason} size="sm" uppercase dot>{statusInfo.label}</Pill>
                    </div>

                    <div className="tw:mt-4 tw:flex tw:flex-wrap tw:gap-2">
                      <Pill color={project.projectType === 'individual' ? 'purple' : 'coral'} size="sm">
                        {project.projectType === 'individual' ? 'Individual' : 'Group'}
                      </Pill>
                      {project.courseLabel && <Pill color="gold" size="sm" className="tw:max-w-full tw:whitespace-normal tw:[overflow-wrap:anywhere]">{project.courseLabel}</Pill>}
                      {project.archivedAt && <Pill color="neutral" size="sm">Archived</Pill>}
                    </div>

                    <div className="tw:mt-4">
                      <ProgressBar value={project.progress} color={statusInfo.color === 'neutral' ? 'info' : statusInfo.color} showValue label="Completion" />
                    </div>

                    <div className="tw:mt-4 ds-overview-grid ds-overview-cols-3 ds-overview-gap-2 tw:text-center">
                      <div className="ds-overview-cell">
                        <div className="tw:text-sm tw:font-semibold" style={{ color: 'var(--foreground)' }}>{project.taskCount}</div>
                        <div className="tw:uppercase" style={{ fontSize: '.875rem', letterSpacing: '.04em', color: 'var(--muted-foreground)' }}>Tasks</div>
                      </div>
                      <div className="ds-overview-cell">
                        <div className="tw:text-sm tw:font-semibold" style={{ color: 'var(--foreground)' }}>{project.completedCount}</div>
                        <div className="tw:uppercase" style={{ fontSize: '.875rem', letterSpacing: '.04em', color: 'var(--muted-foreground)' }}>Done</div>
                      </div>
                      <div className="ds-overview-cell">
                        <div className="tw:text-sm tw:font-semibold" style={{ color: 'var(--foreground)' }}>{project.members.length}</div>
                        <div className="tw:uppercase" style={{ fontSize: '.875rem', letterSpacing: '.04em', color: 'var(--muted-foreground)' }}>{project.projectType === 'individual' ? 'Owner' : 'Members'}</div>
                      </div>
                    </div>

                    <div className="tw:mt-4 tw:flex tw:grow align-items-end tw:justify-between tw:gap-4">
                      {project.members.length > 0 ? (
                        <AvatarStack members={project.members.map(member => ({ initials: member.initials, alt: member.name, src: member.avatarUrl ?? undefined }))} size="sm" max={4} />
                      ) : (
                        <span style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>No members yet</span>
                      )}
                      {project.nextDueDate && (
                        <span className="tw:flex tw:items-center tw:gap-1 tw:whitespace-nowrap" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
                          <Calendar style={{ width: 12, height: 12 }} />
                          Due {format(parseISO(project.nextDueDate), 'MMM d')}
                        </span>
                      )}
                    </div>

                    <Button
                      href={`/projects/${project.id}`}
                      color="primary"
                      size="sm"
                      className="tw:mt-6 tw:w-full"
                    >
                      Open Workspace
                    </Button>
                  </Card>
                </div>
              )
            })}
          </div>
        )}
      </TabTransition>
    </div>
  )
}

export default function Projects() {
  const { user } = useAuth()
  return <ProjectList key={user?.id ?? 'signed-out'} user={user} />
}
