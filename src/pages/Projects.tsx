import { useState, useEffect, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { format, parseISO } from 'date-fns'
import { Plus, Calendar, Briefcase, X } from 'lucide-react'
import { toast } from 'sonner'
import useAuth from '../hooks/useAuth'
import TabTransition from '../components/TabTransition'
import { getProfiles } from '../lib/profilePii'
import { Card } from '../components/base/card/card'
import { Pill, type PillColor } from '../components/base/badges/pill'
import { AvatarStack } from '../components/base/avatar/avatar-stack'
import { ProgressBar } from '../components/base/progress-bar/progress-bar'
import { Button } from '../components/base/buttons/button'
import { Input } from '../components/base/input/input'
import { Select, SelectItem } from '../components/base/select/select'
import { SegmentedControl } from '../components/application/tabs/segmented-control'
import { ROLE_ACCENT, type Role } from '../components/navConfig'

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
  name: string
}

type ProjectSummary = {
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

/** On Track / At Risk / Delayed, matching the derivation instructors see on the Group Projects overview. */
function deriveProjectStatus(status: string | null, progress: number, taskCount: number): { label: string; color: Extract<PillColor, 'success' | 'warning' | 'error'> } {
  if (status === 'delayed' || (taskCount > 0 && progress < 30)) return { label: 'Delayed', color: 'error' }
  if (status === 'at_risk' || (taskCount > 0 && progress >= 30 && progress < 50)) return { label: 'At Risk', color: 'warning' }
  return { label: 'On Track', color: 'success' }
}

function buildProjectSummary(
  row: ProjectRow,
  tasks: ProjectTaskAggRow[],
  members: ProjectMemberAggRow[],
  profilesById: Map<string, { full_name: string | null; email: string | null }>,
): ProjectSummary {
  const course = singleCourse(row.course_sections)
  const completedCount = tasks.filter((t) => t.status === 'completed').length
  const progress = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0
  const nextDueDate = tasks
    .filter((t) => t.status !== 'completed' && t.due_date)
    .map((t) => t.due_date as string)
    .sort()[0] ?? null

  return {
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
      return { initials: initialsOf(name), name }
    }),
    nextDueDate,
  }
}

