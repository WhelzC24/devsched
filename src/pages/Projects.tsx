import { insertCreatedRecord } from '../lib/createRecord'
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh'
import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { format, parseISO } from 'date-fns'
import { Plus, Calendar, Briefcase, X } from 'lucide-react'
import { toast } from 'sonner'
import useAuth from '../hooks/useAuth'
import { useCreationNavigation } from '../hooks/useCreationNavigation'
import useOnlineStatus from '../hooks/useOnlineStatus'
import TabTransition from '../components/TabTransition'
import { getProfiles } from '../lib/profilePii'
import { Card } from '../components/base/card/card'
import { Pill } from '../components/base/badges/pill'
import { AvatarStack } from '../components/base/avatar/avatar-stack'
import { ProgressBar } from '../components/base/progress-bar/progress-bar'
import { Button } from '../components/base/buttons/button'
import { Input } from '../components/base/input/input'
import { Select, SelectItem } from '../components/base/select/select'
import { SegmentedControl } from '../components/application/tabs/segmented-control'
import { ROLE_ACCENT, type Role } from '../components/navConfig'
import { Modal } from '../components/base/modal/modal'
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

type CourseOption = {
  id: string
  label: string
}

type EnrollmentCourseOptionRow = {
  course_sections: CourseSectionRef | CourseSectionRef[] | null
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

function formatCourseOption(course: CourseSectionRef) {
  return [formatCourseName(course), course.year_level ? `Year: ${course.year_level}` : null, course.section ? `Section: ${course.section}` : null].filter(Boolean).join(' | ')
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

export default function Projects() {
  const healthNow = useProjectHealthClock()
  const { user } = useAuth()
  const creationNavigation = useCreationNavigation({ accountId: user?.id, scopeKey: `projects:${user?.role}` })
  const isOnline = useOnlineStatus()
  const [projectView, setProjectView] = useState<'active' | 'archived'>('active')
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [loading, setLoading] = useState(true)

  const [showNewProject, setShowNewProject] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const [newProjectSectionId, setNewProjectSectionId] = useState('')
  const [newProjectType, setNewProjectType] = useState<'individual' | 'group'>('group')
  const [creatingProject, setCreatingProject] = useState(false)
  const [courseOptions, setCourseOptions] = useState<CourseOption[]>([])
  const newProjectNameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (showNewProject) newProjectNameRef.current?.focus()
  }, [showNewProject])

  useEffect(() => {
    async function fetchCourseOptions() {
      if (!user) return

      if (user.role === 'student') {
        const { data } = await supabase
          .from('enrollments')
          .select('course_sections(id, name, code, year_level, section)')
          .eq('student_id', user.id)

        setCourseOptions(((data ?? []) as unknown as EnrollmentCourseOptionRow[])
          .map(enrollment => singleCourse(enrollment.course_sections))
          .filter((course): course is CourseSectionRef => Boolean(course))
          .map(course => ({ id: course.id, label: formatCourseOption(course) })))
        return
      }

      let query = supabase
        .from('course_sections')
        .select('id, name, code, year_level, section')
        .order('name', { ascending: true })

      if (user.role === 'instructor') query = query.eq('instructor_id', user.id)

      const { data } = await query
      setCourseOptions(((data ?? []) as CourseSectionRef[]).map(course => ({ id: course.id, label: formatCourseOption(course) })))
    }

    void Promise.resolve().then(fetchCourseOptions)
  }, [user])

  const loadProjects = useCallback(async () => {
    const { data } = await supabase
      .from('projects')
      .select('id, name, description, status, due_date, archived_at, project_type, section_id, submission_state, course_sections(id, name, code, year_level, section)')
      .order('created_at', { ascending: true })

    const rows = (data ?? []) as ProjectRow[]
    const ids = rows.map(row => row.id)

    const [tasksResult, membersResult] = await Promise.all([
      ids.length
        ? supabase.from('tasks').select('project_id, status, due_date').in('project_id', ids)
        : Promise.resolve({ data: [] as ProjectTaskAggRow[] }),
      ids.length
        ? supabase.from('project_members').select('project_id, user_id, role').in('project_id', ids)
        : Promise.resolve({ data: [] as ProjectMemberAggRow[] }),
    ])

    const taskRows = (tasksResult.data ?? []) as ProjectTaskAggRow[]
    const memberRows = (membersResult.data ?? []) as ProjectMemberAggRow[]
    const profilesById = await getProfiles(memberRows.map(member => member.user_id))

    const tasksByProject = new Map<string, ProjectTaskAggRow[]>()
    for (const task of taskRows) tasksByProject.set(task.project_id, [...(tasksByProject.get(task.project_id) ?? []), task])

    const membersByProject = new Map<string, ProjectMemberAggRow[]>()
    for (const member of memberRows) membersByProject.set(member.project_id, [...(membersByProject.get(member.project_id) ?? []), member])

    setProjects(rows.map(row => buildProjectSummary(row, tasksByProject.get(row.id) ?? [], membersByProject.get(row.id) ?? [], profilesById)))
    setLoading(false)
  }, [])

  useEffect(() => {
    void Promise.resolve().then(loadProjects)
  }, [loadProjects])

  useRealtimeRefresh({ channelName: "project-list-health", subscriptions: HEALTH_SUBSCRIPTIONS, onRefresh: loadProjects })

  const visibleProjects = projects.filter(project => projectView === 'archived' ? Boolean(project.archivedAt) : !project.archivedAt)
  const roleAccent = ROLE_ACCENT[(user?.role as Role) ?? 'student']

  async function createProject() {
    if (!isOnline) { toast.error('Requires an internet connection to create a project.'); return }
    if (!newProjectName.trim() || !user?.id) return
    const context = creationNavigation.begin(JSON.stringify(['projects', [newProjectName.trim(), newProjectSectionId, newProjectType]]))
    const id = context.ids[0]
    setCreatingProject(true)
    try {
      // Keep INSERT separate from SELECT: new personal project RLS visibility is established after the write.
      await insertCreatedRecord('projects', { id, name: newProjectName.trim(), created_by: user.id, section_id: newProjectSectionId || null, project_type: newProjectType })

      toast.success('Project created')
      setShowNewProject(false)
      setNewProjectName('')
      setNewProjectSectionId('')
      setNewProjectType('group')
      creationNavigation.reveal(context, { id, href: `/projects/${id}`, elementId: `project-${id}`, label: 'Project' })
    } catch (error) {
      toast.error('Failed to create project', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally { setCreatingProject(false) }
  }

  return (
    <div data-tour-target="project-list">
      {/* Header */}
      <div className="d-flex flex-column flex-sm-row align-items-start align-items-sm-center justify-content-between gap-3 mb-4">
        <div className="d-flex align-items-center gap-3">
          <div className={`d-flex align-items-center justify-content-center rounded-3 shadow-sm ${roleAccent.solidBg} ${roleAccent.solidFg}`} style={{ width: 40, height: 40 }}>
            <Briefcase style={{ width: 20, height: 20 }} />
          </div>
          <div>
            <h2 className="fs-5 fw-bold mb-0" style={{ color: 'var(--color-deep-50)' }}>Collaborative Projects</h2>
            <p className="mb-0" style={{ fontSize: '0.6875rem', color: 'var(--color-deep-300)' }}>Real-time team task tracking & milestone management</p>
          </div>
        </div>
        <div className="d-flex align-items-center gap-2">
          <SegmentedControl
            options={[{ id: 'active', label: 'Active' }, { id: 'archived', label: 'Archived' }]}
            value={projectView}
            onChange={(id) => setProjectView(id as 'active' | 'archived')}
          />
          <Button color="primary" size="sm" iconLeading={Plus} onClick={() => setShowNewProject(true)} isDisabled={!isOnline} title={!isOnline ? 'Requires an internet connection to create a project.' : undefined}>
            New Project
          </Button>
        </div>
      </div>

      {!isOnline && <p className="mb-4 small text-secondary" role="status">Project creation requires an internet connection.</p>}

      {/* Project grid */}
      <TabTransition tabKey={projectView}>
        {loading ? (
          <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-4">
            {[0, 1, 2].map(i => <div key={i} className="col"><CardSkeleton /></div>)}
          </div>
        ) : visibleProjects.length === 0 ? (
          <div className="rounded-3 border border-dashed px-4 py-5 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
            <p className="mb-0 small fw-semibold" style={{ color: 'var(--color-deep-200)' }}>No {projectView} projects</p>
            <p className="mt-1 mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}>
              {projectView === 'active' ? 'Start a new project to track tasks and milestones with your team.' : 'Archived projects will show up here.'}
            </p>
          </div>
        ) : (
          <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-4">
            {visibleProjects.map((project) => {
              const statusInfo = deriveProjectStatus({ status: project.status, archivedAt: project.archivedAt, submissionState: project.submissionState, dueDate: project.dueDate, tasks: project.tasks }, healthNow)
              return (
                <div className="col d-flex" key={project.id}>
                  <Card className="d-flex h-100 w-100 flex-column">
                    <div className="d-flex align-items-start justify-content-between gap-3">
                      <div style={{ minWidth: 0 }}>
                        <h3 className="text-truncate fw-bold mb-0" style={{ fontSize: '1rem', color: 'var(--color-deep-50)' }}>{project.name}</h3>
                        {project.description && <p className="mt-1 mb-0" style={{ ...clamp2, fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>{project.description}</p>}
                      </div>
                      <Pill color={statusInfo.color} title={statusInfo.reason} size="sm" uppercase dot>{statusInfo.label}</Pill>
                    </div>

                    <div className="mt-3 d-flex flex-wrap gap-2">
                      <Pill color={project.projectType === 'individual' ? 'purple' : 'coral'} size="sm">
                        {project.projectType === 'individual' ? 'Individual' : 'Group'}
                      </Pill>
                      {project.courseLabel && <Pill color="gold" size="sm">{project.courseLabel}</Pill>}
                      {project.archivedAt && <Pill color="neutral" size="sm">Archived</Pill>}
                    </div>

                    <div className="mt-3">
                      <ProgressBar value={project.progress} color={statusInfo.color === 'neutral' ? 'info' : statusInfo.color} showValue label="Completion" />
                    </div>

                    <div className="mt-3 row row-cols-3 g-2 text-center">
                      <div className="col">
                        <div className="small fw-bold" style={{ color: 'var(--color-deep-50)' }}>{project.taskCount}</div>
                        <div className="text-uppercase" style={{ fontSize: 'var(--text-2xs)', letterSpacing: 'var(--tracking-label)', color: 'var(--color-deep-400)' }}>Tasks</div>
                      </div>
                      <div className="col">
                        <div className="small fw-bold" style={{ color: 'var(--color-deep-50)' }}>{project.completedCount}</div>
                        <div className="text-uppercase" style={{ fontSize: 'var(--text-2xs)', letterSpacing: 'var(--tracking-label)', color: 'var(--color-deep-400)' }}>Done</div>
                      </div>
                      <div className="col">
                        <div className="small fw-bold" style={{ color: 'var(--color-deep-50)' }}>{project.members.length}</div>
                        <div className="text-uppercase" style={{ fontSize: 'var(--text-2xs)', letterSpacing: 'var(--tracking-label)', color: 'var(--color-deep-400)' }}>{project.projectType === 'individual' ? 'Owner' : 'Members'}</div>
                      </div>
                    </div>

                    <div className="mt-3 d-flex flex-grow-1 align-items-end justify-content-between gap-3">
                      {project.members.length > 0 ? (
                        <AvatarStack members={project.members.map(member => ({ initials: member.initials, alt: member.name, src: member.avatarUrl ?? undefined }))} size="sm" max={4} />
                      ) : (
                        <span style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>No members yet</span>
                      )}
                      {project.nextDueDate && (
                        <span className="d-flex align-items-center gap-1 text-nowrap" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>
                          <Calendar style={{ width: 12, height: 12 }} />
                          Due {format(parseISO(project.nextDueDate), 'MMM d')}
                        </span>
                      )}
                    </div>

                    <Button
                      href={`/projects/${project.id}`}
                      color="primary"
                      size="sm"
                      className="mt-4 w-100"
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

      {/* New Project Modal */}
      <Modal isOpen={showNewProject} onClose={() => setShowNewProject(false)} maxWidth={448} ariaLabelledBy="new-project-modal-title">
        <div className="d-flex align-items-center justify-content-between mb-4">
          <h2 id="new-project-modal-title" className="fs-5 fw-semibold mb-0" style={{ color: 'var(--color-deep-50)' }}>New Project</h2>
          <button onClick={() => setShowNewProject(false)} className="btn btn-link rounded-3 p-2" style={{ color: 'var(--color-deep-400)' }} aria-label="Close">
            <X style={{ width: 20, height: 20 }} />
          </button>
        </div>
        <div className="d-flex flex-column gap-3">
          <Input
            label="Project Name"
            isRequired
            placeholder="e.g. Thesis Project"
            value={newProjectName}
            onChange={(e) => setNewProjectName(e.target.value)}
            ref={newProjectNameRef}
          />
          <Select
            label="Course (optional)"
            value={newProjectSectionId}
            onChange={(e) => setNewProjectSectionId(e.target.value)}
            hint={courseOptions.length === 0
              ? 'You are not in a course section yet, so this will be a personal project.'
              : 'Link this to a course so your instructor can see it, or leave it as a personal project.'}
          >
            <option value="">No course — personal project</option>
            {courseOptions.map(course => <SelectItem key={course.id} id={course.id} label={course.label} />)}
          </Select>
          <Select
            label="Project Type"
            isRequired
            value={newProjectType}
            onChange={(e) => setNewProjectType(e.target.value as 'individual' | 'group')}
            hint="Individual projects show you as Owner. Group projects use Group Leader and members."
          >
            <SelectItem id="individual" label="Individual Project" />
            <SelectItem id="group" label="Group Project" />
          </Select>
          <div className="d-flex align-items-center justify-content-end gap-2 pt-2">
            <Button color="secondary" size="sm" onClick={() => setShowNewProject(false)}>Cancel</Button>
            <Button
              color="primary"
              size="sm"
              onClick={createProject}
              isDisabled={!isOnline || creatingProject || !newProjectName.trim()}
              title={!isOnline ? 'Requires an internet connection to create a project.' : undefined}
              isLoading={creatingProject}
            >
              {creatingProject ? 'Creating...' : 'Create Project'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
