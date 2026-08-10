import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Activity, Archive, ArrowLeft, CalendarDays, CheckCircle2, Clock, Loader2, MessageSquare, Plus, RotateCcw, Send, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { parseDate } from '@internationalized/date'
import { DatePicker } from '../components/application/date-picker/date-picker'
import useAuth from '../hooks/useAuth'
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh'
import { supabase } from '../lib/supabase'
import { getProfiles } from '../lib/profilePii'
import ProjectBoard from '../components/ProjectBoard'
import { Card } from '../components/base/card/card'
import { Pill, type PillColor } from '../components/base/badges/pill'
import { Button } from '../components/base/buttons/button'
import { Input } from '../components/base/input/input'
import { Textarea } from '../components/base/textarea/textarea'
import { Select, SelectItem } from '../components/base/select/select'
import { Avatar } from '../components/base/avatar/avatar'
import { ROLE_ACCENT, type Role } from '../components/navConfig'

type Profile = {
  id: string
  full_name: string | null
  email: string | null
  role?: string | null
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
    const currentTasks = [...tasks]
    setTasks(currentTasks.map((t) => (t.id === taskId ? { ...t, status: newStatus as ProjectTask['status'] } : t)))
    try {
      const { error } = await supabase.from('tasks').update({ status: newStatus }).eq('id', taskId)
      if (error) { setTasks(currentTasks); throw error }
    } catch (error) {
      setTasks(currentTasks)
      toast.error('Task status update failed', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    }
    void loadWorkspace()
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
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-deep-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading project workspace...
      </div>
    )
  }

  if (!project) {
    return (
      <div className="rounded-lg border border-dashed border-border-warm bg-surface p-8 text-center">
        <p className="text-sm font-medium text-deep-100">Project not found</p>
        <Link to="/projects" className="mt-3 inline-flex text-xs font-semibold text-accent hover:text-accent-dark">Back to projects</Link>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <Card>
        <Link to={user?.role === 'instructor' ? '/instructor-dashboard?tab=projects' : '/projects'} className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-deep-400 transition-colors hover:text-accent">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to projects
        </Link>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <Pill color={isIndividualProject ? 'purple' : 'coral'} size="sm" uppercase>
              {isIndividualProject ? 'Individual Project Workspace' : 'Group Project Workspace'}
            </Pill>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-deep-50">{project.name}</h1>
            <p className="mt-1 max-w-2xl text-sm text-deep-300">{project.description || (isIndividualProject ? 'Solo project board, milestones, comments, activity, and workload tracking.' : 'Team board, milestones, comments, activity, and workload tracking.')}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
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
          <div className="space-y-3">
            {(canManage || canDelete) && (
              <div className="flex flex-wrap justify-start gap-2 lg:justify-end">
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
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-surface-warm/60 px-4 py-2">
                <div className="text-lg font-bold text-deep-50">{progress}%</div>
                <div className="text-[10px] uppercase tracking-wider text-deep-400">Progress</div>
              </div>
              <div className="rounded-lg bg-surface-warm/60 px-4 py-2">
                <div className="text-lg font-bold text-deep-50">{tasks.length}</div>
                <div className="text-[10px] uppercase tracking-wider text-deep-400">Tasks</div>
              </div>
              <div className="rounded-lg bg-surface-warm/60 px-4 py-2">
                <div className="text-lg font-bold text-deep-50">{isIndividualProject ? visibleMembers.length : members.length}</div>
                <div className="text-[10px] uppercase tracking-wider text-deep-400">{isIndividualProject ? 'Owner' : 'Members'}</div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {isArchived && (
        <Card variant="gold" noPadding className="px-4 py-3 text-xs text-amber-dark">
          This project is archived. Restore it before continuing active collaboration.
        </Card>
      )}

      {!isIndividualProject && pendingLeaderTransfer && !isArchived && (
        <Card variant="coral" noPadding className="px-4 py-3 text-xs text-deep-200">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <p>
              Leadership transfer requested from {pendingLeaderTransfer.requester?.full_name || 'current Group Leader'} to {pendingLeaderTransfer.replacement?.full_name || 'replacement student'}.
            </p>
            {incomingLeaderTransfer && (
              <div className="flex gap-2">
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
        <Card variant="gold" noPadding className="px-4 py-3 text-xs text-amber-dark">
          You can view the project summary, but project collaboration actions are limited to assigned team members.
        </Card>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.5fr_0.85fr]">
        <main className="space-y-5">
          <Card>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-deep-50">Project Board</h2>
                <p className="mt-1 text-xs text-deep-400">Monday-style task flow from backlog to done.</p>
              </div>
              {canManageActiveProject && (
                <Button color="primary" size="sm" iconLeading={Plus} onClick={() => setShowTaskForm(value => !value)}>
                  Add Task
                </Button>
              )}
            </div>

            {showTaskForm && (
              <div className="mb-4 rounded-lg border border-border-cream bg-surface-warm/30 p-4">
                <div className="grid gap-3 md:grid-cols-2">
                  <Input
                    label="Task title"
                    placeholder="Task title"
                    value={taskForm.title}
                    onChange={value => setTaskForm(form => ({ ...form, title: value }))}
                  />
                  <Select
                    label="Assignee"
                    placeholder="Unassigned"
                    selectedKey={taskForm.assignedTo || null}
                    onSelectionChange={key => setTaskForm(form => ({ ...form, assignedTo: key ? String(key) : '' }))}
                  >
                    {assignableMembers.map(member => (
                      <SelectItem key={member.user_id} id={member.user_id} label={member.profiles?.full_name || member.profiles?.email || 'Member'} />
                    ))}
                  </Select>
                  <DatePicker
                    label="Due date"
                    value={taskForm.dueDate ? parseDate(taskForm.dueDate) : null}
                    onChange={(newValue) => setTaskForm(form => ({ ...form, dueDate: newValue ? newValue.toString() : '' }))}
                  />
                  <Select
                    label="Priority"
                    selectedKey={taskForm.priority}
                    onSelectionChange={key => setTaskForm(form => ({ ...form, priority: key as ProjectTask['priority'] }))}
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
                  onChange={value => setTaskForm(form => ({ ...form, description: value }))}
                />
                <div className="mt-3 flex justify-end gap-2">
                  <Button color="secondary" size="sm" onClick={() => setShowTaskForm(false)}>Cancel</Button>
                  <Button color="primary" size="sm" onClick={createTask} isDisabled={saving || !taskForm.title.trim()} isLoading={saving}>Save Task</Button>
                </div>
              </div>
            )}

            <ProjectBoard
              tasks={tasks.map(t => ({ id: t.id, title: t.title, status: t.status }))}
              columns={boardColumns}
              onStatusChange={handleTaskStatusChange}
              renderTaskDetails={(t) => {
                const task = tasks.find(tk => tk.id === t.id)
                if (!task) return null
                return (
                  <div className="min-w-0">
                    <div className="flex items-start justify-between gap-1">
                      <h4 className="text-xs font-semibold leading-5 text-deep-100 truncate">{task.title}</h4>
                      <Pill size="sm" color={priorityPillColor[task.priority]} uppercase className="shrink-0">{task.priority}</Pill>
                    </div>
                    {task.description && <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-deep-400">{task.description}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-deep-400">
                      <span className="flex items-center gap-1"><CalendarDays className="h-3 w-3" />{formatDate(task.due_date)}</span>
                      <span className="flex items-center gap-1"><Users className="h-3 w-3" />{task.profiles?.full_name || 'Unassigned'}</span>
                    </div>
                  </div>
                )
              }}
            />
          </Card>

          <Card>
            <div className="mb-4 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-accent" />
              <div>
                <h2 className="text-sm font-bold text-deep-50">Project Comments</h2>
                <p className="mt-1 text-xs text-deep-400">Team discussion and quick status notes.</p>
              </div>
            </div>
            {canUseActiveProject && (
              <div className="mb-4 rounded-lg border border-border-cream bg-surface-warm/30 p-3">
                <Textarea
                  aria-label="Post a project update"
                  placeholder="Post a project update..."
                  rows={3}
                  value={commentDraft}
                  onChange={setCommentDraft}
                />
                <Button color="primary" size="sm" iconLeading={Send} className="mt-2" onClick={addComment} isDisabled={saving || !commentDraft.trim()}>
                  Post Comment
                </Button>
              </div>
            )}
            <div className="space-y-3">
              {comments.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border-warm bg-surface px-4 py-6 text-center text-xs text-deep-400">No project comments yet.</div>
              ) : comments.map(comment => (
                <article key={comment.id} className="rounded-lg border border-border-cream bg-surface px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Avatar size="xs" initials={initials(comment.profiles?.full_name || comment.profiles?.email || 'Team member')} />
                    <div>
                      <p className="text-xs font-semibold text-deep-100">{comment.profiles?.full_name || comment.profiles?.email || 'Team member'}</p>
                      <p className="text-[11px] text-deep-400">{formatDateTime(comment.created_at)}</p>
                    </div>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-deep-300">{comment.body}</p>
                </article>
              ))}
            </div>
          </Card>
        </main>

        <aside className="space-y-5">
          <Card>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-accent" />
                <div>
                  <h2 className="text-sm font-bold text-deep-50">{isIndividualProject ? 'Project Owner' : 'Team Workload'}</h2>
                  <p className="mt-1 text-xs text-deep-400">{isIndividualProject ? 'Student owner and task load.' : 'Assignees and task load.'}</p>
                </div>
              </div>
              {!isIndividualProject && canManageActiveProject && (
                <Button color="secondary" size="sm" iconLeading={Plus} onClick={() => setShowInviteForm(value => !value)}>
                  Invite
                </Button>
              )}
            </div>

            {!isIndividualProject && showInviteForm && canManageActiveProject && (
              <div className="mb-4 rounded-lg border border-border-cream bg-surface-warm/30 p-3">
                <div className="grid gap-2">
                  <Select
                    aria-label="Student to invite"
                    placeholder="Select a student"
                    selectedKey={inviteForm.userId || null}
                    onSelectionChange={key => setInviteForm(form => ({ ...form, userId: key ? String(key) : '' }))}
                  >
                    {inviteCandidates.map(student => (
                      <SelectItem key={student.id} id={student.id} label={student.full_name || student.email || 'Student'} />
                    ))}
                  </Select>
                  <Select
                    aria-label="Project member role"
                    selectedKey={inviteForm.role}
                    onSelectionChange={key => setInviteForm(form => ({ ...form, role: key as InviteForm['role'] }))}
                  >
                    <SelectItem id="member" label="Member" />
                    {canDirectAssignLeader && <SelectItem id="manager" label="Group Leader" />}
                  </Select>
                </div>
                {inviteCandidates.length === 0 && <p className="mt-2 text-[11px] text-deep-400">All available students are already on this project.</p>}
                <Button color="primary" size="sm" className="mt-2" onClick={inviteMember} isDisabled={saving || !inviteForm.userId}>
                  Add Member
                </Button>
              </div>
            )}

            <div className="space-y-2">
              {visibleMembers.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border-warm bg-surface px-4 py-6 text-center text-xs text-deep-400">No team members yet.</div>
              ) : visibleMembers.map(member => {
                const name = member.profiles?.full_name || member.profiles?.email || 'Team member'
                const assigned = tasks.filter(task => task.assigned_to === member.user_id)
                const done = assigned.filter(task => task.status === 'completed').length
                return (
                  <div key={member.id} className="rounded-lg border border-border-cream bg-surface px-3 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar size="md" initials={initials(name)} className={`${roleAccent.softBg} ${roleAccent.softFg}`} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-deep-100">{name}</p>
                        <p className="text-[10px] text-deep-400">{projectRoleLabel(member.role, member.profiles?.role, project.project_type)}</p>
                        {!isIndividualProject && isGroupLeader(member) && <p className="text-[10px] font-semibold text-accent-dark">Current Group Leader</p>}
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className="text-[10px] text-deep-400">{done}/{assigned.length}</span>
                        {!isIndividualProject && canDirectAssignLeader && member.profiles?.role === 'student' && !isGroupLeader(member) && (
                          <button onClick={() => assignGroupLeader(member)} disabled={saving} className="rounded-md border border-border-warm px-2 py-1 text-[10px] font-semibold text-deep-300 transition-colors hover:text-accent disabled:opacity-60">
                            Set as Group Leader
                          </button>
                        )}
                        {!isIndividualProject && canRequestLeaderTransfer && member.profiles?.role === 'student' && !isGroupLeader(member) && (
                          pendingLeaderTransfer?.requested_to === member.user_id ? (
                            <Pill size="sm" color="coral">Transfer requested</Pill>
                          ) : (
                            <button onClick={() => requestLeaderTransfer(member)} disabled={saving || Boolean(pendingLeaderTransfer)} className="rounded-md border border-border-warm px-2 py-1 text-[10px] font-semibold text-deep-300 transition-colors hover:text-accent disabled:opacity-60">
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
            <div className="mb-4 flex items-center gap-2">
              <Activity className="h-4 w-4 text-accent" />
              <div>
                <h2 className="text-sm font-bold text-deep-50">Activity Feed</h2>
                <p className="mt-1 text-xs text-deep-400">Recent project movement.</p>
              </div>
            </div>
            <div className="space-y-3">
              {activity.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border-warm bg-surface px-4 py-6 text-center text-xs text-deep-400">No activity yet.</div>
              ) : activity.map(item => (
                <div key={item.id} className="flex gap-3 rounded-lg border border-border-cream bg-surface px-3 py-3">
                  {item.action === 'moved_task' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald" /> : <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />}
                  <div className="min-w-0">
                    <p className="text-xs text-deep-100">{item.profiles?.full_name || 'Team member'} {item.summary}</p>
                    <p className="mt-1 text-[10px] text-deep-400">{formatDateTime(item.created_at)}</p>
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
