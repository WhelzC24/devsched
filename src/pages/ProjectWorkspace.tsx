import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Activity, Archive, ArrowLeft, CalendarDays, CheckCircle2, Clock, Loader2, MessageSquare, Plus, RotateCcw, Send, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'
import useAuth from '../hooks/useAuth'
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh'
import { supabase } from '../lib/supabase'
import { getProfiles } from '../lib/profilePii'
import { canDragTask } from '../lib/taskDragPermission'
import ProjectBoard from '../components/ProjectBoard'
import { Card } from '../components/base/card/card'
import { Pill, type PillColor } from '../components/base/badges/pill'
import { Button } from '../components/base/buttons/button'
import { Input } from '../components/base/input/input'
import { Textarea } from '../components/base/textarea/textarea'
import { Select, SelectItem } from '../components/base/select/select'
import { Label } from '../components/base/input/label'
import { Avatar } from '../components/base/avatar/avatar'
import { ROLE_ACCENT, type Role } from '../components/navConfig'

type Profile = {
  id: string
  full_name: string | null
  email: string | null
  role?: string | null
  avatar_url?: string | null
}

type Project = {
  id: string
  name: string
  description: string | null
  status: string | null
  due_date: string | null
  archived_at: string | null
  project_type: 'individual' | 'group'
  section_id: string | null
  created_by: string
  profiles: Profile | null
  course_sections: CourseSection | null
}

type ProjectQueryRow = Omit<Project, 'profiles' | 'course_sections'> & {
  course_sections: CourseSection | CourseSection[] | null
}

type CourseSection = {
  id: string
  name: string
  code: string | null
  year_level: string | null
  section: string | null
  instructor_id: string
}

type ProjectMember = {
  id: string
  project_id: string
  user_id: string
  role: string | null
  joined_at: string
  profiles: Profile | null
}

type ProjectTask = {
  id: string
  title: string
  description: string | null
  status: 'todo' | 'in_progress' | 'under_review' | 'completed' | 'cancelled'
  priority: 'low' | 'medium' | 'high' | 'critical'
  due_date: string | null
  assigned_to: string | null
  created_by: string | null
  updated_at: string
  profiles: Profile | null
}

type ProjectComment = {
  id: string
  body: string
  created_at: string
  author_id: string
  profiles: Profile | null
}

type ProjectActivity = {
  id: string
  action: string
  summary: string
  created_at: string
  actor_id: string | null
  profiles: Profile | null
}

type LeaderTransferRequest = {
  id: string
  project_id: string
  requested_by: string
  requested_to: string
  status: 'pending' | 'accepted' | 'declined' | 'cancelled'
  created_at: string
  requester: Profile | null
  replacement: Profile | null
}

type TaskForm = {
  title: string
  description: string
  dueDate: string
  priority: ProjectTask['priority']
  assignedTo: string
}

type InviteForm = {
  userId: string
  role: 'member' | 'manager'
}

type EnrollmentStudentRow = {
  student_id: string
}

const boardColumns: Array<{ id: ProjectTask['status']; label: string; hint: string }> = [
  { id: 'todo', label: 'Backlog', hint: 'Planned work' },
  { id: 'in_progress', label: 'Doing', hint: 'In progress' },
  { id: 'under_review', label: 'Review', hint: 'Needs checking' },
  { id: 'completed', label: 'Done', hint: 'Completed' },
]

const priorityPillColor: Record<ProjectTask['priority'], Extract<PillColor, 'success' | 'warning' | 'error'>> = {
  low: 'success',
  medium: 'warning',
  high: 'error',
  critical: 'error',
}

/** Clamp long text to two lines — no Bootstrap utility for this, so it's a small shared inline style. */
const clamp2: React.CSSProperties = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }

