import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { Plus, CheckSquare, MessageSquare, ExternalLink, X, Bell, AlertTriangle, Send, ListTodo } from 'lucide-react'
import { toast } from 'sonner'
import { projectsService, projectMembersService, tasksService } from '../../lib/services'
import useAuth from '../../hooks/useAuth'
import { getProfiles } from '../../lib/profilePii'

type CourseSection = { id: string; name: string; code: string | null; year_level: string | null; section: string | null }
type StudentOption = { id: string; full_name: string | null }
type ProjectRow = {
  id: string
  name: string
  description: string | null
  status: string | null
  due_date: string | null
  archived_at: string | null
  section_id: string | null
  course_sections: CourseSection | CourseSection[] | null
}
type TaskRow = {
  id: string
  title: string
  description: string | null
  status: string | null
  priority: string | null
  due_date: string | null
  assigned_to: string | null
}
type TaskStatusRow = { status: string | null }
type ProjectMember = {
  user_id: string
  profiles: { full_name: string | null } | null
}
type ProjectCard = {
  id: string
  name: string
  team: string
  status: string
  statusColor: string
  statusBg: string
  archivedAt: string | null
  progress: number
  due: string
  tasksTotal: number
  tasksDone: number
  tasksAtRisk: number
  description: string
  courseName: string | null
  yearLevel: string | null
  sectionName: string | null
}

type EnrollmentStudentRow = {
  student_id: string
}

function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : 'Unknown error'
}

function singleSection(section: CourseSection | CourseSection[] | null) {
  return Array.isArray(section) ? section[0] ?? null : section
}

function courseName(section: CourseSection | null) {
  if (!section) return null
  return section.code ? `${section.code} - ${section.name}` : section.name
}

function sectionOption(section: CourseSection) {
  return [courseName(section), section.year_level ? `Year: ${section.year_level}` : null, section.section ? `Section: ${section.section}` : null].filter(Boolean).join(' | ')
}

/* ─── Modal helper ────────────────────────────── */
function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-2xl border border-deep-500/40 bg-deep-800 shadow-2xl shadow-black/40 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-deep-600/30 px-5 py-4 sticky top-0 bg-deep-800 z-10">
          <h3 className="text-sm font-bold text-deep-50">{title}</h3>
          <button onClick={onClose} className="p-1 rounded-lg text-deep-400 hover:text-white hover:bg-white/5 transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

/* ─── Status helper ───────────────────────────── */
const STATUS_BADGE: Record<string, { label: string; color: string }> = {
  todo: { label: 'Todo', color: 'bg-deep-600/40 text-deep-300 border border-deep-500/30' },
  in_progress: { label: 'In Progress', color: 'bg-amber-500/15 text-amber border border-amber-500/20' },
  completed: { label: 'Done', color: 'bg-emerald-500/15 text-emerald border border-emerald-500/20' },
}