export default function Projects() {
  const { user } = useAuth()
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
      .select('id, name, description, status, archived_at, project_type, section_id, course_sections(id, name, code, year_level, section)')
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

  const visibleProjects = projects.filter(project => projectView === 'archived' ? Boolean(project.archivedAt) : !project.archivedAt)
  const roleAccent = ROLE_ACCENT[(user?.role as Role) ?? 'student']

  async function createProject() {
    if (!newProjectName.trim() || !newProjectSectionId) return
    setCreatingProject(true)
    const { error } = await supabase
      .from('projects')
      .insert({
        name: newProjectName.trim(),
        created_by: user?.id,
        section_id: newProjectSectionId,
        project_type: newProjectType,
      })
      .select('id')
      .single()
    if (error) {
      toast.error('Failed to create project', { description: error.message })
    } else {
      toast.success('Project created', { description: newProjectName.trim() })
      setShowNewProject(false)
      setNewProjectName('')
      setNewProjectSectionId('')
      setNewProjectType('group')
      await loadProjects()
    }
    setCreatingProject(false)
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className={`flex h-10 w-10 items-center justify-center rounded-lg shadow-sm ${roleAccent.solidBg} ${roleAccent.solidFg}`}>
            <Briefcase className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-deep-50">Collaborative Projects</h2>
            <p className="text-[11px] text-deep-300">Real-time team task tracking & milestone management</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <SegmentedControl
            options={[{ id: 'active', label: 'Active' }, { id: 'archived', label: 'Archived' }]}
            selectedKeys={new Set([projectView])}
            onSelectionChange={(keys) => {
              const [next] = Array.from(keys)
              if (next) setProjectView(next as 'active' | 'archived')
            }}
          />
          <Button color="primary" size="sm" iconLeading={Plus} onClick={() => setShowNewProject(true)}>
            New Project
          </Button>
        </div>
      </div>

      {/* Project grid */}
      <TabTransition tabKey={projectView}>
        {loading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map(i => <div key={i} className="h-64 animate-pulse rounded-lg bg-surface-warm/60" />)}
          </div>
        ) : visibleProjects.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border-warm bg-surface px-8 py-12 text-center">
            <p className="text-sm font-semibold text-deep-200">No {projectView} projects</p>
            <p className="mt-1 text-xs text-deep-400">
              {projectView === 'active' ? 'Start a new project to track tasks and milestones with your team.' : 'Archived projects will show up here.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visibleProjects.map((project) => {
              const statusInfo = deriveProjectStatus(project.status, project.progress, project.taskCount)
              return (
                <Card key={project.id} className="flex flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold text-deep-50">{project.name}</h3>
                      {project.description && <p className="mt-1 line-clamp-2 text-xs text-deep-300">{project.description}</p>}
                    </div>
                    <Pill color={statusInfo.color} size="sm" uppercase dot>{statusInfo.label}</Pill>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Pill color={project.projectType === 'individual' ? 'purple' : 'coral'} size="sm">
                      {project.projectType === 'individual' ? 'Individual' : 'Group'}
                    </Pill>
                    {project.courseLabel && <Pill color="gold" size="sm">{project.courseLabel}</Pill>}
                    {project.archivedAt && <Pill color="neutral" size="sm">Archived</Pill>}
                  </div>

                  <div className="mt-4">
                    <ProgressBar value={project.progress} color={statusInfo.color} showValue label="Completion" />
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div>
                      <div className="text-sm font-bold text-deep-50">{project.taskCount}</div>
                      <div className="text-[10px] uppercase tracking-wide text-deep-400">Tasks</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-deep-50">{project.completedCount}</div>
                      <div className="text-[10px] uppercase tracking-wide text-deep-400">Done</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-deep-50">{project.members.length}</div>
                      <div className="text-[10px] uppercase tracking-wide text-deep-400">{project.projectType === 'individual' ? 'Owner' : 'Members'}</div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-1 items-end justify-between gap-3">
                    {project.members.length > 0 ? (
                      <AvatarStack members={project.members.map(member => ({ initials: member.initials, alt: member.name }))} size="sm" max={4} />
                    ) : (
                      <span className="text-[11px] text-deep-400">No members yet</span>
                    )}
                    {project.nextDueDate && (
                      <span className="flex items-center gap-1 text-[11px] text-deep-400">
                        <Calendar className="h-3 w-3" />
                        Due {format(parseISO(project.nextDueDate), 'MMM d')}
                      </span>
                    )}
                  </div>

                  <Link
                    to={`/projects/${project.id}`}
                    className="mt-4 inline-flex w-full items-center justify-center gap-1 rounded-md border border-accent/30 bg-accent/8 px-3.5 py-2.5 text-sm font-semibold text-accent-dark transition-colors hover:bg-accent/15"
                  >
                    Open Workspace
                  </Link>
                </Card>
              )
            })}
          </div>
        )}
      </TabTransition>

      {/* New Project Modal */}
      {showNewProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => setShowNewProject(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setShowNewProject(false)
            }
          }}
          role="button"
          tabIndex={0}
          aria-label="Close new project dialog"
        >
          {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- purely stops the card's click from bubbling to the backdrop's close handler, not an interactive affordance */}
          <div className="w-full max-w-md rounded-xl border border-border-cream bg-surface p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-deep-50">New Project</h2>
              <button onClick={() => setShowNewProject(false)} className="rounded-lg p-1.5 text-deep-400 hover:bg-surface-warm hover:text-deep-200 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4">
              <Input
                label="Project Name"
                isRequired
                placeholder="e.g. Thesis Project"
                value={newProjectName}
                onChange={setNewProjectName}
                ref={newProjectNameRef}
              />
              <Select
                label="Course"
                isRequired
                placeholder="Select course section"
                selectedKey={newProjectSectionId || null}
                onSelectionChange={(key) => setNewProjectSectionId(key ? String(key) : '')}
                hint={courseOptions.length === 0 ? 'Admin must assign you to a course section before creating a course project.' : undefined}
              >
                {courseOptions.map(course => <SelectItem key={course.id} id={course.id} label={course.label} />)}
              </Select>
              <Select
                label="Project Type"
                isRequired
                selectedKey={newProjectType}
                onSelectionChange={(key) => setNewProjectType(key as 'individual' | 'group')}
                hint="Individual projects show you as Owner. Group projects use Group Leader and members."
              >
                <SelectItem id="individual" label="Individual Project" />
                <SelectItem id="group" label="Group Project" />
              </Select>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button color="secondary" size="sm" onClick={() => setShowNewProject(false)}>Cancel</Button>
                <Button
                  color="primary"
                  size="sm"
                  onClick={createProject}
                  isDisabled={creatingProject || !newProjectName.trim() || !newProjectSectionId}
                  isLoading={creatingProject}
                >
                  {creatingProject ? 'Creating...' : 'Create Project'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
