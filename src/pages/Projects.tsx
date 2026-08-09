import { useState, useEffect, useMemo } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { format, parseISO } from 'date-fns'
import { Plus, CheckCircle2, Clock, Calendar, Users, Briefcase, X, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import useAuth from '../hooks/useAuth'
import TabTransition from '../components/TabTransition'
import { getProfiles } from '../lib/profilePii'

interface ProjectTab {
  id: string
  name: string
  description: string | null
  status?: 'active' | 'delayed'
  archivedAt: string | null
  projectType: 'individual' | 'group'
  courseLabel: string | null
  yearLabel: string | null
  sectionLabel: string | null
}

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

type TaskRow = {
  title: string
  status: string | null
  due_date: string | null
  updated_at: string | null
  assigned_to: string | null
}

type ProjectMemberRow = {
  user_id: string
  role: string | null
}

type Milestone = {
  phase: string
  status: 'Completed' | 'In Progress' | 'Not Started'
  date: string
  dueDate: string | null
  progress: number
  color: string
  tag: 'Done' | 'On Track' | 'Upcoming'
  tagColor: string
}

type TeamMember = {
  initials: string
  name: string
  role: string
  color: string
}

type SprintTask = {
  title: string
  status: string | null
  assignee: string
  due?: string
  completed?: string
  color: string
}

type ActivityItem = {
  action: string
  time: string
  icon: LucideIcon
  color: string
}

function toProjectTab(project: ProjectRow): ProjectTab {
  const course = singleCourse(project.course_sections)
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    status: project.status === 'delayed' ? 'delayed' : 'active',
    archivedAt: project.archived_at,
    projectType: project.project_type === 'individual' ? 'individual' : 'group',
    courseLabel: course ? formatCourseName(course) : null,
    yearLabel: course?.year_level ?? null,
    sectionLabel: course?.section ?? null,
  }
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

function projectRoleLabel(role: string | null, profileRole?: string | null, projectType: 'individual' | 'group' = 'group') {
  if (projectType === 'individual' && profileRole === 'student' && ['owner', 'manager'].includes(role || 'member')) return 'Owner'
  if (role === 'manager') return 'Group Leader'
  if (role === 'owner') return profileRole === 'student' ? 'Group Leader' : profileRole === 'admin' ? 'Administrator' : 'Instructor'
  return 'Member'
}

export default function Projects() {
  const location = useLocation()
  const search = location.search
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState('')
  const [projectView, setProjectView] = useState<'active' | 'archived'>('active')

  const [tabs, setTabs] = useState<ProjectTab[]>([])

  const [milestones, setMilestones] = useState<Milestone[]>([])

  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([])

  const [sprintTasks, setSprintTasks] = useState<SprintTask[]>([])

  const [activityLog, setActivityLog] = useState<ActivityItem[]>([])

  const [showNewProject, setShowNewProject] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const [newProjectSectionId, setNewProjectSectionId] = useState('')
  const [newProjectType, setNewProjectType] = useState<'individual' | 'group'>('group')
  const [creatingProject, setCreatingProject] = useState(false)
  const [courseOptions, setCourseOptions] = useState<CourseOption[]>([])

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

  useEffect(() => {
    async function fetchProjects() {
      const { data } = await supabase
        .from('projects')
        .select('id, name, description, status, archived_at, project_type, section_id, course_sections(id, name, code, year_level, section)')
        .order('created_at', { ascending: true })

      if (data) {
        const mapped = (data as ProjectRow[]).map(toProjectTab)
        setTabs(mapped)
        setActiveTab(current => current || mapped[0]?.id || '')
      }
    }
    fetchProjects()
  }, [])

  const visibleTabs = useMemo(
    () => tabs.filter(tab => projectView === 'archived' ? Boolean(tab.archivedAt) : !tab.archivedAt),
    [projectView, tabs]
  )
  const activeProjectType = useMemo(() => tabs.find(tab => tab.id === activeTab)?.projectType, [activeTab, tabs])

  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled && !visibleTabs.some(tab => tab.id === activeTab)) setActiveTab(visibleTabs[0]?.id || '')
    })
    return () => { cancelled = true }
  }, [activeTab, visibleTabs])

  useEffect(() => {
    if (!activeTab) return
    let cancelled = false

    async function fetchMilestones() {
      const { data } = await supabase
        .from('tasks')
        .select('*')
        .eq('project_id', activeTab)
        .order('created_at', { ascending: true })

      if (cancelled) return
      if (data) {
        const mapped = (data as TaskRow[]).map((t) => {
          const status: Milestone['status'] = t.status === 'completed' ? 'Completed' : t.status === 'in_progress' ? 'In Progress' : 'Not Started'
          const tag: Milestone['tag'] = t.status === 'completed' ? 'Done' : t.status === 'in_progress' ? 'On Track' : 'Upcoming'
          return {
            phase: t.title,
            status,
            date: t.due_date ? `Due ${format(parseISO(t.due_date), 'MMM d')}` : '',
            dueDate: t.due_date,
            progress: t.status === 'completed' ? 100 : t.status === 'in_progress' ? 50 : 0,
            color: t.status === 'completed' ? 'bg-emerald' : t.status === 'in_progress' ? 'bg-accent' : 'bg-deep-400',
            tag,
            tagColor: t.status === 'completed' ? 'bg-emerald/8 text-emerald-dark' : t.status === 'in_progress' ? 'bg-accent/8 text-accent-dark' : 'bg-amber/8 text-amber-dark',
          }
        })
        setMilestones(mapped)
      } else {
        setMilestones([])
      }
    }

    async function fetchTeamMembers() {
      const { data } = await supabase
        .from('project_members')
        .select('user_id, role')
        .eq('project_id', activeTab)

      if (cancelled) return
      if (data) {
        const members = data as unknown as ProjectMemberRow[]
        const profilesById = await getProfiles(members.map(member => member.user_id))
        if (cancelled) return
        const mapped = members.map((m) => {
          const profile = profilesById.get(m.user_id)
          const fullName: string = profile?.full_name || 'Unknown'
          const initials = fullName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()
          return {
            initials,
            name: fullName,
            role: projectRoleLabel(m.role, profile?.role, activeProjectType),
            color: 'bg-accent-dark',
          }
        })
        setTeamMembers(mapped)
      } else {
        setTeamMembers([])
      }
    }

    async function fetchSprintTasks() {
      const { data } = await supabase
        .from('tasks')
        .select('*')
        .eq('project_id', activeTab)
        .order('created_at', { ascending: false })
        .limit(10)

      if (cancelled) return
      if (data) {
        const mapped = (data as TaskRow[]).map((t) => ({
          title: t.title,
          status: t.status,
          assignee: t.assigned_to ? 'Assigned' : 'Unassigned',
          due: t.due_date ? format(parseISO(t.due_date), 'MMM d') : undefined,
          completed: t.status === 'completed' && t.updated_at ? format(parseISO(t.updated_at), 'MMM d') : undefined,
          color: t.status === 'completed' ? 'text-emerald' : t.status === 'in_progress' ? 'text-accent-light' : 'text-amber',
        }))
        setSprintTasks(mapped)
      } else {
        setSprintTasks([])
      }
    }

    async function fetchActivityLog() {
      const { data } = await supabase
        .from('tasks')
        .select('*')
        .eq('project_id', activeTab)
        .order('updated_at', { ascending: false })
        .limit(5)

      if (cancelled) return
      if (data) {
        const mapped = (data as TaskRow[]).map((t) => ({
          action: `${t.status === 'completed' ? 'completed' : 'updated'} "${t.title}"`,
          time: t.updated_at ? format(parseISO(t.updated_at), 'MMM d, h:mm a') : 'Now',
          icon: t.status === 'completed' ? CheckCircle2 : Clock,
          color: t.status === 'completed' ? 'text-emerald' : 'text-accent',
        }))
        setActivityLog(mapped)
      } else {
        setActivityLog([])
      }
    }

    queueMicrotask(() => {
      if (cancelled) return
      setMilestones([])
      setTeamMembers([])
      setSprintTasks([])
      setActivityLog([])
      fetchMilestones()
      fetchTeamMembers()
      fetchSprintTasks()
      fetchActivityLog()
    })
    return () => { cancelled = true }
  }, [activeProjectType, activeTab])

  const completedMilestones = milestones.filter(m => m.status === 'Completed').length
  const pendingMilestones = milestones.filter(m => m.status !== 'Completed').length
  const projectProgress = milestones.length > 0 ? Math.round((completedMilestones / milestones.length) * 100) : 0
  const nextMilestone = [...milestones]
    .filter((m): m is Milestone & { dueDate: string } => Boolean(m.dueDate))
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())[0]

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald text-white shadow-sm">
            <Briefcase className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-deep-50">Collaborative Projects</h2>
            <p className="text-[11px] text-deep-300">Real-time team task tracking & milestone management</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {(['active', 'archived'] as const).map(view => (
            <button key={view} onClick={() => setProjectView(view)} className={`btn text-xs py-2 px-4 rounded-full ${projectView === view ? 'btn-primary' : 'btn-ghost'}`}>
              {view === 'active' ? 'Active' : 'Archived'}
            </button>
          ))}
          <button onClick={() => setShowNewProject(true)} className="btn btn-primary text-xs py-2 px-4 rounded-full">
            <Plus className="h-3.5 w-3.5" />
            New Project
          </button>
        </div>
      </div>

      {/* Project tabs */}
      <div className="flex items-center gap-1 mb-5 border-b border-border-cream pb-2">
        {visibleTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`relative px-4 py-2 text-xs font-medium rounded-lg transition-all ${
              activeTab === tab.id
                ? 'text-deep-50 bg-surface-warm/80'
                : 'text-deep-400 hover:text-deep-200'
            }`}
          >
            {tab.name}
            {tab.status && (
              <span className={`ml-2 tag-pill text-[8px] ${
                tab.status === 'active' ? 'bg-emerald/8 text-emerald-dark' : 'bg-amber/8 text-amber-dark'
              }`}>
                {tab.status === 'active' ? 'Active' : 'Delayed'}
              </span>
            )}
            {activeTab === tab.id && (
              <div className="absolute bottom-[-9px] left-0 right-0 h-0.5 bg-accent rounded-full" />
            )}
          </button>
        ))}
      </div>

      {/* Project overview card */}
      <TabTransition tabKey={activeTab}>
      {visibleTabs.length > 0 && (() => {
        const active = visibleTabs.find(t => t.id === activeTab)
        return (
          <div className="glass-card p-5 mb-5">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="text-base font-bold text-deep-50">{active?.name || 'Project'}</h3>
                {active?.description && <p className="text-xs text-deep-300 mt-1">{active.description}</p>}
                {active?.archivedAt && <p className="mt-1 text-[11px] font-semibold text-amber-dark">Archived project</p>}
                <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-deep-400">
                  <span className="rounded bg-surface-warm px-2 py-1">Type: {active?.projectType === 'individual' ? 'Individual Project' : 'Group Project'}</span>
                  <span className="rounded bg-surface-warm px-2 py-1">Course: {active?.courseLabel || 'Not assigned'}</span>
                  <span className="rounded bg-surface-warm px-2 py-1">Year: {active?.yearLabel || 'No year'}</span>
                  <span className="rounded bg-surface-warm px-2 py-1">Section: {active?.sectionLabel || 'No section'}</span>
                </div>
              </div>
              <span className="tag-pill bg-emerald/8 text-emerald-dark flex items-center gap-1.5 text-[10px]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald" />
                {active?.status === 'delayed' ? 'Delayed' : 'On Track'}
              </span>
            </div>
            {nextMilestone && (
              <div className="flex items-center gap-4 text-[11px] text-deep-300 mb-4">
                <span className="flex items-center gap-1"><Calendar className="h-3 w-3" /> Next due: {format(parseISO(nextMilestone.dueDate), 'MMM d, yyyy')}</span>
              </div>
            )}

            <div className="grid grid-cols-4 gap-3 mb-4">
              <div><div className="text-lg font-bold text-emerald-dark">{projectProgress}%</div><div className="text-[10px] text-deep-400">PROGRESS</div></div>
              <div><div className="text-lg font-bold text-deep-50">{milestones.length}</div><div className="text-[10px] text-deep-400">TOTAL TASKS</div></div>
              <div><div className="text-lg font-bold text-amber-dark">{pendingMilestones}</div><div className="text-[10px] text-deep-400">PENDING</div></div>
              <div><div className="text-lg font-bold text-deep-50">{teamMembers.length}</div><div className="text-[10px] text-deep-400">MEMBERS</div></div>
            </div>
            <div className="progress-bar">
              <div className="progress-bar-fill bg-emerald" style={{ width: `${projectProgress}%` }} />
            </div>
            <Link to={`/projects/${activeTab}`} className="btn btn-primary mt-4 inline-flex px-4 py-2 text-xs">
              Open Workspace
            </Link>
          </div>
        )
      })()}
      {tabs.length > 0 && visibleTabs.length === 0 && (
        <div className="glass-card p-8 text-center text-xs text-deep-400">No {projectView} projects.</div>
      )}
      </TabTransition>

      {/* Milestones + Team */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-deep-50">Project Milestones</h3>
            <Link to={activeTab ? `/projects/${activeTab}` : '/projects'} className="text-xs text-accent hover:text-accent-dark font-medium">Open Board</Link>
          </div>
          <div className="space-y-4">
            {milestones.length === 0 ? (
              <p className="text-xs text-deep-400">No milestones yet.</p>
            ) : (
              milestones.map((m, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full mt-0.5 ${
                    m.status === 'Completed' ? 'bg-emerald/15' : 'bg-surface-warm'
                  }`}>
                    {m.status === 'Completed'
                      ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald" />
                       : <Clock className={`h-3.5 w-3.5 ${m.status === 'In Progress' ? 'text-accent-light' : 'text-deep-400'}`} />
                    }
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-deep-100">{m.phase}</span>
                      <span className={`tag-pill text-[8px] ${m.tagColor}`}>{m.tag}</span>
                    </div>
                    {m.status !== 'Not Started' && (
                      <div className="mt-2 progress-bar">
                        <div className={`progress-bar-fill ${m.color}`} style={{ width: `${m.progress}%` }} />
                      </div>
                    )}
                    <div className="text-[10px] text-deep-400 mt-1">{m.status} · {m.date}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-deep-50">Team Members</h3>
            <Link to={activeTab ? `/projects/${activeTab}` : '/projects'} className="text-xs text-accent hover:text-accent-dark font-medium">Manage Team</Link>
          </div>
          <div className="space-y-4">
            {teamMembers.length === 0 ? (
              <p className="text-xs text-deep-400">No team members yet.</p>
            ) : (
              teamMembers.map((member, i) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-surface-warm">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${member.color} text-white text-sm font-bold shadow-sm`}>
                    {member.initials}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-semibold text-deep-100">{member.name}</div>
                    <div className="text-[10px] text-deep-400">{member.role}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Tasks + Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-deep-50">Current Sprint Tasks</h3>
            <Link to={activeTab ? `/projects/${activeTab}` : `/tasks${search}`} className="text-xs text-accent hover:text-accent-dark font-medium">View Board →</Link>
          </div>
          <div className="space-y-2">
            {sprintTasks.length === 0 ? (
              <p className="text-xs text-deep-400">No tasks yet.</p>
            ) : (
              sprintTasks.map((task, i) => (
                <div key={i} className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-accent/3 transition-colors">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center">
                    {task.status === 'completed'
                      ? <CheckCircle2 className="h-5 w-5 text-emerald" />
                       : <div className={`h-4 w-4 rounded-full border-2 ${task.status === 'in_progress' ? 'border-accent-light' : 'border-border-warm'}`} />
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className={`text-xs font-medium ${task.status === 'completed' ? 'text-deep-400 line-through' : 'text-deep-100'} truncate`}>
                      {task.title}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className={`flex items-center gap-1 text-[10px] ${task.color}`}>
                        <Users className="h-3 w-3" />
                        {task.assignee}
                      </span>
                      {task.due && <span className="text-[10px] text-deep-400">Due {task.due}</span>}
                      {task.completed && <span className="text-[10px] text-emerald">Completed {task.completed}</span>}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-deep-50">Team Activity Log</h3>
            <Link to={activeTab ? `/projects/${activeTab}` : '/projects'} className="text-xs text-accent hover:text-accent-dark font-medium">Full Log →</Link>
          </div>
          <div className="space-y-3">
            {activityLog.length === 0 ? (
              <p className="text-xs text-deep-400">No recent activity.</p>
            ) : (
              activityLog.map((log, i) => (
                <div key={i} className="flex items-start gap-3 px-2 py-2">
                  <log.icon className={`h-4 w-4 mt-0.5 shrink-0 ${log.color}`} />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-deep-100">{log.action}</div>
                    <div className="text-[10px] text-deep-400 mt-0.5">{log.time}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* New Project Modal */}
      {showNewProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowNewProject(false)}>
          <div className="w-full max-w-md rounded-2xl border border-border-cream bg-surface p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-deep-50">New Project</h2>
              <button onClick={() => setShowNewProject(false)} className="rounded-lg p-1.5 text-deep-400 hover:bg-surface-warm hover:text-deep-200 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-deep-400 mb-1.5">Project Name *</label>
                <input
                  className="input-field w-full"
                  placeholder="e.g. Thesis Project"
                  value={newProjectName}
                  onChange={e => setNewProjectName(e.target.value)}
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-deep-400 mb-1.5">Course *</label>
                <select
                  className="input-field w-full"
                  value={newProjectSectionId}
                  onChange={e => setNewProjectSectionId(e.target.value)}
                >
                  <option value="">Select course section</option>
                  {courseOptions.map(course => <option key={course.id} value={course.id}>{course.label}</option>)}
                </select>
                {courseOptions.length === 0 && <p className="mt-1 text-[11px] text-deep-400">Admin must assign you to a course section before creating a course project.</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-deep-400 mb-1.5">Project Type *</label>
                <select
                  className="input-field w-full"
                  value={newProjectType}
                  onChange={event => setNewProjectType(event.target.value as 'individual' | 'group')}
                >
                  <option value="individual">Individual Project</option>
                  <option value="group">Group Project</option>
                </select>
                <p className="mt-1 text-[11px] text-deep-400">Individual projects show you as Owner. Group projects use Group Leader and members.</p>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button onClick={() => setShowNewProject(false)} className="btn btn-ghost text-xs px-4 py-2 rounded-lg">Cancel</button>
                <button
                  onClick={async () => {
                    if (!newProjectName.trim() || !newProjectSectionId) return
                    setCreatingProject(true)
                    const { data: project, error } = await supabase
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
                      const { data } = await supabase.from('projects').select('id, name, description, status, archived_at, project_type, section_id, course_sections(id, name, code, year_level, section)').order('created_at', { ascending: true })
                      if (data) setTabs((data as ProjectRow[]).map(toProjectTab))
                      if (project?.id) setActiveTab(project.id)
                    }
                    setCreatingProject(false)
                  }}
                  disabled={creatingProject || !newProjectName.trim() || !newProjectSectionId}
                  className="btn btn-primary text-xs px-5 py-2 rounded-lg"
                >
                  {creatingProject ? 'Creating...' : 'Create Project'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