function formatDate(value: string | null) {
  if (!value) return 'No due date'
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

function initials(name: string) {
  return name.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase() || 'PM'
}

function projectRoleLabel(role: string | null, profileRole?: string | null, projectType: 'individual' | 'group' = 'group') {
  if (projectType === 'individual' && profileRole === 'student' && ['owner', 'manager'].includes(role || 'member')) return 'Owner'
  if (role === 'manager') return 'Group Leader'
  if (role === 'owner') return profileRole === 'student' ? 'Group Leader' : profileRole === 'admin' ? 'Administrator' : 'Instructor'
  return 'Member'
}

function isGroupLeader(member: ProjectMember) {
  return member.profiles?.role === 'student' && ['owner', 'manager'].includes(member.role || 'member')
}

function courseName(course: CourseSection | null) {
  if (!course) return 'No course assigned'
  return course.code ? `${course.code} - ${course.name}` : course.name
}

function singleCourse(course: CourseSection | CourseSection[] | null) {
  return Array.isArray(course) ? course[0] ?? null : course
}

/** On Track / At Risk / Delayed, matching the derivation on the student project list and instructor Group Projects overview. */
function deriveProjectStatus(status: string | null, progress: number, taskCount: number): { label: string; color: Extract<PillColor, 'success' | 'warning' | 'error'> } {
  if (status === 'delayed' || (taskCount > 0 && progress < 30)) return { label: 'Delayed', color: 'error' }
  if (status === 'at_risk' || (taskCount > 0 && progress >= 30 && progress < 50)) return { label: 'At Risk', color: 'warning' }
  return { label: 'On Track', color: 'success' }
}

export default function ProjectWorkspace() {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [project, setProject] = useState<Project | null>(null)
  const [members, setMembers] = useState<ProjectMember[]>([])
  const [availableStudents, setAvailableStudents] = useState<Profile[]>([])
  const [tasks, setTasks] = useState<ProjectTask[]>([])
  const [comments, setComments] = useState<ProjectComment[]>([])
  const [activity, setActivity] = useState<ProjectActivity[]>([])
  const [leaderTransfers, setLeaderTransfers] = useState<LeaderTransferRequest[]>([])
  const [commentDraft, setCommentDraft] = useState('')
  const [showTaskForm, setShowTaskForm] = useState(false)
  const [showInviteForm, setShowInviteForm] = useState(false)
  const [taskForm, setTaskForm] = useState<TaskForm>({ title: '', description: '', dueDate: '', priority: 'medium', assignedTo: '' })
  const [inviteForm, setInviteForm] = useState<InviteForm>({ userId: '', role: 'member' })
  const [saving, setSaving] = useState(false)

  const isMember = members.some(member => member.user_id === user?.id)
  const isAssignedInstructor = Boolean(user?.role === 'instructor' && project?.course_sections?.instructor_id === user.id)
  const canManage = Boolean(
    isAssignedInstructor ||
    user?.role === 'admin' ||
    project?.created_by === user?.id ||
    members.some(member => member.user_id === user?.id && ['owner', 'manager'].includes(member.role || 'member'))
  )
  const canUseWorkspace = Boolean(canManage || isMember)
  const canDelete = Boolean(user?.role === 'admin' || project?.created_by === user?.id)
  const isArchived = Boolean(project?.archived_at)
  const isIndividualProject = project?.project_type === 'individual'
  const canManageActiveProject = canManage && !isArchived
  const canUseActiveProject = canUseWorkspace && !isArchived
  const canDirectAssignLeader = Boolean(!isIndividualProject && (user?.role === 'instructor' || user?.role === 'admin') && canManageActiveProject)
  const inviteCandidates = availableStudents.filter(student => !members.some(member => member.user_id === student.id))
  const groupLeader = members.find(member => member.role === 'manager' && member.profiles?.role === 'student')
    ?? members.find(member => member.role === 'owner' && member.profiles?.role === 'student')
  const currentUserMember = members.find(member => member.user_id === user?.id)
  const individualOwner = members.find(member => isIndividualProject && member.profiles?.role === 'student' && ['owner', 'manager'].includes(member.role || 'member'))
  const canRequestLeaderTransfer = Boolean(!isIndividualProject && currentUserMember && isGroupLeader(currentUserMember) && !canDirectAssignLeader && canManageActiveProject)
  const pendingLeaderTransfer = leaderTransfers.find(request => request.status === 'pending')
  const incomingLeaderTransfer = pendingLeaderTransfer?.requested_to === user?.id ? pendingLeaderTransfer : null
  const outgoingLeaderTransfer = pendingLeaderTransfer?.requested_by === user?.id ? pendingLeaderTransfer : null
  const completedCount = tasks.filter(task => task.status === 'completed').length
  const progress = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0
  const visibleMembers = isIndividualProject && individualOwner ? [individualOwner] : members
  const assignableMembers = (isIndividualProject ? visibleMembers : members).filter(member => member.profiles?.role === 'student')
  const statusInfo = deriveProjectStatus(project?.status ?? null, progress, tasks.length)
  const roleAccent = ROLE_ACCENT[(user?.role as Role) ?? 'student']

  const clearWorkspace = useCallback(() => {
    setProject(null)
    setMembers([])
    setAvailableStudents([])
    setTasks([])
    setComments([])
    setActivity([])
    setLeaderTransfers([])
  }, [])

  const loadWorkspace = useCallback(async (background = false) => {
    if (!projectId) {
      clearWorkspace()
      setLoading(false)
      return
    }
    if (!background) {
      setLoading(true)
      clearWorkspace()
    }

    try {
      const { data: projectData, error: projectError } = await supabase
        .from('projects')
        .select('id, name, description, status, due_date, archived_at, project_type, section_id, created_by, course_sections(id, name, code, year_level, section, instructor_id)')
        .eq('id', projectId)
        .single()

      if (projectError) throw projectError

      const projectRow = projectData as unknown as ProjectQueryRow
      const ownerId = projectRow.created_by
      const sectionId = projectRow.section_id

      const studentPromise = sectionId
        ? supabase
          .from('enrollments')
          .select('student_id')
          .eq('section_id', sectionId)
        : supabase
          .from('profiles')
          .select('id, role')
          .eq('role', 'student')

      const [membersResult, studentsResult, tasksResult, commentsResult, activityResult, transferResult] = await Promise.all([
        supabase
          .from('project_members')
          .select('id, project_id, user_id, role, joined_at')
          .eq('project_id', projectId)
          .order('joined_at', { ascending: true }),
        studentPromise,
        supabase
          .from('tasks')
          .select('id, title, description, status, priority, due_date, assigned_to, created_by, updated_at')
          .eq('project_id', projectId)
          .order('created_at', { ascending: true }),
        supabase
          .from('project_comments')
          .select('id, body, created_at, author_id')
          .eq('project_id', projectId)
          .order('created_at', { ascending: false })
          .limit(20),
        supabase
          .from('project_activity')
          .select('id, action, summary, created_at, actor_id')
          .eq('project_id', projectId)
          .order('created_at', { ascending: false })
          .limit(20),
        supabase
          .from('project_leader_transfer_requests')
          .select('id, project_id, requested_by, requested_to, status, created_at')
          .eq('project_id', projectId)
          .eq('status', 'pending')
          .order('created_at', { ascending: false })
          .limit(1),
      ])

      if (membersResult.error) throw membersResult.error
      if (studentsResult.error) throw studentsResult.error
      if (tasksResult.error) throw tasksResult.error
      if (commentsResult.error) throw commentsResult.error
      if (activityResult.error) throw activityResult.error
      if (transferResult.error) throw transferResult.error

      const rawMembers = (membersResult.data ?? []) as unknown as ProjectMember[]
      const rawTasks = (tasksResult.data ?? []) as unknown as ProjectTask[]
      const rawComments = (commentsResult.data ?? []) as unknown as ProjectComment[]
      const rawActivity = (activityResult.data ?? []) as unknown as ProjectActivity[]
      const rawTransfers = (transferResult.data ?? []) as unknown as LeaderTransferRequest[]
      const availableStudentIds = sectionId
        ? ((studentsResult.data ?? []) as unknown as EnrollmentStudentRow[]).map(row => row.student_id)
        : ((studentsResult.data ?? []) as Array<{ id: string }>).map(row => row.id)
      const profilesById = await getProfiles([
        ownerId,
        ...rawMembers.map(member => member.user_id),
        ...rawTasks.map(task => task.assigned_to),
        ...rawComments.map(comment => comment.author_id),
        ...rawActivity.map(item => item.actor_id),
        ...rawTransfers.flatMap(request => [request.requested_by, request.requested_to]),
        ...availableStudentIds,
      ])
      const availableStudentRows = availableStudentIds
        .map(id => profilesById.get(id) ?? null)
        .filter(profile => Boolean(profile && profile.role === 'student'))
        .map(profile => profile as Profile)
        .sort((a, b) => (a.full_name || a.email || '').localeCompare(b.full_name || b.email || ''))

      setProject({ ...projectRow, project_type: projectRow.project_type === 'individual' ? 'individual' : 'group', course_sections: singleCourse(projectRow.course_sections), profiles: profilesById.get(ownerId) ?? null })
      setMembers(rawMembers.map(member => ({ ...member, profiles: profilesById.get(member.user_id) ?? null })))
      setAvailableStudents(availableStudentRows)
      setTasks(rawTasks.map(task => ({ ...task, profiles: task.assigned_to ? profilesById.get(task.assigned_to) ?? null : null })))
      setComments(rawComments.map(comment => ({ ...comment, profiles: profilesById.get(comment.author_id) ?? null })))
      setActivity(rawActivity.map(item => ({ ...item, profiles: item.actor_id ? profilesById.get(item.actor_id) ?? null : null })))
      setLeaderTransfers(rawTransfers.map(request => ({
        ...request,
        requester: profilesById.get(request.requested_by) ?? null,
        replacement: profilesById.get(request.requested_to) ?? null,
      })))
    } catch (error) {
      if (!background) clearWorkspace()
      toast.error('Project workspace failed to load', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setLoading(false)
    }
  }, [clearWorkspace, projectId])

  useEffect(() => {
    void Promise.resolve().then(() => loadWorkspace())
  }, [loadWorkspace])

  const realtimeSubscriptions = useMemo(() => projectId ? [
    { table: 'projects', filter: `id=eq.${projectId}` },
    { table: 'project_members', filter: `project_id=eq.${projectId}` },
    { table: 'tasks', filter: `project_id=eq.${projectId}` },
    { table: 'project_comments', filter: `project_id=eq.${projectId}` },
    { table: 'project_activity', filter: `project_id=eq.${projectId}` },
    { table: 'project_leader_transfer_requests', filter: `project_id=eq.${projectId}` },
  ] : [], [projectId])

  useRealtimeRefresh({
    channelName: projectId ? `project-workspace:${projectId}` : null,
    subscriptions: realtimeSubscriptions,
    onRefresh: () => loadWorkspace(true),
  })

  async function logActivity(action: string, summary: string) {
    if (!projectId || !user?.id) return
    await supabase.from('project_activity').insert({ project_id: projectId, actor_id: user.id, action, summary })
  }

  async function createTask() {
    if (!projectId || !user?.id || !taskForm.title.trim() || isArchived) return
    setSaving(true)
    try {
      const { error } = await supabase.from('tasks').insert({
        project_id: projectId,
        created_by: user.id,
        title: taskForm.title.trim(),
        description: taskForm.description.trim() || null,
        priority: taskForm.priority,
        due_date: taskForm.dueDate || null,
        assigned_to: taskForm.assignedTo || null,
        status: 'todo',
      })
      if (error) throw error
      await logActivity('added_task', `added task "${taskForm.title.trim()}"`)
      toast.success('Project task added')
      setTaskForm({ title: '', description: '', dueDate: '', priority: 'medium', assignedTo: '' })
      setShowTaskForm(false)
      await loadWorkspace()
    } catch (error) {
      toast.error('Task was not saved', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function handleTaskStatusChange(taskId: string, newStatus: string) {
    if (isArchived || project?.status === 'inactive') {
      toast.error('This project is inactive. Restore or reactivate it before updating tasks.')
      return
    }
    const task = tasks.find((item) => item.id === taskId)
    if (!task || !canDragTask(task, user?.id)) {
      toast.error('You can only move tasks you created or are assigned to.')
      return
    }
    const currentTasks = [...tasks]
    setTasks(currentTasks.map((item) => (item.id === taskId ? { ...item, status: newStatus as ProjectTask['status'] } : item)))
    try {
      const { error } = await supabase.from('tasks').update({ status: newStatus }).eq('id', taskId)
      if (error) { setTasks(currentTasks); throw error }
    } catch (error) {
      setTasks(currentTasks)
      toast.error('Task status update failed', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    }
    // `background: true` matters here. The bare `loadWorkspace()` runs
    // `setLoading(true)` + `clearWorkspace()`, so every drop repainted the optimistic
    // move and then immediately blanked the whole board to a skeleton before refetching
    // — which read as "the drag needs a refresh". The refetch is still worth doing (it
    // picks up derived data like activity and progress), just not at the cost of wiping
    // state we already updated correctly.
    void loadWorkspace(true)
  }

  async function addComment() {
    if (!projectId || !user?.id || !commentDraft.trim() || isArchived) return
    setSaving(true)
    try {
      const { error } = await supabase.from('project_comments').insert({
        project_id: projectId,
        author_id: user.id,
        body: commentDraft.trim(),
      })
      if (error) throw error
      await logActivity('commented', 'posted a project comment')
      setCommentDraft('')
      await loadWorkspace()
    } catch (error) {
      toast.error('Comment was not saved', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function inviteMember() {
    if (!projectId || !user?.id || !inviteForm.userId || isArchived) return
    const invitedStudent = availableStudents.find(student => student.id === inviteForm.userId)
    setSaving(true)
    try {
      const { error } = await supabase.from('project_members').insert({
        project_id: projectId,
        user_id: inviteForm.userId,
        role: inviteForm.role,
      })
      if (error) throw error
      await logActivity('added_member', `added ${invitedStudent?.full_name || invitedStudent?.email || 'a student'} as ${projectRoleLabel(inviteForm.role, 'student', project?.project_type)}`)
      toast.success('Project member added')
      setInviteForm({ userId: '', role: 'member' })
      setShowInviteForm(false)
      await loadWorkspace()
    } catch (error) {
      toast.error('Member was not added', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function assignGroupLeader(nextLeader: ProjectMember) {
    if (!projectId || !user?.id || nextLeader.profiles?.role !== 'student' || isArchived || !canDirectAssignLeader) return
    const nextLeaderName = nextLeader.profiles?.full_name || nextLeader.profiles?.email || 'this student'
    if (!window.confirm(`Set ${nextLeaderName} as the Group Leader?`)) return

    setSaving(true)
    try {
      const currentStudentLeaders = members.filter(member => member.id !== nextLeader.id && isGroupLeader(member))

      for (const member of currentStudentLeaders) {
        const { error } = await supabase.from('project_members').update({ role: 'member' }).eq('id', member.id)
        if (error) throw error
      }

      const { error } = await supabase.from('project_members').update({ role: 'manager' }).eq('id', nextLeader.id)
      if (error) throw error

      await logActivity('changed_leader', `set ${nextLeaderName} as Group Leader`)
      toast.success('Group Leader updated')
      await loadWorkspace()
    } catch (error) {
      toast.error('Group Leader was not updated', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function requestLeaderTransfer(nextLeader: ProjectMember) {
    if (!projectId || !user?.id || nextLeader.profiles?.role !== 'student' || !canRequestLeaderTransfer || pendingLeaderTransfer) return
    const nextLeaderName = nextLeader.profiles?.full_name || nextLeader.profiles?.email || 'this student'
    if (!window.confirm(`Ask ${nextLeaderName} to accept Group Leader responsibility?`)) return

    setSaving(true)
    try {
      const { error } = await supabase.from('project_leader_transfer_requests').insert({
        project_id: projectId,
        requested_by: user.id,
        requested_to: nextLeader.user_id,
      })
      if (error) throw error

      await logActivity('changed_leader', `requested ${nextLeaderName} to accept Group Leader responsibility`)
      toast.success('Leadership transfer requested')
      await loadWorkspace()
    } catch (error) {
      toast.error('Leadership transfer was not requested', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function respondToLeaderTransfer(request: LeaderTransferRequest, accept: boolean) {
    if (!projectId || !user?.id || request.requested_to !== user.id || isArchived) return
    if (accept && !window.confirm('Accept Group Leader responsibility for this project?')) return

    setSaving(true)
    try {
      const { error } = await supabase.rpc('respond_to_leader_transfer_request', {
        p_request_id: request.id,
        p_accept: accept,
      })
      if (error) throw error

      await logActivity('changed_leader', accept ? 'accepted Group Leader responsibility' : 'declined Group Leader responsibility')
      toast.success(accept ? 'You are now the Group Leader' : 'Leadership transfer declined')
      await loadWorkspace()
    } catch (error) {
      toast.error('Leadership transfer was not updated', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function cancelLeaderTransfer(request: LeaderTransferRequest) {
    if (!user?.id || request.requested_by !== user.id) return
    setSaving(true)
    try {
      const { error } = await supabase
        .from('project_leader_transfer_requests')
        .update({ status: 'cancelled' })
        .eq('id', request.id)
      if (error) throw error

      toast.success('Leadership transfer request cancelled')
      await loadWorkspace()
    } catch (error) {
      toast.error('Leadership transfer request was not cancelled', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function setArchived(nextArchived: boolean) {
    if (!projectId || !canManage) return
    const verb = nextArchived ? 'Archive' : 'Restore'
    if (!window.confirm(`${verb} this project?`)) return

    setSaving(true)
    try {
      const { error } = await supabase
        .from('projects')
        .update({
          archived_at: nextArchived ? new Date().toISOString() : null,
          status: nextArchived ? 'archived' : 'active',
        })
        .eq('id', projectId)
      if (error) throw error

      await logActivity(nextArchived ? 'updated_project' : 'updated_project', nextArchived ? 'archived the project' : 'restored the project')
      toast.success(nextArchived ? 'Project archived' : 'Project restored')
      await loadWorkspace()
    } catch (error) {
      toast.error('Project was not updated', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function deleteProject() {
    if (!projectId || !canDelete) return
    if (!window.confirm('Delete this project permanently? This also removes its project board tasks.')) return

    setSaving(true)
    try {
      const { error } = await supabase.from('projects').delete().eq('id', projectId)
      if (error) throw error
      toast.success('Project deleted')
      navigate(user?.role === 'instructor' ? '/instructor-dashboard?tab=projects' : '/projects')
    } catch (error) {
      toast.error('Project was not deleted', { description: error instanceof Error ? error.message : 'Please archive it first or try again.' })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="d-flex align-items-center justify-content-center" style={{ minHeight: '40vh', fontSize: '0.875rem', color: 'var(--color-deep-400)' }}>
        <Loader2 size={16} className="me-2" style={{ animation: 'spinner-border 0.75s linear infinite' }} />
        Loading project workspace...
      </div>
    )
  }

  if (!project) {
    return (
      <div className="rounded-3 border border-dashed p-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
        <p className="mb-0 small fw-medium" style={{ color: 'var(--color-deep-100)' }}>Project not found</p>
        <Link to="/projects" className="mt-3 d-inline-flex fw-semibold text-decoration-none" style={{ fontSize: '0.75rem', color: 'var(--color-accent)' }}>Back to projects</Link>
      </div>
    )
  }

  return (
    <div className="d-flex flex-column gap-5">
      <Card>
        <Link to={user?.role === 'instructor' ? '/instructor-dashboard?tab=projects' : '/projects'} className="mb-4 d-inline-flex align-items-center gap-2 fw-semibold text-decoration-none" style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}>
          <ArrowLeft style={{ width: 14, height: 14 }} />
          Back to projects
        </Link>
        <div className="d-flex flex-column flex-lg-row gap-4 align-items-lg-end justify-content-lg-between">
          <div style={{ minWidth: 0 }}>
            <Pill color={isIndividualProject ? 'purple' : 'coral'} size="sm" uppercase>
              {isIndividualProject ? 'Individual Project Workspace' : 'Group Project Workspace'}
            </Pill>
            <h2 className="mt-3 fs-3 fw-bold mb-0" style={{ letterSpacing: 'var(--tracking-display)', color: 'var(--color-deep-50)' }}>{project.name}</h2>
            <p className="mt-1 mb-0" style={{ maxWidth: '42rem', fontSize: 'var(--text-sm)', color: 'var(--color-deep-300)' }}>{project.description || (isIndividualProject ? 'Solo project board, milestones, comments, activity, and workload tracking.' : 'Team board, milestones, comments, activity, and workload tracking.')}</p>
            <div className="mt-3 d-flex flex-wrap gap-2">
              <Pill size="sm" color="neutral">Type: {isIndividualProject ? 'Individual Project' : 'Group Project'}</Pill>
              {project.profiles?.role !== 'student' && (
                <Pill size="sm" color="neutral">{projectRoleLabel('owner', project.profiles?.role, project.project_type)}: {project.profiles?.full_name || 'Project owner'}</Pill>
              )}
              {!isIndividualProject && project.profiles?.role === 'student' && (!groupLeader || groupLeader.user_id !== project.created_by) && (
                <Pill size="sm" color="neutral">Created by: {project.profiles.full_name || 'Student'}</Pill>
              )}
              {isIndividualProject && individualOwner && (
                <Pill size="sm" color="neutral">Owner: {individualOwner.profiles?.full_name || individualOwner.profiles?.email || 'Student'}</Pill>
              )}
              {!isIndividualProject && groupLeader && (
                <Pill size="sm" color="neutral">Group Leader: {groupLeader.profiles?.full_name || groupLeader.profiles?.email || 'Student'}</Pill>
              )}
              <Link to={project.section_id ? `/courses/${project.section_id}` : '/courses'}>
                <Pill size="sm" color="gold">Course: {courseName(project.course_sections)}</Pill>
              </Link>
              <Pill size="sm" color="neutral">Year: {project.course_sections?.year_level || 'No year'}</Pill>
              <Pill size="sm" color="neutral">Section: {project.course_sections?.section || 'No section'}</Pill>
              <Pill size="sm" color="neutral" dot>Due {formatDate(project.due_date)}</Pill>
              <Pill size="sm" color={isArchived ? 'neutral' : statusInfo.color} uppercase dot>{isArchived ? 'Archived' : statusInfo.label}</Pill>
            </div>
          </div>
          <div className="d-flex flex-column gap-3">
            {(canManage || canDelete) && (
              <div className="d-flex flex-wrap justify-content-start justify-content-lg-end gap-2">
                {canManage && (
                  <Button color="secondary" size="sm" iconLeading={isArchived ? RotateCcw : Archive} onClick={() => void setArchived(!isArchived)} isDisabled={saving}>
                    {isArchived ? 'Restore Project' : 'Archive Project'}
                  </Button>
                )}
                {canDelete && (
                  <Button color="tertiary-destructive" size="sm" iconLeading={Trash2} onClick={() => void deleteProject()} isDisabled={saving}>
                    Delete Project
                  </Button>
                )}
              </div>
            )}
            <div className="row row-cols-3 g-2 text-center">
              <div className="rounded-3 px-3 py-2" style={{ backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 60%, transparent)' }}>
                <div className="fw-bold" style={{ fontSize: '1.125rem', color: 'var(--color-deep-50)' }}>{progress}%</div>
                <div className="text-uppercase" style={{ fontSize: '0.625rem', letterSpacing: '0.05em', color: 'var(--color-deep-400)' }}>Progress</div>
              </div>
              <div className="rounded-3 px-3 py-2" style={{ backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 60%, transparent)' }}>
                <div className="fw-bold" style={{ fontSize: '1.125rem', color: 'var(--color-deep-50)' }}>{tasks.length}</div>
                <div className="text-uppercase" style={{ fontSize: '0.625rem', letterSpacing: '0.05em', color: 'var(--color-deep-400)' }}>Tasks</div>
              </div>
              <div className="rounded-3 px-3 py-2" style={{ backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 60%, transparent)' }}>
                <div className="fw-bold" style={{ fontSize: '1.125rem', color: 'var(--color-deep-50)' }}>{isIndividualProject ? visibleMembers.length : members.length}</div>
                <div className="text-uppercase" style={{ fontSize: '0.625rem', letterSpacing: '0.05em', color: 'var(--color-deep-400)' }}>{isIndividualProject ? 'Owner' : 'Members'}</div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {isArchived && (
        <Card variant="gold" noPadding className="px-4 py-3" style={{ fontSize: '0.75rem', color: 'var(--color-amber-dark)' }}>
          This project is archived. Restore it before continuing active collaboration.
        </Card>
      )}

      {!isIndividualProject && pendingLeaderTransfer && !isArchived && (
        <Card variant="coral" noPadding className="px-4 py-3" style={{ fontSize: '0.75rem', color: 'var(--color-deep-200)' }}>
          <div className="d-flex flex-column gap-3 flex-md-row align-items-md-center justify-content-md-between">
            <p className="mb-0">
              Leadership transfer requested from {pendingLeaderTransfer.requester?.full_name || 'current Group Leader'} to {pendingLeaderTransfer.replacement?.full_name || 'replacement student'}.
            </p>
            {incomingLeaderTransfer && (
              <div className="d-flex gap-2">
                <Button color="primary" size="sm" onClick={() => void respondToLeaderTransfer(incomingLeaderTransfer, true)} isDisabled={saving}>Accept Leadership</Button>
                <Button color="secondary" size="sm" onClick={() => void respondToLeaderTransfer(incomingLeaderTransfer, false)} isDisabled={saving}>Decline</Button>
              </div>
            )}
            {outgoingLeaderTransfer && (
              <Button color="secondary" size="sm" onClick={() => void cancelLeaderTransfer(outgoingLeaderTransfer)} isDisabled={saving}>Cancel Request</Button>
            )}
          </div>
        </Card>
      )}

      {!canUseWorkspace && (
        <Card variant="gold" noPadding className="px-4 py-3" style={{ fontSize: '0.75rem', color: 'var(--color-amber-dark)' }}>
          You can view the project summary, but project collaboration actions are limited to assigned team members.
        </Card>
      )}

      <div className="row g-5">
        <main className="col-12 col-xl-8 d-flex flex-column gap-5">
          <Card>
            <div className="mb-4 d-flex align-items-center justify-content-between gap-3">
              <div>
                <h2 className="fw-bold mb-0 small" style={{ color: 'var(--color-deep-50)' }}>Project Board</h2>
                <p className="mt-1 mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}>Monday-style task flow from backlog to done.</p>
              </div>
              {canManageActiveProject && (
                <Button color="primary" size="sm" iconLeading={Plus} onClick={() => setShowTaskForm(value => !value)}>
                  Add Task
                </Button>
              )}
            </div>

            {showTaskForm && (
              <div className="mb-4 rounded-3 border p-3" style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 30%, transparent)' }}>
                <div className="row g-3 row-cols-1 row-cols-md-2">
                  <Input
                    label="Task title"
                    placeholder="Task title"
                    value={taskForm.title}
                    onChange={e => setTaskForm(form => ({ ...form, title: e.target.value }))}
                  />
                  <Select
                    label="Assignee"
                    value={taskForm.assignedTo}
                    onChange={e => setTaskForm(form => ({ ...form, assignedTo: e.target.value }))}
                  >
                    <option value="">Unassigned</option>
                    {assignableMembers.map(member => (
                      <SelectItem key={member.user_id} id={member.user_id} label={member.profiles?.full_name || member.profiles?.email || 'Member'} />
                    ))}
                  </Select>
                  <div className="d-flex flex-column gap-1 w-100">
                    <Label htmlFor="new-task-due-date">Due date</Label>
                    <input
                      id="new-task-due-date"
                      type="date"
                      className="form-control"
                      value={taskForm.dueDate}
                      onChange={(e) => setTaskForm(form => ({ ...form, dueDate: e.target.value }))}
                    />
                  </div>
                  <Select
                    label="Priority"
                    value={taskForm.priority}
                    onChange={e => setTaskForm(form => ({ ...form, priority: e.target.value as ProjectTask['priority'] }))}
                  >
                    <SelectItem id="low" label="Low" />
                    <SelectItem id="medium" label="Medium" />
                    <SelectItem id="high" label="High" />
                    <SelectItem id="critical" label="Critical" />
                  </Select>
                </div>
                <Textarea
                  label="Task details"
                  placeholder="Task details"
                  rows={3}
                  className="mt-3"
                  value={taskForm.description}
                  onChange={e => setTaskForm(form => ({ ...form, description: e.target.value }))}
                />
                <div className="mt-3 d-flex justify-content-end gap-2">
                  <Button color="secondary" size="sm" onClick={() => setShowTaskForm(false)}>Cancel</Button>
                  <Button color="primary" size="sm" onClick={createTask} isDisabled={saving || !taskForm.title.trim()} isLoading={saving}>Save Task</Button>
                </div>
              </div>
            )}

            <ProjectBoard
              tasks={tasks.map(t => ({ id: t.id, title: t.title, status: t.status, due_date: t.due_date, assigned_to: t.assigned_to, created_by: t.created_by }))}
              columns={boardColumns}
              canDragTask={(task) => canDragTask(task, user?.id)}
              onStatusChange={handleTaskStatusChange}
              renderTaskDetails={(boardTask) => {
                const task = tasks.find(item => item.id === boardTask.id)
                if (!task) return null
                const draggable = canDragTask(task, user?.id)
                return (
                  <div style={{ minWidth: 0 }}>
                    <div className="d-flex align-items-start justify-content-between gap-1">
                      <h4 className="text-truncate fw-semibold mb-0" style={{ fontSize: '0.75rem', lineHeight: '1.25rem', color: 'var(--color-deep-100)' }}>{task.title}</h4>
                      <Pill size="sm" color={priorityPillColor[task.priority]} uppercase className="flex-shrink-0">{task.priority}</Pill>
                    </div>
                    {task.description && <p className="mt-1 mb-0" style={{ ...clamp2, fontSize: '0.6875rem', lineHeight: '1.25rem', color: 'var(--color-deep-400)' }}>{task.description}</p>}
                    <div className="mt-2 d-flex flex-wrap align-items-center gap-2" style={{ fontSize: '0.625rem', color: 'var(--color-deep-400)' }}>
                      <span className="d-flex align-items-center gap-1"><CalendarDays style={{ width: 12, height: 12 }} />{formatDate(task.due_date)}</span>
                      <span className="d-flex align-items-center gap-1"><Users style={{ width: 12, height: 12 }} />{task.profiles?.full_name || 'Unassigned'}</span>
                      <Pill size="sm" color={draggable ? 'success' : 'neutral'}>{draggable ? 'Your task' : 'View only'}</Pill>
                    </div>
                  </div>
                )
              }}
            />
          </Card>

          <Card>
            <div className="mb-4 d-flex align-items-center gap-2">
              <MessageSquare style={{ width: 16, height: 16, color: 'var(--color-accent)' }} />
              <div>
                <h2 className="fw-bold mb-0 small" style={{ color: 'var(--color-deep-50)' }}>Project Comments</h2>
                <p className="mt-1 mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}>Team discussion and quick status notes.</p>
              </div>
            </div>
            {canUseActiveProject && (
              <div className="mb-4 rounded-3 border p-3" style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 30%, transparent)' }}>
                <Textarea
                  aria-label="Post a project update"
                  placeholder="Post a project update..."
                  rows={3}
                  value={commentDraft}
                  onChange={e => setCommentDraft(e.target.value)}
                />
                <Button color="primary" size="sm" iconLeading={Send} className="mt-2" onClick={addComment} isDisabled={saving || !commentDraft.trim()}>
                  Post Comment
                </Button>
              </div>
            )}
            <div className="d-flex flex-column gap-3">
              {comments.length === 0 ? (
                <div className="rounded-3 border border-dashed px-4 py-3 text-center" style={{ fontSize: '0.75rem', borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)', color: 'var(--color-deep-400)' }}>No project comments yet.</div>
              ) : comments.map(comment => (
                <article key={comment.id} className="rounded-3 border px-3 py-3" style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
                  <div className="d-flex align-items-center gap-2">
                    <Avatar size="xs" src={comment.profiles?.avatar_url ?? undefined} alt="" initials={initials(comment.profiles?.full_name || comment.profiles?.email || 'Team member')} />
                    <div>
                      <p className="mb-0 fw-semibold" style={{ fontSize: '0.75rem', color: 'var(--color-deep-100)' }}>{comment.profiles?.full_name || comment.profiles?.email || 'Team member'}</p>
                      <p className="mb-0" style={{ fontSize: '0.6875rem', color: 'var(--color-deep-400)' }}>{formatDateTime(comment.created_at)}</p>
                    </div>
                  </div>
                  <p className="mt-3 mb-0" style={{ whiteSpace: 'pre-wrap', fontSize: '0.875rem', lineHeight: '1.5rem', color: 'var(--color-deep-300)' }}>{comment.body}</p>
                </article>
              ))}
            </div>
          </Card>
        </main>

        <aside className="col-12 col-xl-4 d-flex flex-column gap-5">
          <Card>
            <div className="mb-4 d-flex align-items-center justify-content-between gap-3">
              <div className="d-flex align-items-center gap-2">
                <Users style={{ width: 16, height: 16, color: 'var(--color-accent)' }} />
                <div>
                  <h2 className="fw-bold mb-0 small" style={{ color: 'var(--color-deep-50)' }}>{isIndividualProject ? 'Project Owner' : 'Team Workload'}</h2>
                  <p className="mt-1 mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}>{isIndividualProject ? 'Student owner and task load.' : 'Assignees and task load.'}</p>
                </div>
              </div>
              {!isIndividualProject && canManageActiveProject && (
                <Button color="secondary" size="sm" iconLeading={Plus} onClick={() => setShowInviteForm(value => !value)}>
                  Invite
                </Button>
              )}
            </div>

            {!isIndividualProject && showInviteForm && canManageActiveProject && (
              <div className="mb-4 rounded-3 border p-3" style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 30%, transparent)' }}>
                <div className="d-flex flex-column gap-2">
                  <Select
                    aria-label="Student to invite"
                    value={inviteForm.userId}
                    onChange={e => setInviteForm(form => ({ ...form, userId: e.target.value }))}
                  >
                    <option value="">Select a student</option>
                    {inviteCandidates.map(student => (
                      <SelectItem key={student.id} id={student.id} label={student.full_name || student.email || 'Student'} />
                    ))}
                  </Select>
                  <Select
                    aria-label="Project member role"
                    value={inviteForm.role}
                    onChange={e => setInviteForm(form => ({ ...form, role: e.target.value as InviteForm['role'] }))}
                  >
                    <SelectItem id="member" label="Member" />
                    {canDirectAssignLeader && <SelectItem id="manager" label="Group Leader" />}
                  </Select>
                </div>
                {inviteCandidates.length === 0 && <p className="mt-2 mb-0" style={{ fontSize: '0.6875rem', color: 'var(--color-deep-400)' }}>All available students are already on this project.</p>}
                <Button color="primary" size="sm" className="mt-2" onClick={inviteMember} isDisabled={saving || !inviteForm.userId}>
                  Add Member
                </Button>
              </div>
            )}

            <div className="d-flex flex-column gap-2">
              {visibleMembers.length === 0 ? (
                <div className="rounded-3 border border-dashed px-4 py-3 text-center" style={{ fontSize: '0.75rem', borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)', color: 'var(--color-deep-400)' }}>No team members yet.</div>
              ) : visibleMembers.map(member => {
                const name = member.profiles?.full_name || member.profiles?.email || 'Team member'
                const assigned = tasks.filter(task => task.assigned_to === member.user_id)
                const done = assigned.filter(task => task.status === 'completed').length
                return (
                  <div key={member.id} className="rounded-3 border px-3 py-3" style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
                    <div className="d-flex align-items-center gap-3">
                      {/* `className` carries the role tint for the initials fallback. It is
                          dropped when a picture is shown, otherwise the tint would sit behind
                          a photo that already fills the circle. */}
                      <Avatar
                        size="md"
                        src={member.profiles?.avatar_url ?? undefined}
                        alt=""
                        initials={initials(name)}
                        className={member.profiles?.avatar_url ? undefined : `${roleAccent.softBg} ${roleAccent.softFg}`}
                      />
                      <div className="flex-grow-1" style={{ minWidth: 0 }}>
                        <p className="text-truncate mb-0 fw-semibold" style={{ fontSize: '0.75rem', color: 'var(--color-deep-100)' }}>{name}</p>
                        {/* One line, not two. `isGroupLeader` is true exactly when
                            `projectRoleLabel` already returns "Group Leader", so rendering both
                            printed "Group Leader" and "Current Group Leader" stacked. Emphasis
                            carries the distinction instead of a second line of text. */}
                        <p
                          className={`mb-0 ${!isIndividualProject && isGroupLeader(member) ? 'fw-semibold' : ''}`}
                          style={{
                            fontSize: '0.625rem',
                            color: !isIndividualProject && isGroupLeader(member) ? 'var(--color-accent-dark)' : 'var(--color-deep-400)',
                          }}
                        >
                          {projectRoleLabel(member.role, member.profiles?.role, project.project_type)}
                        </p>
                      </div>
                      <div className="d-flex flex-column align-items-end gap-1">
                        <span style={{ fontSize: '0.625rem', color: 'var(--color-deep-400)' }}>{done}/{assigned.length}</span>
                        {!isIndividualProject && canDirectAssignLeader && member.profiles?.role === 'student' && !isGroupLeader(member) && (
                          <button onClick={() => assignGroupLeader(member)} disabled={saving} className="btn rounded-2 border fw-semibold" style={{ padding: '4px 8px', fontSize: '0.625rem', color: 'var(--color-deep-300)', borderColor: 'var(--color-border-warm)' }}>
                            Set as Group Leader
                          </button>
                        )}
                        {!isIndividualProject && canRequestLeaderTransfer && member.profiles?.role === 'student' && !isGroupLeader(member) && (
                          pendingLeaderTransfer?.requested_to === member.user_id ? (
                            <Pill size="sm" color="coral">Transfer requested</Pill>
                          ) : (
                            <button onClick={() => requestLeaderTransfer(member)} disabled={saving || Boolean(pendingLeaderTransfer)} className="btn rounded-2 border fw-semibold" style={{ padding: '4px 8px', fontSize: '0.625rem', color: 'var(--color-deep-300)', borderColor: 'var(--color-border-warm)' }}>
                              Request Transfer
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>

          <Card>
            <div className="mb-4 d-flex align-items-center gap-2">
              <Activity style={{ width: 16, height: 16, color: 'var(--color-accent)' }} />
              <div>
                <h2 className="fw-bold mb-0 small" style={{ color: 'var(--color-deep-50)' }}>Activity Feed</h2>
                <p className="mt-1 mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}>Recent project movement.</p>
              </div>
            </div>
            <div className="d-flex flex-column gap-3">
              {activity.length === 0 ? (
                <div className="rounded-3 border border-dashed px-4 py-3 text-center" style={{ fontSize: '0.75rem', borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)', color: 'var(--color-deep-400)' }}>No activity yet.</div>
              ) : activity.map(item => (
                <div key={item.id} className="d-flex gap-3 rounded-3 border px-3 py-3" style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
                  {item.action === 'moved_task' ? <CheckCircle2 className="flex-shrink-0 mt-1" style={{ width: 16, height: 16, color: 'var(--color-emerald)' }} /> : <Clock className="flex-shrink-0 mt-1" style={{ width: 16, height: 16, color: 'var(--color-accent)' }} />}
                  <div style={{ minWidth: 0 }}>
                    <p className="mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-deep-100)' }}>{item.profiles?.full_name || 'Team member'} {item.summary}</p>
                    <p className="mt-1 mb-0" style={{ fontSize: '0.625rem', color: 'var(--color-deep-400)' }}>{formatDateTime(item.created_at)}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  )
}