/* ─── Main component ──────────────────────────── */
export default function ProjectsTab() {
  const { user } = useAuth()
  const [projects, setProjects] = useState<ProjectCard[]>([])
  const [loading, setLoading] = useState(true)
  const [activeStatus, setActiveStatus] = useState('All Projects')

  /* ── New Project modal ── */
  const [showNewModal, setShowNewModal] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [newDueDate, setNewDueDate] = useState('')
  const [newSection, setNewSection] = useState('')
  const [newStudents, setNewStudents] = useState<string[]>([])
  const [newLeader, setNewLeader] = useState('')
  const [courseSections, setCourseSections] = useState<CourseSection[]>([])
  const [allStudents, setAllStudents] = useState<StudentOption[]>([])

  /* ── Task board state ── */
  const [expandedProject, setExpandedProject] = useState<string | null>(null)
  const [tasks, setTasks] = useState<TaskRow[]>([])
  const [tasksLoading, setTasksLoading] = useState(false)

  /* ── Add Task modal ── */
  const [showAddTask, setShowAddTask] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDesc, setTaskDesc] = useState('')
  const [taskDueDate, setTaskDueDate] = useState('')
  const [taskPriority, setTaskPriority] = useState('medium')
  const [taskAssignee, setTaskAssignee] = useState('')
  const [projectMembers, setProjectMembers] = useState<ProjectMember[]>([])

  /* ── Task detail / edit state ── */
  const [selectedTask, setSelectedTask] = useState<TaskRow | null>(null)

  /* ── Alert Group modal ── */
  const [showAlertModal, setShowAlertModal] = useState(false)
  const [alertProjectId, setAlertProjectId] = useState<string | null>(null)
  const [alertTitle, setAlertTitle] = useState('')
  const [alertMessage, setAlertMessage] = useState('')

  /* ── Seed dropdown data ── */
  useEffect(() => {
    if (!user?.id) return
    supabase
      .from('course_sections')
      .select('id, name, code, year_level, section')
      .eq('instructor_id', user.id)
      .order('name', { ascending: true })
      .then(({ data }) => setCourseSections((data || []) as CourseSection[]))
  }, [user?.id])

  useEffect(() => {
    let cancelled = false

    queueMicrotask(() => {
      if (cancelled) return
      setNewStudents([])
      setNewLeader('')
      if (!newSection) {
        setAllStudents([])
        return
      }

      supabase
        .from('enrollments')
        .select('student_id')
        .eq('section_id', newSection)
        .then(async ({ data }) => {
          if (cancelled) return
          const studentIds = ((data || []) as unknown as EnrollmentStudentRow[]).map(row => row.student_id)
          const profilesById = await getProfiles(studentIds)
          if (cancelled) return
          setAllStudents(studentIds
            .map(id => ({ id, full_name: profilesById.get(id)?.full_name || 'Student' }))
            .filter(Boolean))
        })
    })

    return () => { cancelled = true }
  }, [newSection])

  /* ── Load projects ── */
  const loadProjects = useCallback(async () => {
    try {
      const { data: projectData } = await supabase
        .from('projects')
        .select('id, name, description, status, due_date, archived_at, section_id, course_sections(id, name, code, year_level, section)')
        .order('created_at', { ascending: false })

      if (!projectData) { setLoading(false); return }

      const enriched = await Promise.all(
        (projectData as ProjectRow[]).map(async (p) => {
          const course = singleSection(p.course_sections)
          const { data: members } = await supabase
            .from('project_members')
            .select('user_id')
            .eq('project_id', p.id)

          const memberRows = (members || []) as ProjectMember[]
          const profilesById = await getProfiles(memberRows.map(member => member.user_id))
          const teamNames = memberRows
            .map((m) => profilesById.get(m.user_id)?.full_name || '—')
            .join(', ')

          const { data: tasksData } = await supabase
            .from('tasks')
            .select('status')
            .eq('project_id', p.id)

          const totalTasks = tasksData?.length || 0
          const taskStatuses = (tasksData || []) as TaskStatusRow[]
          const doneTasks = taskStatuses.filter(t => t.status === 'completed').length
          const atRiskTasks = taskStatuses.filter(t => t.status === 'in_progress').length
          const progress = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0

          let displayStatus = 'On Track'
          let statusColor = 'text-emerald'
          let statusBg = 'bg-emerald-500/15'
          if (p.archived_at) {
            displayStatus = 'Archived'
            statusColor = 'text-deep-300'
            statusBg = 'bg-deep-600/30'
          } else if (p.status === 'delayed' || progress < 30) {
            displayStatus = 'Delayed'
            statusColor = 'text-rose'
            statusBg = 'bg-rose-500/15'
          } else if (p.status === 'at_risk' || (progress < 50 && progress >= 30)) {
            displayStatus = 'At Risk'
            statusColor = 'text-amber'
            statusBg = 'bg-amber-500/15'
          }

          return {
            id: p.id,
            name: p.name,
            team: teamNames || '—',
            status: displayStatus,
            statusColor,
            statusBg,
            archivedAt: p.archived_at,
            progress,
            due: p.due_date
              ? new Date(p.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
              : 'TBD',
            tasksTotal: totalTasks,
            tasksDone: doneTasks,
            tasksAtRisk: atRiskTasks,
            description: p.description || 'No description provided.',
            courseName: courseName(course),
            yearLevel: course?.year_level ?? null,
            sectionName: course?.section ?? null,
          }
        })
      )

      setProjects(enriched)
    } catch (err) {
      console.error('Failed to load projects:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { queueMicrotask(() => void loadProjects()) }, [loadProjects])

  /* ── New Project handlers ── */
  function toggleStudentSelection(studentId: string) {
    setNewStudents(prev => {
      if (prev.includes(studentId)) {
        if (newLeader === studentId) setNewLeader('')
        return prev.filter(id => id !== studentId)
      }
      return [...prev, studentId]
    })
  }

  async function handleCreateProject() {
    if (!newName.trim()) return toast.error('Project name is required')
    if (!newSection) return toast.error('Course section is required')

    try {
      // Create the project
      const project = await projectsService.createProject(newName.trim(), newDesc.trim() || undefined, newSection)

      // Update due date if provided
      if (newDueDate) {
        await supabase.from('projects').update({ due_date: newDueDate }).eq('id', project.id)
      }

      // Add selected students as members
      for (const studentId of newStudents) {
        await projectMembersService.addMember(project.id, studentId, studentId === newLeader ? 'manager' : 'member')
      }

      toast.success('Project created', { description: `"${newName}" with ${newStudents.length} team members` })
      setShowNewModal(false)
      setNewName('')
      setNewDesc('')
      setNewDueDate('')
      setNewSection('')
      setNewStudents([])
      setNewLeader('')
      setLoading(true)
      await loadProjects()
    } catch (err: unknown) {
      toast.error('Failed to create project', { description: errorMessage(err) })
    }
  }

  /* ── Task board handlers ── */
  async function openTaskBoard(projectId: string) {
    setExpandedProject(projectId)
    setTasksLoading(true)
    setSelectedTask(null)
    try {
      const { data: members } = await supabase
        .from('project_members')
        .select('user_id')
        .eq('project_id', projectId)
      const memberRows = (members || []) as ProjectMember[]
      const profilesById = await getProfiles(memberRows.map(member => member.user_id))
      setProjectMembers(memberRows.map(member => ({ ...member, profiles: profilesById.get(member.user_id) ?? null })))

      const { data: taskData } = await supabase
        .from('tasks')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })
      setTasks((taskData || []) as TaskRow[])
    } catch (err) {
      console.error('Failed to load tasks:', err)
    } finally {
      setTasksLoading(false)
    }
  }

  function closeTaskBoard() {
    setExpandedProject(null)
    setTasks([])
    setSelectedTask(null)
  }

  async function loadTasks(projectId: string) {
    try {
      const { data: taskData } = await supabase
        .from('tasks')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })
      setTasks((taskData || []) as TaskRow[])
    } catch (err) {
      console.error('Failed to reload tasks:', err)
    }
  }

  function openAddTaskModal() {
    setTaskTitle('')
    setTaskDesc('')
    setTaskDueDate('')
    setTaskPriority('medium')
    setTaskAssignee('')
    setShowAddTask(true)
  }

  async function handleAddTask() {
    if (!taskTitle.trim()) return toast.error('Task title is required')
    if (!expandedProject) return

    try {
      await tasksService.createTask(taskTitle.trim(), {
        projectId: expandedProject,
        description: taskDesc.trim() || undefined,
        priority: taskPriority,
        dueDate: taskDueDate || undefined,
        assignedTo: taskAssignee || undefined,
      })
      toast.success('Task added', { description: `"${taskTitle}" created` })
      setShowAddTask(false)
      await loadTasks(expandedProject)
      await loadProjects() // refresh stats
    } catch (err: unknown) {
      toast.error('Failed to create task', { description: errorMessage(err) })
    }
  }

  async function handleTaskStatusToggle(taskId: string, currentStatus: string) {
    const nextStatus = currentStatus === 'completed' ? 'todo'
      : currentStatus === 'in_progress' ? 'completed'
      : 'in_progress'

    try {
      await tasksService.updateTask(taskId, { status: nextStatus })
      if (expandedProject) {
        await loadTasks(expandedProject)
        await loadProjects() // refresh stats
      }
      if (selectedTask?.id === taskId) {
        setSelectedTask(prev => prev ? { ...prev, status: nextStatus } : null)
      }
    } catch (err: unknown) {
      toast.error('Failed to update task', { description: errorMessage(err) })
    }
  }

  /* ── Alert Group handler ── */
  function openAlertModal(projectId: string) {
    setAlertProjectId(projectId)
    setAlertTitle('')
    setAlertMessage('')
    setShowAlertModal(true)
  }

  async function handleSendAlert() {
    if (!alertTitle.trim() || !alertMessage.trim()) return toast.error('Title and message are required')
    if (!alertProjectId) return

    try {
      const { data: members } = await supabase
        .from('project_members')
        .select('user_id')
        .eq('project_id', alertProjectId)

      if (!members || members.length === 0) {
        toast.error('No members in this project to alert')
        return
      }

      const notifications = members.map(m => ({
        user_id: m.user_id,
        title: alertTitle.trim(),
        message: alertMessage.trim(),
        link: `/projects/${alertProjectId}`,
        type: 'project_alert',
        created_at: new Date().toISOString(),
      }))

      const { error } = await supabase.from('notifications').insert(notifications)
      if (error) throw error

      toast.success('Alert sent', { description: `Notified ${members.length} team member(s)` })
      setShowAlertModal(false)
      setAlertTitle('')
      setAlertMessage('')
      setAlertProjectId(null)
    } catch (err: unknown) {
      toast.error('Failed to send alert', { description: errorMessage(err) })
    }
  }

  /* ── Derived stats ── */
  const activeProjects = projects.filter(project => !project.archivedAt)
  const onTrack = activeProjects.filter(p => p.status === 'On Track').length
  const atRisk = activeProjects.filter(p => p.status === 'At Risk').length
  const delayed = activeProjects.filter(p => p.status === 'Delayed').length

  const filteredProjects = projects.filter(p =>
    (activeStatus === 'All Projects' && !p.archivedAt) ||
    (activeStatus === 'Archived' && Boolean(p.archivedAt)) ||
    (activeStatus === 'On Track' && p.status === 'On Track') ||
    (activeStatus === 'At Risk' && p.status === 'At Risk') ||
    (activeStatus === 'Delayed' && p.status === 'Delayed')
  )

  /* ── Render ── */
  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {['All Projects', 'On Track', 'At Risk', 'Delayed', 'Archived'].map((s) => (
            <button key={s} onClick={() => setActiveStatus(s)} className={`tag-pill text-[10px] ${s === activeStatus ? 'bg-accent/20 text-accent-light' : 'bg-deep-600/30 text-deep-300 hover:text-white'}`}>
              {s}
            </button>
          ))}
        </div>
        <button onClick={() => setShowNewModal(true)} className="btn btn-primary text-xs py-2 px-3">
          <Plus className="h-3.5 w-3.5" />
          New Project
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        <div className="stat-card">
          <div className="text-2xl font-bold text-deep-50">{activeProjects.length}</div>
          <div className="text-[11px] text-deep-200">Active Projects</div>
        </div>
        <div className="stat-card">
          <div className="text-2xl font-bold text-emerald">{onTrack}</div>
          <div className="text-[11px] text-deep-200">On Track</div>
        </div>
        <div className="stat-card">
          <div className="text-2xl font-bold text-amber">{atRisk}</div>
          <div className="text-[11px] text-deep-200">At Risk</div>
        </div>
        <div className="stat-card">
          <div className="text-2xl font-bold text-rose">{delayed}</div>
          <div className="text-[11px] text-deep-200">Delayed</div>
        </div>
      </div>

      {/* Project cards */}
      {loading ? (
        <div className="text-center py-12 text-deep-400 text-sm">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="text-center py-12 text-deep-400 text-sm">No projects yet. Create one to get started.</div>
      ) : filteredProjects.length === 0 ? (
        <div className="text-center py-12 text-deep-400 text-sm">No projects match this filter.</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredProjects.map((p, i) => (
            <div key={p.id || i} className="glass-card p-5 hover:ring-1 hover:ring-accent/20 transition-all">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <h4 className="text-sm font-bold text-deep-50">{p.name}</h4>
                    <span className={`tag-pill text-[8px] ${p.statusBg} ${p.statusColor}`}>{p.status}</span>
                  </div>
                  <p className="text-[10px] text-deep-400 mt-1">{p.description}</p>
                  <div className="mt-2 flex flex-wrap gap-2 text-[10px] text-deep-400">
                    <span className="rounded bg-deep-700/30 px-2 py-1">Course: {p.courseName || 'Not assigned'}</span>
                    <span className="rounded bg-deep-700/30 px-2 py-1">Year: {p.yearLevel || 'No year'}</span>
                    <span className="rounded bg-deep-700/30 px-2 py-1">Section: {p.sectionName || 'No section'}</span>
                  </div>
                </div>
              </div>

              {/* Team + Due */}
              <div className="flex items-center gap-3 text-[10px] text-deep-300 mb-3">
                <span>👥 {p.team}</span>
                <span>📅 Due {p.due}</span>
              </div>

              {/* Progress */}
              <div className="mb-3">
                <div className="flex items-center justify-between text-[10px] mb-1">
                  <span className="text-deep-300">Progress</span>
                  <span className="text-deep-100 font-medium">{p.progress}%</span>
                </div>
                <div className="progress-bar">
                  <div className={`progress-bar-fill ${p.status === 'On Track' ? 'bg-emerald' : p.status === 'At Risk' ? 'bg-amber' : 'bg-rose'}`} style={{ width: `${p.progress}%` }} />
                </div>
              </div>

              {/* Tasks breakdown */}
              <div className="flex items-center gap-3 text-[10px]">
                <span className="text-emerald">{p.tasksDone} done</span>
                <span className="text-deep-300">{p.tasksTotal - p.tasksDone - p.tasksAtRisk} pending</span>
                {p.tasksAtRisk > 0 && <span className="text-amber">{p.tasksAtRisk} at risk</span>}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 mt-4 pt-3 border-t border-deep-600/30">
                <button
                  onClick={() => openTaskBoard(p.id)}
                  className="btn btn-ghost text-[10px] py-1.5 px-3"
                >
                  <CheckSquare className="h-3 w-3" />
                  Tasks
                </button>
                <Link to={`/projects/${p.id}`} className="btn btn-ghost text-[10px] py-1.5 px-3">
                  <MessageSquare className="h-3 w-3" />
                  Activity
                </Link>
                <button
                  onClick={() => openAlertModal(p.id)}
                  className="btn btn-ghost text-[10px] py-1.5 px-3"
                >
                  <Bell className="h-3 w-3" />
                  Alert Group
                </button>
                <Link
                  to={`/projects/${p.id}`}
                  className="btn btn-ghost text-[10px] py-1.5 px-3 ml-auto"
                >
                  <ExternalLink className="h-3 w-3" />
                  Open
                </Link>
              </div>

              {/* Expanded task board */}
              {expandedProject === p.id && (
                <div className="mt-4 pt-4 border-t border-deep-600/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-bold text-deep-50 flex items-center gap-1.5">
                      <ListTodo className="h-3.5 w-3.5 text-accent-light" />
                      Task Board
                      <span className="text-[10px] text-deep-400 font-normal">({tasks.length} tasks)</span>
                    </h5>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={openAddTaskModal}
                        className="btn btn-primary text-[9px] py-1 px-2.5"
                      >
                        <Plus className="h-3 w-3" />
                        Add Task
                      </button>
                      <button
                        onClick={closeTaskBoard}
                        className="p-1 rounded text-deep-400 hover:text-white hover:bg-white/5 transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Task list */}
                  {tasksLoading ? (
                    <div className="text-[10px] text-deep-400 py-4 text-center">Loading tasks...</div>
                  ) : tasks.length === 0 ? (
                    <div className="text-[10px] text-deep-400 py-4 text-center">No tasks yet. Add one to get started.</div>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {tasks.map((t) => {
                        const badge = STATUS_BADGE[t.status || 'todo'] || STATUS_BADGE.todo
                        return (
                          <div
                            key={t.id}
                            onClick={() => setSelectedTask(selectedTask?.id === t.id ? null : t)}
                            className={`rounded-lg border p-3 cursor-pointer transition-all ${
                              selectedTask?.id === t.id
                                ? 'border-accent/30 bg-accent/5'
                                : 'border-deep-600/30 bg-deep-700/20 hover:bg-deep-700/40 hover:border-deep-500/40'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                   <span className="text-[11px] font-semibold text-deep-100 truncate">{t.title}</span>
                                  <span className={`tag-pill text-[7px] ${badge.color}`}>{badge.label}</span>
                                  {t.priority && (
                                    <span className={`tag-pill text-[7px] ${
                                      t.priority === 'high' ? 'bg-rose-500/15 text-rose' :
                                      t.priority === 'low' ? 'bg-deep-600/40 text-deep-300' :
                                      'bg-amber-500/15 text-amber'
                                    }`}>
                                      {t.priority}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-3 mt-1">
                                  {t.due_date && (
                                    <span className="text-[9px] text-deep-400">
                                      📅 {new Date(t.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                    </span>
                                  )}
                                  {t.assigned_to && (
                                    <span className="text-[9px] text-deep-400">
                                      👤 {projectMembers.find(m => m.user_id === t.assigned_to)?.profiles?.full_name || '—'}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <button
                                onClick={(e) => { e.stopPropagation(); handleTaskStatusToggle(t.id, t.status || 'todo') }}
                                className={`text-[9px] px-2 py-1 rounded shrink-0 transition-colors ${
                                  t.status === 'completed'
                                    ? 'bg-emerald-500/20 text-emerald hover:bg-emerald-500/30'
                                    : 'bg-deep-600/30 text-deep-300 hover:bg-deep-500/40 hover:text-white'
                                }`}
                              >
                                {t.status === 'completed' ? '✓ Done' : t.status === 'in_progress' ? '● Active' : '○ Todo'}
                              </button>
                            </div>

                            {/* Expanded detail pane */}
                            {selectedTask?.id === t.id && t.description && (
                              <div className="mt-2 pt-2 border-t border-deep-600/20">
                                <p className="text-[10px] text-deep-300 leading-relaxed">{t.description}</p>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ───────────── NEW PROJECT MODAL ───────────── */}
      <Modal open={showNewModal} onClose={() => setShowNewModal(false)} title="New Project">
        <div className="space-y-4">
          <div>
            <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Project Name</label>
            <input
              className="input-field mt-1.5 w-full text-xs py-2"
              placeholder="e.g., Capstone Project – Group 3"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Description</label>
            <textarea
              className="input-field mt-1.5 w-full text-xs py-2 min-h-[60px]"
              placeholder="Brief description..."
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Due Date</label>
              <input
                type="date"
                className="input-field mt-1.5 w-full text-xs py-2"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Course</label>
              <select
                className="input-field mt-1.5 w-full text-xs py-2"
                value={newSection}
                onChange={(e) => setNewSection(e.target.value)}
              >
                  <option value="">Select handled course</option>
                  {courseSections.map((s) => (
                    <option key={s.id} value={s.id}>{sectionOption(s)}</option>
                  ))}
              </select>
              {courseSections.length === 0 && <p className="mt-1 text-[10px] text-deep-400">Admin must assign handled course sections before you can create group projects.</p>}
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">
              Team Members <span className="text-deep-500 font-normal normal-case">({newStudents.length} selected)</span>
            </label>
            <div className="mt-1.5 max-h-40 overflow-y-auto space-y-1 border border-deep-600/30 rounded-lg p-2">
              {allStudents.length === 0 ? (
                <p className="text-[10px] text-deep-400 py-2 text-center">Select a course section with enrolled students first.</p>
              ) : (
                allStudents.map((s) => (
                  <label
                    key={s.id}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md cursor-pointer transition-colors text-xs ${
                      newStudents.includes(s.id)
                        ? 'bg-accent/15 text-accent-dark'
                        : 'text-deep-300 hover:bg-deep-700/30 hover:text-white'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={newStudents.includes(s.id)}
                      onChange={() => toggleStudentSelection(s.id)}
                      className="accent-accent-light h-3 w-3"
                    />
                    {s.full_name || '—'}
                  </label>
                ))
              )}
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Group Leader</label>
            <select
              className="input-field mt-1.5 w-full text-xs py-2"
              value={newLeader}
              onChange={(e) => setNewLeader(e.target.value)}
              disabled={newStudents.length === 0}
            >
              <option value="">Select an assigned student</option>
              {allStudents.filter(student => newStudents.includes(student.id)).map(student => (
                <option key={student.id} value={student.id}>{student.full_name || 'Student'}</option>
              ))}
            </select>
            <p className="mt-1 text-[10px] text-deep-400">Only students can be Group Leader. Instructors keep oversight as Instructor.</p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setShowNewModal(false)} className="btn btn-ghost text-xs py-2 px-4">Cancel</button>
            <button onClick={handleCreateProject} disabled={!newSection} className="btn btn-primary text-xs py-2 px-4 disabled:opacity-60">
              <Plus className="h-3.5 w-3.5" />
              Create Project
            </button>
          </div>
        </div>
      </Modal>

      {/* ───────────── ADD TASK MODAL ───────────── */}
      <Modal open={showAddTask} onClose={() => setShowAddTask(false)} title="Add Task">
        <div className="space-y-4">
          <div>
            <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Task Title</label>
            <input
              className="input-field mt-1.5 w-full text-xs py-2"
              placeholder="e.g., Design system architecture"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Description</label>
            <textarea
              className="input-field mt-1.5 w-full text-xs py-2 min-h-[60px]"
              placeholder="Details..."
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Due Date</label>
              <input
                type="date"
                className="input-field mt-1.5 w-full text-xs py-2"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Priority</label>
              <select
                className="input-field mt-1.5 w-full text-xs py-2"
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Assign To</label>
            <select
              className="input-field mt-1.5 w-full text-xs py-2"
              value={taskAssignee}
              onChange={(e) => setTaskAssignee(e.target.value)}
            >
              <option value="">Unassigned</option>
              {projectMembers.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.profiles?.full_name || '—'}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setShowAddTask(false)} className="btn btn-ghost text-xs py-2 px-4">Cancel</button>
            <button onClick={handleAddTask} className="btn btn-primary text-xs py-2 px-4">
              <Plus className="h-3.5 w-3.5" />
              Add Task
            </button>
          </div>
        </div>
      </Modal>

      {/* ───────────── ALERT GROUP MODAL ───────────── */}
      <Modal open={showAlertModal} onClose={() => setShowAlertModal(false)} title="Alert Project Group">
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-lg bg-amber-500/10 border border-amber-500/20 px-3 py-2">
            <AlertTriangle className="h-4 w-4 text-amber shrink-0" />
            <p className="text-[10px] text-amber">
              This alert will be sent to all members of this project as a notification.
            </p>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Alert Title</label>
            <input
              className="input-field mt-1.5 w-full text-xs py-2"
              placeholder="e.g., Deadline Extension"
              value={alertTitle}
              onChange={(e) => setAlertTitle(e.target.value)}
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Message</label>
            <textarea
              className="input-field mt-1.5 w-full text-xs py-2 min-h-[80px]"
              placeholder="Type your alert message..."
              value={alertMessage}
              onChange={(e) => setAlertMessage(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setShowAlertModal(false)} className="btn btn-ghost text-xs py-2 px-4">Cancel</button>
            <button onClick={handleSendAlert} className="btn btn-primary text-xs py-2 px-4">
              <Send className="h-3.5 w-3.5" />
              Send Alert
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
