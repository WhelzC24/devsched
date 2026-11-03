import './project-presentation.css'
import { Input as UiInput } from '@/components/ui/input'
import { Button as UiButton } from '@/components/ui/button'
import { ChatWorkspace } from '../chat/ChatWorkspace'
import { ProjectSubmissionControls } from './ProjectSubmissionControls'
import { ProjectReviewControls } from './ProjectReviewControls'
import type { ProjectReviewResult } from './projectWorkspaceTypes'
import { insertCreatedRecord } from '../../lib/createRecord'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Activity, Archive, ArrowLeft, CalendarDays, CheckCircle2, Clock, Loader2, Plus, RotateCcw, Trash2, Users, BookOpen, MessageSquare, Megaphone, LayoutGrid } from 'lucide-react'
import { toast } from 'sonner'
import useAuth from '../../hooks/useAuth'
import useOnlineStatus from '../../hooks/useOnlineStatus'
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh'
import { supabase } from '../../lib/supabase'
import { offlineStore } from '../../lib/offline/offlineStore'
import { getProfiles } from '../../lib/profilePii'
import ProjectBoard from '../../components/ProjectBoard'
import { Card } from '../../components/base/card/card'
import { Pill, type PillColor } from '../../components/base/badges/pill'
import { Button } from '../../components/base/buttons/button'
import { Input } from '../../components/base/input/input'
import { Textarea } from '../../components/base/textarea/textarea'
import { Select, SelectItem } from '../../components/base/select/select'
import { Label } from '../../components/base/input/label'
import { Avatar } from '../../components/base/avatar/avatar'
import { ProgressBar } from '../../components/base/progress-bar/progress-bar'
import { ROLE_ACCENT, type Role } from '../../components/navConfig'
import { deriveProjectStatus } from './projectStatus'
import { useProjectHealthClock } from './useProjectHealthClock'
import WorkspaceNavigation, { WorkspaceSection } from '../../components/WorkspaceNavigation'
import { projectSectionFromLocation, workspaceSectionHref } from '../courses/courseNavigation'
import { useCreationNavigation } from '../../hooks/useCreationNavigation'
import { formatAcademicDate, formatAcademicDateTime } from '../academic/sharedDateFormat'
import type { CourseSection, InviteForm, LeaderTransferRequest, Profile, Project, ProjectActivity, ProjectAnnouncement, ProjectComment, ProjectMember, ProjectQueryRow, ProjectSubmissionEvent, ProjectSubmissionResult, ProjectTask, TaskForm } from './projectWorkspaceTypes'
import { initialsFromName } from '../academic/sharedDisplay'
import { TaskAssigneeDetail } from '../tasks/TaskAssigneeDetail'
import { canEditProjectTask, canMoveProjectTask, projectCapabilities } from './projectPermissions'
import { ProjectTaskEditor, type ProjectTaskUpdate } from './ProjectTaskEditor'
import { ProjectComments } from './ProjectComments'
import { ProjectAnnouncements } from './ProjectAnnouncements'
import { useLinkedElementFocus } from '../tasks/taskNavigation'
import {
  cacheProjectWorkspaceSnapshot,
  queueProjectCommentCreate,
  queueProjectCommentDelete,
  queueProjectCommentUpdate,
  queueProjectTaskCreate,
  queueProjectTaskDelete,
  queueProjectTaskStatus,
  queueProjectTaskUpdate,
  type ProjectWorkspaceOfflineSnapshot,
} from './offlineProjectCommands'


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

type ProjectWorkspaceCache = ProjectWorkspaceOfflineSnapshot & {
  project: Project
  members: ProjectMember[]
  availableStudents: Profile[]
  announcements: ProjectAnnouncement[]
  activity: ProjectActivity[]
  leaderTransfers: LeaderTransferRequest[]
  submissionEvents?: ProjectSubmissionEvent[] | null
}

function projectWorkspaceResourceKey(projectId: string) {
  return `project-workspace:${projectId}`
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

function canRestoreCachedWorkspace(error: unknown) {
  if (error instanceof TypeError) return true
  if (!error || typeof error !== 'object') return false
  const { code, status } = error as { code?: unknown; status?: unknown }
  if (typeof status === 'number' && status >= 500 && status < 600) return true
  return (status === 0 || status == null) && (code === '' || code === 'PGRST000')
}

function workspaceQueryError(error: Error, status: number) {
  return Object.assign(error, { status })
}


export default function ProjectWorkspace() {
  const { projectId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const creationNavigation = useCreationNavigation({ accountId: user?.id, scopeKey: `project:${projectId}:${user?.role}` })
  const userId = user?.id
  const activeAccountId = useRef(userId)
  const loadVersion = useRef(0)
  const boardHeading = useRef<HTMLHeadingElement>(null)
  const confirmedSubmission = useRef<{ accountId: string; result: ProjectSubmissionResult; actorName: string | null; outcomeActorName: string | null } | null>(null)
  const confirmedReview = useRef<{ accountId: string; result: ProjectReviewResult } | null>(null)
  useLayoutEffect(() => {
    activeAccountId.current = userId
    confirmedSubmission.current = null
    confirmedReview.current = null
  }, [userId, projectId])
  const isOnline = useOnlineStatus()
  const [loading, setLoading] = useState(true)
  const [project, setProject] = useState<Project | null>(null)
  const [members, setMembers] = useState<ProjectMember[]>([])
  const [availableStudents, setAvailableStudents] = useState<Profile[]>([])
  const [tasks, setTasks] = useState<ProjectTask[]>([])
  const [comments, setComments] = useState<ProjectComment[]>([])
  const [announcements, setAnnouncements] = useState<ProjectAnnouncement[]>([])
  const [activity, setActivity] = useState<ProjectActivity[]>([])
  const [submissionEvents, setSubmissionEvents] = useState<ProjectSubmissionEvent[] | null>(null)
  const [leaderTransfers, setLeaderTransfers] = useState<LeaderTransferRequest[]>([])
  const [editingTask, setEditingTask] = useState<ProjectTask | null>(null)
  const [showTaskForm, setShowTaskForm] = useState(false)
  const [showInviteForm, setShowInviteForm] = useState(false)
  const [taskForm, setTaskForm] = useState<TaskForm>({ title: '', description: '', dueDate: '', priority: 'medium', assignedTo: '' })
  const [inviteForm, setInviteForm] = useState<InviteForm>({ userId: '', role: 'member' })
  const [saving, setSaving] = useState(false)
  const linkedTaskId = new URLSearchParams(location.search).get('task')
  const requestedSection = projectSectionFromLocation(location.search)
  const activeSection = requestedSection === 'chat' && project?.project_type === 'individual' ? 'overview' : requestedSection
  const chatScope = `${user?.id}:${projectId}`
  const [chatBadge, setChatBadge] = useState({ scope: '', count: 0 })
  const updateChatBadge = useCallback((count: number) => setChatBadge({ scope: chatScope, count }), [chatScope])
  const unreadChat = chatBadge.scope === chatScope ? chatBadge.count : 0

  const isArchived = Boolean(project?.archived_at || project?.course_sections?.archived_at)
  const courseSectionId = project?.section_id
  const isIndividualProject = project?.project_type === 'individual'
  const studentMembers = members.filter(member => member.profiles?.role === 'student')
  const groupLeader = studentMembers.find(member => member.role === 'manager')
    ?? studentMembers.find(member => member.role === 'owner')
  const currentUserMember = studentMembers.find(member => member.user_id === user?.id)
  const individualOwner = studentMembers.find(member => isIndividualProject && ['owner', 'manager'].includes(member.role || 'member'))
  const isStudentLeader = Boolean(!isIndividualProject && currentUserMember && isGroupLeader(currentUserMember))
  const isIndividualOwner = Boolean(isIndividualProject && individualOwner?.user_id === user?.id)
  const isResponsibleInstructor = Boolean(user?.role === 'instructor' && project?.course_sections?.instructor_id === user.id)
  const isLegacyInstructorCreator = Boolean(user?.role === 'instructor' && !project?.section_id && project?.created_by === user.id)
  const capabilities = projectCapabilities({
    actorRole: user?.role ?? 'student',
    isResponsibleInstructor,
    isLegacyInstructorCreator,
    isStudentLeader,
    isStudentMember: Boolean(currentUserMember),
    isIndividualOwner,
    isCourseProject: Boolean(project?.section_id),
    archived: isArchived,
    inactive: project?.status === 'inactive',
    submissionState: project?.submission_state,
  })
  const canUseWorkspace = capabilities.canView
  const canManageStandaloneLifecycle = Boolean(
    !project?.section_id
    && (user?.role === 'admin' || (user?.role === 'student' && project?.created_by === user.id)),
  )
  const canRequestLeaderTransfer = Boolean(!isIndividualProject && currentUserMember && capabilities.canTransferLeadership)
  const pendingLeaderTransfer = leaderTransfers.find(request => request.status === 'pending')
  const incomingLeaderTransfer = pendingLeaderTransfer?.requested_to === user?.id ? pendingLeaderTransfer : null
  const outgoingLeaderTransfer = pendingLeaderTransfer?.requested_by === user?.id ? pendingLeaderTransfer : null
  const completedCount = tasks.filter(task => task.status === 'completed').length
  const progress = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0
  const visibleMembers = isIndividualProject && individualOwner ? [individualOwner] : studentMembers
  const assignableMembers = isIndividualProject && individualOwner ? [individualOwner] : studentMembers
  const inviteCandidates = availableStudents.filter(student => !members.some(member => member.user_id === student.id))
  const healthNow = useProjectHealthClock()
  const statusInfo = deriveProjectStatus({ status: project?.status ?? null, archivedAt: project?.archived_at, submissionState: project?.submission_state, dueDate: project?.due_date ?? null, tasks }, healthNow)
  const roleAccent = ROLE_ACCENT[(user?.role as Role) ?? 'student']

  const clearWorkspace = useCallback(() => {
    setProject(null)
    setMembers([])
    setAvailableStudents([])
    setTasks([])
    setComments([])
    setAnnouncements([])
    setActivity([])
    setSubmissionEvents(null)
    setLeaderTransfers([])
  }, [])

  useLinkedElementFocus(
    `${location.key}:${linkedTaskId ?? ''}`,
    linkedTaskId ? `project-task-${linkedTaskId}` : null,
    !loading && Boolean(linkedTaskId && tasks.some(task => task.id === linkedTaskId)),
  )

  const preserveConfirmedSubmission = useCallback((snapshot: ProjectWorkspaceCache): ProjectWorkspaceCache => {
    const review = confirmedReview.current
    if (review && review.accountId === userId && review.result.project_id === snapshot.project.id && review.result.submission_revision >= (snapshot.project.submission_revision ?? 0)) {
      const result = review.result
      snapshot = { ...snapshot, project: { ...snapshot.project, submission_state: result.submission_state, submission_revision: result.submission_revision,
        submitted_by: result.submitted_by, submitted_at: result.submitted_at, review_outcome: result.review_outcome, review_revision: result.review_revision,
        review_feedback: result.review_feedback, reviewed_by: result.reviewed_by, reviewed_at: result.reviewed_at } }
    }
    const confirmed = confirmedSubmission.current
    if (!confirmed || confirmed.accountId !== userId || confirmed.result.project_id !== snapshot.project.id) return snapshot
    const { result, actorName } = confirmed
    const incomingRevision = snapshot.project.submission_revision ?? 0
    return {
      ...snapshot,
      project: incomingRevision > result.submission_revision ? snapshot.project : {
        ...snapshot.project, submission_state: result.submission_state, submission_revision: result.submission_revision,
        submitted_by: result.submitted_by, submitted_at: result.submitted_at, submitted_by_name: actorName,
      },
      submissionEvents: snapshot.submissionEvents == null ? snapshot.submissionEvents : [
        ...snapshot.submissionEvents.filter(event => event.id !== result.outcome.id),
        { ...result.outcome, actor_name: confirmed.outcomeActorName },
      ].sort((a, b) => b.submission_revision - a.submission_revision).slice(0, 20),
    }
  }, [userId])

  const loadWorkspace = useCallback(async (background = false) => {
    const accountId = userId
    const requestVersion = ++loadVersion.current
    const isCurrentLoad = () => loadVersion.current === requestVersion && activeAccountId.current === accountId

    if (!projectId || !accountId) {
      if (!isCurrentLoad()) return
      clearWorkspace()
      setLoading(false)
      return
    }
    if (!background) {
      setLoading(true)
      clearWorkspace()
    }

    try {
      const { data: projectData, error: projectError, status: projectStatus } = await supabase
        .from('projects')
        .select('id, name, description, status, due_date, archived_at, project_type, section_id, created_by, submission_state, submission_revision, submitted_by, submitted_at, review_outcome, review_revision, review_feedback, reviewed_by, reviewed_at, course_sections(id, name, code, year_level, section, instructor_id, archived_at)')
        .eq('id', projectId)
        .single()

      if (!isCurrentLoad()) return
      if (projectError) throw workspaceQueryError(projectError, projectStatus)

      const projectRow = projectData as unknown as ProjectQueryRow
      const ownerId = projectRow.created_by
      const studentsPromise = projectRow.section_id
        ? Promise.resolve({ data: [], error: null })
        : supabase.from('profiles').select('id, role').eq('role', 'student')
      const [membersResult, studentsResult, tasksResult, commentsResult, announcementsResult, activityResult, transferResult, submissionResult] = await Promise.all([
        supabase
          .from('project_members')
          .select('id, project_id, user_id, role, joined_at')
          .eq('project_id', projectId)
          .order('joined_at', { ascending: true }),
        studentsPromise,
        supabase
          .from('tasks')
          .select('id, title, description, status, priority, due_date, assigned_to, created_by, updated_at')
          .eq('project_id', projectId)
          .order('created_at', { ascending: true }),
        supabase
          .from('project_comments')
          .select('id, body, created_at, updated_at, author_id')
          .eq('project_id', projectId)
          .order('created_at', { ascending: false })
          .limit(20),
        supabase
          .from('project_announcements')
          .select('id, project_id, title, body, created_at, updated_at, author_id')
          .eq('project_id', projectId)
          .order('created_at', { ascending: false }),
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
        supabase.from('project_submission_events').select('id, project_id, operation_id, actor_id, action, expected_revision, submission_revision, completed_tasks, cancelled_tasks, created_at').eq('project_id', projectId).order('submission_revision', { ascending: false }).limit(20),
      ])

      if (!isCurrentLoad()) return
      if (membersResult.error) throw workspaceQueryError(membersResult.error, membersResult.status)
      if (studentsResult.error) throw workspaceQueryError(studentsResult.error, studentsResult.status)
      if (tasksResult.error) throw workspaceQueryError(tasksResult.error, tasksResult.status)
      if (commentsResult.error) throw workspaceQueryError(commentsResult.error, commentsResult.status)
      if (announcementsResult.error) throw workspaceQueryError(announcementsResult.error, announcementsResult.status)
      if (activityResult.error) throw workspaceQueryError(activityResult.error, activityResult.status)
      if (transferResult.error) throw workspaceQueryError(transferResult.error, transferResult.status)

      const rawMembers = (membersResult.data ?? []) as unknown as ProjectMember[]
      const availableStudentIds = ((studentsResult.data ?? []) as Array<{ id: string }>).map(row => row.id)
      const rawTasks = (tasksResult.data ?? []) as unknown as ProjectTask[]
      const rawComments = (commentsResult.data ?? []) as unknown as ProjectComment[]
      const rawAnnouncements = (announcementsResult.data ?? []) as unknown as ProjectAnnouncement[]
      const rawActivity = (activityResult.data ?? []) as unknown as ProjectActivity[]
      const rawTransfers = (transferResult.data ?? []) as unknown as LeaderTransferRequest[]
      const rawSubmissions = (submissionResult.data ?? []) as unknown as ProjectSubmissionEvent[]
      const profilesById = await getProfiles([
        ownerId,
        projectRow.submitted_by,
        ...rawSubmissions.map(event => event.actor_id),
        ...rawMembers.map(member => member.user_id),
        ...rawTasks.map(task => task.assigned_to),
        ...rawComments.map(comment => comment.author_id),
        ...rawAnnouncements.map(announcement => announcement.author_id),
        ...rawActivity.map(item => item.actor_id),
        ...rawTransfers.flatMap(request => [request.requested_by, request.requested_to]),
        ...availableStudentIds,
      ])
      if (!isCurrentLoad()) return
      const availableStudentRows: Profile[] = availableStudentIds
        .flatMap(id => {
          const profile = profilesById.get(id)
          return profile?.role === 'student' ? [profile] : []
        })
        .sort((a, b) => (a.full_name || a.email || '').localeCompare(b.full_name || b.email || ''))

      const freshWorkspace: ProjectWorkspaceCache = preserveConfirmedSubmission({
        project: { ...projectRow, submitted_by_name: projectRow.submitted_by ? profilesById.get(projectRow.submitted_by)?.full_name ?? null : null, project_type: projectRow.project_type === 'individual' ? 'individual' : 'group', course_sections: singleCourse(projectRow.course_sections), profiles: profilesById.get(ownerId) ?? null },
        members: rawMembers.map(member => ({ ...member, profiles: profilesById.get(member.user_id) ?? null })),
        availableStudents: availableStudentRows,
        tasks: rawTasks.map(task => ({ ...task, profiles: task.assigned_to ? profilesById.get(task.assigned_to) ?? null : null })),
        comments: rawComments.map(comment => ({ ...comment, profiles: profilesById.get(comment.author_id) ?? null })),
        announcements: rawAnnouncements.map(announcement => ({ ...announcement, profiles: profilesById.get(announcement.author_id) ?? null })),
        submissionEvents: submissionResult.error ? null : rawSubmissions.map(event => ({ ...event, actor_name: event.actor_id ? profilesById.get(event.actor_id)?.full_name ?? null : null })),
        activity: rawActivity.map(item => ({ ...item, profiles: item.actor_id ? profilesById.get(item.actor_id) ?? null : null })),
        leaderTransfers: rawTransfers.map(request => ({
        ...request,
        requester: profilesById.get(request.requested_by) ?? null,
        replacement: profilesById.get(request.requested_to) ?? null,
        })),
      })
      let workspace = freshWorkspace
      if (accountId) {
        try {
          workspace = await cacheProjectWorkspaceSnapshot(offlineStore, accountId, projectWorkspaceResourceKey(projectId), freshWorkspace)
          if (!isCurrentLoad()) return
        } catch {
          // Cached data is an enhancement. A browser that blocks IndexedDB must
          // still be able to use the online project workspace.
        }
      }
      if (!isCurrentLoad()) return
      setProject(workspace.project)
      setMembers(workspace.members)
      setAvailableStudents(workspace.availableStudents)
      setTasks(workspace.tasks)
      setComments(workspace.comments)
      setAnnouncements(workspace.announcements)
      setActivity(workspace.activity)
      setSubmissionEvents(workspace.submissionEvents ?? null)
      setLeaderTransfers(workspace.leaderTransfers)
    } catch (error) {
      if (!isCurrentLoad()) return
      if (!canRestoreCachedWorkspace(error)) {
        clearWorkspace()
        void offlineStore.removeResource(accountId, projectWorkspaceResourceKey(projectId)).catch(() => undefined)
        toast.error('Project workspace failed to load', {
          description: error instanceof Error ? error.message : 'This project is no longer available.',
        })
        return
      }
      let cached: Awaited<ReturnType<typeof offlineStore.loadResource<ProjectWorkspaceCache>>>
      if (accountId) {
        try {
          cached = await offlineStore.loadResource<ProjectWorkspaceCache>(accountId, projectWorkspaceResourceKey(projectId))
        } catch {
          cached = undefined
        }
      }
      if (!isCurrentLoad()) return
      if (cached) {
        cached.value = preserveConfirmedSubmission(cached.value)
        setProject(cached.value.project)
        setMembers(cached.value.members)
        setAvailableStudents(cached.value.availableStudents)
        setTasks(cached.value.tasks)
        setComments(cached.value.comments)
        setAnnouncements(cached.value.announcements)
        setActivity(cached.value.activity)
        setSubmissionEvents(cached.value.submissionEvents ?? null)
        setLeaderTransfers(cached.value.leaderTransfers)
      } else {
        if (!background) clearWorkspace()
        toast.error('Project workspace failed to load', {
          description: error instanceof Error ? error.message : 'Please try again.',
        })
      }
    } finally {
      if (isCurrentLoad()) setLoading(false)
    }
  }, [clearWorkspace, preserveConfirmedSubmission, projectId, userId])

  useEffect(() => {
    const loadVersionRef = loadVersion
    void Promise.resolve().then(() => loadWorkspace())
    return () => { loadVersionRef.current++ }
  }, [loadWorkspace])

  useEffect(() => {
    const refreshAfterSync = () => { void loadWorkspace(true) }
    window.addEventListener('devsched-offline-sync-updated', refreshAfterSync)
    window.addEventListener('devsched-offline-sync-discarded', refreshAfterSync)
    return () => {
      window.removeEventListener('devsched-offline-sync-updated', refreshAfterSync)
      window.removeEventListener('devsched-offline-sync-discarded', refreshAfterSync)
    }
  }, [loadWorkspace])

  const realtimeSubscriptions = useMemo(() => projectId ? [
    { table: 'projects', filter: `id=eq.${projectId}` },
    ...(courseSectionId ? [{ table: 'course_sections', filter: `id=eq.${courseSectionId}` }] : []),
    { table: 'project_submission_events', filter: `project_id=eq.${projectId}` },
    { table: 'project_review_events', filter: `project_id=eq.${projectId}` },
    { table: 'project_members', filter: `project_id=eq.${projectId}` },
    { table: 'tasks', filter: `project_id=eq.${projectId}` },
    { table: 'project_comments', filter: `project_id=eq.${projectId}` },
    { table: 'project_announcements', filter: `project_id=eq.${projectId}` },
    { table: 'project_activity', filter: `project_id=eq.${projectId}` },
    { table: 'project_leader_transfer_requests', filter: `project_id=eq.${projectId}` },
  ] : [], [projectId, courseSectionId])

  useRealtimeRefresh({
    channelName: projectId ? `project-workspace:${projectId}` : null,
    subscriptions: realtimeSubscriptions,
    onRefresh: () => loadWorkspace(true),
  })

  async function logActivity(action: string, summary: string) {
    if (!isOnline || !projectId || !user?.id) return
    await supabase.from('project_activity').insert({ project_id: projectId, actor_id: user.id, action, summary })
  }

  function workspaceSnapshot(): ProjectWorkspaceCache {
    if (!project) throw new Error('Project workspace is unavailable.')
    return { project, members, availableStudents, tasks, comments, announcements, activity, leaderTransfers, submissionEvents }
  }

  async function createTask() {
    if (!projectId || !user?.id || !taskForm.title.trim() || !capabilities.canCreateTask) return
    const context = creationNavigation.begin(JSON.stringify(['task', taskForm]))
    let createdId: string | null = null
    setSaving(true)
    try {
      try {
        const result = await queueProjectTaskCreate({
          accountId: user.id, projectId, authorId: user.id, title: taskForm.title,
          description: taskForm.description, priority: taskForm.priority,
          dueDate: taskForm.dueDate || null, assignedTo: taskForm.assignedTo || null,
          snapshot: workspaceSnapshot(),
        })
        setTasks(current => [...current, result.task])
        createdId = result.task.id
        toast.success(isOnline ? 'Project task saved' : 'Project task saved locally')
      } catch (cacheError) {
        if (!isOnline) throw cacheError
        createdId = context.ids[0]
        await insertCreatedRecord('tasks', {
          id: createdId,
          project_id: projectId, created_by: user.id, title: taskForm.title.trim(),
          description: taskForm.description.trim() || null, priority: taskForm.priority,
          due_date: taskForm.dueDate || null, assigned_to: taskForm.assignedTo || null, status: 'todo',
        })

        await logActivity('added_task', `added task "${taskForm.title.trim()}"`)
        toast.success('Project task added')
        void loadWorkspace(true)
      }
      setTaskForm({ title: '', description: '', dueDate: '', priority: 'medium', assignedTo: '' })
      setShowTaskForm(false)
      if (createdId) creationNavigation.reveal(context, { id: createdId, href: `${workspaceSectionHref(location.pathname, location.search, 'board')}&task=${encodeURIComponent(createdId)}`, elementId: `project-task-${createdId}`, label: 'Project task' })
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
    if (!task || !canMoveProjectTask(task, user?.id, capabilities)) {
      toast.error('You can only move tasks you created or are assigned to.')
      return
    }
    if (!projectId || !user?.id) return
    try {
      try {
        await queueProjectTaskStatus({
          accountId: user.id, projectId, task,
          status: newStatus as ProjectTask['status'], snapshot: workspaceSnapshot(),
        })
        setTasks(current => current.map(item => item.id === taskId ? { ...item, status: newStatus as ProjectTask['status'], offlineMutationState: 'pending' } : item))
      } catch (cacheError) {
        if (!isOnline) throw cacheError
        const { error, count } = await supabase.from('tasks').update({ status: newStatus }, { count: 'exact' }).eq('id', taskId).eq('updated_at', task.updated_at ?? '')
        if (error) throw error
        if (count !== 1) throw new Error('This task can no longer be updated.')
        setTasks(current => current.map(item => item.id === taskId ? { ...item, status: newStatus as ProjectTask['status'] } : item))
        void loadWorkspace(true)
      }
    } catch (error) {
      toast.error('Task status update failed', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    }
  }

  async function saveTask(taskId: string, updates: ProjectTaskUpdate) {
    const task = tasks.find(item => item.id === taskId)
    if (!task || !canEditProjectTask(task, user?.id, capabilities)) throw new Error('You cannot edit this task.')
    if (!projectId || !user?.id) throw new Error('Project workspace is unavailable.')
    try {
      await queueProjectTaskUpdate({ accountId: user.id, projectId, task, updates, snapshot: workspaceSnapshot() })
      setTasks(current => current.map(item => item.id === taskId ? { ...item, ...updates, offlineMutationState: 'pending' } : item))
    } catch (cacheError) {
      if (!isOnline) throw cacheError
      const { error, count } = await supabase.from('tasks').update(updates, { count: 'exact' }).eq('id', taskId).eq('updated_at', task.updated_at ?? '')
      if (error) throw error
      if (count !== 1) throw new Error('This task can no longer be edited.')
      setTasks(current => current.map(item => item.id === taskId ? { ...item, ...updates } : item))
      void loadWorkspace(true)
    }
  }

  async function deleteTask(taskId: string) {
    const task = tasks.find(item => item.id === taskId)
    if (!task || !canEditProjectTask(task, user?.id, capabilities)) throw new Error('You cannot delete this task.')
    if (!projectId || !user?.id) throw new Error('Project workspace is unavailable.')
    try {
      await queueProjectTaskDelete({ accountId: user.id, projectId, task, snapshot: workspaceSnapshot() })
      setTasks(current => current.filter(item => item.id !== taskId))
    } catch (cacheError) {
      if (!isOnline) throw cacheError
      const { error, count } = await supabase.from('tasks').delete({ count: 'exact' }).eq('id', taskId).eq('updated_at', task.updated_at ?? '')
      if (error) throw error
      if (count !== 1) throw new Error('This task changed or no longer exists.')
      setTasks(current => current.filter(item => item.id !== taskId))
      void loadWorkspace(true)
    }
  }

  async function addComment(body: string) {
    if (!projectId || !user?.id || !capabilities.canComment || isArchived) throw new Error('Comments are unavailable.')
    const context = creationNavigation.begin(JSON.stringify(['comment', body]))
    let createdId: string | null = null
    try {
      const result = await queueProjectCommentCreate({ accountId: user.id, projectId, authorId: user.id, body, snapshot: workspaceSnapshot() })
      setComments(current => [result.comment, ...current])
      createdId = result.comment.id
    } catch (cacheError) {
      if (!isOnline) throw cacheError
      createdId = context.ids[0]
      await insertCreatedRecord('project_comments', { id: createdId, project_id: projectId, author_id: user.id, body })

      await logActivity('commented', 'posted a project comment')
      void loadWorkspace(true)
    }
    if (createdId) creationNavigation.reveal(context, { id: createdId, href: `${workspaceSectionHref(location.pathname, location.search, 'comments')}#project-comment-${createdId}`, elementId: `project-comment-${createdId}`, label: 'Comment' })
  }

  async function inviteMember() {
    if (!isOnline) {
      toast.error('Requires an internet connection to add a project member.')
      return
    }
    if (!projectId || !user?.id || !inviteForm.userId || !capabilities.canManageMembersInWorkspace) return
    const invitedStudent = inviteCandidates.find(student => student.id === inviteForm.userId)
    if (!invitedStudent) return

    setSaving(true)
    try {
      const { error } = await supabase.from('project_members').insert({
        project_id: projectId,
        user_id: invitedStudent.id,
        role: 'member',
      })
      if (error) throw error
      await logActivity('added_member', `added ${invitedStudent.full_name || invitedStudent.email || 'a student'} as Member`)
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

  async function updateComment(commentId: string, body: string) {
    if (isArchived || !capabilities.canComment) throw new Error('Restore the project before editing comments.')
    const comment = comments.find(item => item.id === commentId)
    if (!comment || comment.author_id !== user?.id) throw new Error('You cannot edit this comment.')
    if (!projectId || !user?.id) throw new Error('Project workspace is unavailable.')
    try {
      const result = await queueProjectCommentUpdate({ accountId: user.id, projectId, comment, body, snapshot: workspaceSnapshot() })
      setComments(current => current.map(item => item.id === commentId ? { ...item, body: result.comment.body, offlineMutationState: 'pending' } : item))
    } catch (cacheError) {
      if (!isOnline) throw cacheError
      const { error, count } = await supabase.from('project_comments').update({ body }, { count: 'exact' }).eq('id', commentId).eq('updated_at', comment.updated_at ?? '')
      if (error) throw error
      if (count !== 1) throw new Error('This comment changed or no longer exists.')
      setComments(current => current.map(item => item.id === commentId ? { ...item, body } : item))
      void loadWorkspace(true)
    }
  }

  async function deleteComment(commentId: string) {
    if (isArchived || !capabilities.canComment) throw new Error('Restore the project before deleting comments.')
    const comment = comments.find(item => item.id === commentId)
    if (!comment || comment.author_id !== user?.id) throw new Error('You cannot delete this comment.')
    if (!projectId || !user?.id) throw new Error('Project workspace is unavailable.')
    try {
      await queueProjectCommentDelete({ accountId: user.id, projectId, comment, snapshot: workspaceSnapshot() })
      setComments(current => current.filter(item => item.id !== commentId))
    } catch (cacheError) {
      if (!isOnline) throw cacheError
      const { error, count } = await supabase.from('project_comments').delete({ count: 'exact' }).eq('id', commentId).eq('updated_at', comment.updated_at ?? '')
      if (error) throw error
      if (count !== 1) throw new Error('This comment changed or no longer exists.')
      setComments(current => current.filter(item => item.id !== commentId))
      void loadWorkspace(true)
    }
  }

  async function requestLeaderTransfer(nextLeader: ProjectMember) {
    if (!isOnline) {
      toast.error('Requires an internet connection to request a leadership transfer.')
      return
    }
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
    if (!isOnline) {
      toast.error('Requires an internet connection to respond to a leadership transfer.')
      return
    }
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
    if (!isOnline) {
      toast.error('Requires an internet connection to cancel a leadership transfer.')
      return
    }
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
    if (!isOnline) {
      toast.error('Requires an internet connection to update a project.')
      return
    }
    if (!projectId || !canManageStandaloneLifecycle) return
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
    if (!isOnline) {
      toast.error('Requires an internet connection to delete a project.')
      return
    }
    if (!projectId || !canManageStandaloneLifecycle) return
    if (!window.confirm('Delete this project permanently? This also removes its project board tasks.')) return

    setSaving(true)
    try {
      const { error } = await supabase.from('projects').delete().eq('id', projectId)
      if (error) throw error
      toast.success('Project deleted')
      navigate('/projects')
    } catch (error) {
      toast.error('Project was not deleted', { description: error instanceof Error ? error.message : 'Please archive it first or try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function acceptReview(result: ProjectReviewResult) {
    if (!userId || activeAccountId.current !== userId || result.project_id !== projectId) return
    loadVersion.current++
    if (!confirmedReview.current || confirmedReview.current.result.submission_revision <= result.submission_revision) confirmedReview.current = { accountId: userId, result }
    const snapshot = preserveConfirmedSubmission(workspaceSnapshot())
    setProject(snapshot.project)
    try {
      await offlineStore.saveResourceWithMutations(userId, projectWorkspaceResourceKey(result.project_id), snapshot,
        (value, _mutations, cached) => preserveConfirmedSubmission(cached ?? value))
    } catch { /* A saved review remains authoritative if optional local caching fails. */ }
    if (activeAccountId.current !== userId || confirmedReview.current?.result.project_id !== projectId) return
    toast.success(result.replayed ? 'Review was already saved; current project state refreshed' : result.review_outcome === 'accepted' ? 'Project accepted' : 'Project returned for revision')
    await loadWorkspace(true)
  }

  async function acceptSubmission(result: ProjectSubmissionResult) {
    if (!userId || activeAccountId.current !== userId || result.project_id !== projectId) return
    loadVersion.current++
    const previous = confirmedSubmission.current
    if (!previous || previous.accountId !== userId || previous.result.project_id !== projectId || previous.result.submission_revision <= result.submission_revision) {
      confirmedSubmission.current = {
        accountId: userId, result,
        actorName: members.find(member => member.user_id === result.submitted_by)?.profiles?.full_name ?? null,
        outcomeActorName: members.find(member => member.user_id === result.outcome.actor_id)?.profiles?.full_name ?? null,
      }
    }
    const snapshot = preserveConfirmedSubmission(workspaceSnapshot())
    setProject(snapshot.project)
    setSubmissionEvents(snapshot.submissionEvents ?? null)
    try {
      // Patch the latest cached value atomically so pending task/comment edits survive.
      await offlineStore.saveResourceWithMutations(userId, projectWorkspaceResourceKey(result.project_id), snapshot,
        (value, _mutations, cached) => preserveConfirmedSubmission(cached ?? value))
    } catch {
      // A committed transition remains authoritative even when local storage fails.
    }
    if (activeAccountId.current !== userId || confirmedSubmission.current?.result.project_id !== projectId) return
    toast.success(result.submission_state === 'submitted' ? 'Project submitted' : 'Project unsubmitted')
    await loadWorkspace(true)
  }

  if (loading) {
    return (
      <div className="tw:flex tw:items-center tw:justify-center" style={{ minHeight: '40vh', fontSize: '0.875rem', color: 'var(--muted-foreground)' }}>
        <Loader2 size={16} className="tw:mr-2 tw:animate-spin"  />
        Loading project workspace...
      </div>
    )
  }

  if (!project) {
    return (
      <div className="tw:rounded-lg tw:border tw:border-dashed tw:p-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
        <p className="tw:mb-0 tw:text-sm tw:font-medium" style={{ color: 'var(--foreground)' }}>Project not found</p>
        <Link to="/projects" className="tw:mt-4 tw:inline-flex tw:font-semibold tw:no-underline" style={{ fontSize: '0.75rem', color: 'var(--primary)' }}>Back to projects</Link>
      </div>
    )
  }

  return (
    <div data-ds-ui="" className="ds-project-page tw:flex tw:flex-col tw:gap-8">
      {editingTask && <ProjectTaskEditor task={editingTask} members={assignableMembers} onSave={saveTask} onDelete={deleteTask} onClose={() => setEditingTask(null)} focusFallbackRef={boardHeading} disabledReason={project.submission_state === 'submitted' ? 'Project is submitted. Unsubmit before saving task changes.' : !capabilities.canCreateTask ? 'Task editing is unavailable with your current permissions.' : undefined} />}
      <Card>
        <Link to={user?.role === 'instructor' ? '/instructor-dashboard?tab=projects' : '/projects'} className="tw:mb-6 tw:inline-flex tw:items-center tw:gap-2 tw:font-semibold tw:no-underline" style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>
          <ArrowLeft style={{ width: 14, height: 14 }} />
          Back to projects
        </Link>
        <div className="tw:flex tw:flex-col tw:xl:flex-row tw:gap-6 tw:xl:items-end tw:xl:justify-between">
          <div style={{ minWidth: 0 }}>
            <Pill color={isIndividualProject ? 'purple' : 'coral'} size="sm" uppercase>
              {isIndividualProject ? 'Individual Project Workspace' : 'Group Project Workspace'}
            </Pill>
            <h2 id={`project-${project.id}`} tabIndex={-1} className="tw:mt-4 tw:text-3xl tw:font-semibold tw:mb-0" style={{ letterSpacing: '-.025em', color: 'var(--foreground)' }}>{project.name}</h2>
            <p className="tw:mt-1 tw:mb-0" style={{ maxWidth: '42rem', fontSize: 'var(--text-sm)', color: 'var(--muted-foreground)' }}>{project.description || (isIndividualProject ? 'Solo project board, milestones, comments, activity, and workload tracking.' : 'Team board, milestones, comments, activity, and workload tracking.')}</p>
            <div className="tw:mt-4 tw:flex tw:flex-wrap tw:gap-2">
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
                <Pill size="sm" color="gold" className="tw:max-w-full tw:whitespace-normal tw:[overflow-wrap:anywhere]">Course: {courseName(project.course_sections)}</Pill>
              </Link>
              <Pill size="sm" color="neutral">Year: {project.course_sections?.year_level || 'No year'}</Pill>
              <Pill size="sm" color="neutral">Section: {project.course_sections?.section || 'No section'}</Pill>
              <Pill size="sm" color="neutral" dot>Due {formatAcademicDate(project.due_date)}</Pill>
              <Pill title={statusInfo.reason} size="sm" color={isArchived ? 'neutral' : statusInfo.color} uppercase dot>{isArchived ? 'Archived' : statusInfo.label}</Pill>
            </div>
          </div>
          <div className="tw:flex tw:flex-col tw:gap-4">
            {canManageStandaloneLifecycle && (
              <div className="tw:flex tw:flex-wrap tw:justify-start tw:xl:justify-end tw:gap-2">
                <Button color="secondary" size="sm" iconLeading={isArchived ? RotateCcw : Archive} onClick={() => void setArchived(!isArchived)} isDisabled={!isOnline || saving} title={!isOnline ? 'Requires an internet connection.' : undefined}>
                  {isArchived ? 'Restore Project' : 'Archive Project'}
                </Button>
                <Button color="tertiary-destructive" size="sm" iconLeading={Trash2} onClick={() => void deleteProject()} isDisabled={!isOnline || saving} title={!isOnline ? 'Requires an internet connection.' : undefined}>
                  Delete Project
                </Button>
              </div>
            )}
            <div className="ds-project-grid ds-project-cols-3 ds-project-gap-2 tw:text-center">
              <div className="tw:rounded-lg tw:px-4 tw:py-2" style={{ backgroundColor: 'color-mix(in srgb, var(--muted) 60%, transparent)' }}>
                <div className="tw:font-semibold" style={{ fontSize: '1.125rem', color: 'var(--foreground)' }}>{progress}%</div>
                <div className="tw:uppercase" style={{ fontSize: '.75rem', letterSpacing: '0.05em', color: 'var(--muted-foreground)' }}>Progress</div>
              </div>
              <div className="tw:rounded-lg tw:px-4 tw:py-2" style={{ backgroundColor: 'color-mix(in srgb, var(--muted) 60%, transparent)' }}>
                <div className="tw:font-semibold" style={{ fontSize: '1.125rem', color: 'var(--foreground)' }}>{tasks.length}</div>
                <div className="tw:uppercase" style={{ fontSize: '.75rem', letterSpacing: '0.05em', color: 'var(--muted-foreground)' }}>Tasks</div>
              </div>
              <div className="tw:rounded-lg tw:px-4 tw:py-2" style={{ backgroundColor: 'color-mix(in srgb, var(--muted) 60%, transparent)' }}>
                <div className="tw:font-semibold" style={{ fontSize: '1.125rem', color: 'var(--foreground)' }}>{visibleMembers.length}</div>
                <div className="tw:uppercase" style={{ fontSize: '.75rem', letterSpacing: '0.05em', color: 'var(--muted-foreground)' }}>{isIndividualProject ? 'Owner' : 'Members'}</div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {userId && <ProjectSubmissionControls key={`${userId}:${project.id}`} accountId={userId} project={project}
        canSubmit={capabilities.canSubmit && studentMembers.filter(isGroupLeader).length === 1}
        canUnsubmit={capabilities.canUnsubmit && studentMembers.filter(isGroupLeader).length === 1}
        onTransition={acceptSubmission} history={submissionEvents ?? undefined} historyUnavailable={submissionEvents === null} onRefreshHistory={() => loadWorkspace(true)} />}
      {userId && project.section_id && <ProjectReviewControls key={`review:${userId}:${project.id}`} accountId={userId} project={project}
        canReview={capabilities.canAdministerFromCourse && !isArchived && project.status !== 'inactive'} onReviewed={acceptReview} onRefresh={() => loadWorkspace(true)} />}

      {isArchived && (
        <Card variant="gold" noPadding className="tw:px-6 tw:py-4" style={{ fontSize: '0.75rem', color: 'var(--warning-foreground)' }}>
          This project is archived. Restore it before continuing active collaboration.
        </Card>
      )}

      {!isOnline && (
        <Card variant="gold" noPadding className="tw:px-6 tw:py-4" style={{ fontSize: '0.75rem', color: 'var(--warning-foreground)' }}>
          Project task and comment changes will be saved locally and synced when you reconnect. Announcements and project membership changes still require an internet connection.
        </Card>
      )}

      {!isIndividualProject && pendingLeaderTransfer && !isArchived && (
        <Card variant="coral" noPadding className="tw:px-6 tw:py-4" style={{ fontSize: '0.75rem', color: 'var(--foreground)' }}>
          <div className="tw:flex tw:flex-col tw:gap-4 tw:md:flex-row tw:md:items-center tw:md:justify-between">
            <p className="tw:mb-0">
              Leadership transfer requested from {pendingLeaderTransfer.requester?.full_name || 'current Group Leader'} to {pendingLeaderTransfer.replacement?.full_name || 'replacement student'}.
            </p>
            {incomingLeaderTransfer && (
              <div className="tw:flex tw:gap-2">
                <Button color="primary" size="sm" onClick={() => void respondToLeaderTransfer(incomingLeaderTransfer, true)} isDisabled={!isOnline || saving} title={!isOnline ? 'Requires an internet connection.' : undefined}>Accept Leadership</Button>
                <Button color="secondary" size="sm" onClick={() => void respondToLeaderTransfer(incomingLeaderTransfer, false)} isDisabled={!isOnline || saving} title={!isOnline ? 'Requires an internet connection.' : undefined}>Decline</Button>
              </div>
            )}
            {outgoingLeaderTransfer && (
              <Button color="secondary" size="sm" onClick={() => void cancelLeaderTransfer(outgoingLeaderTransfer)} isDisabled={!isOnline || saving} title={!isOnline ? 'Requires an internet connection.' : undefined}>Cancel Request</Button>
            )}
          </div>
        </Card>
      )}

      {!canUseWorkspace && (
        <Card variant="gold" noPadding className="tw:px-6 tw:py-4" style={{ fontSize: '0.75rem', color: 'var(--warning-foreground)' }}>
          You can view the project summary, but project collaboration actions are limited to assigned team members.
        </Card>
      )}

      <div className="workspace-layout">
        <WorkspaceNavigation label="Project sections" activeId={activeSection} items={[
          { id: 'overview', label: 'Overview', icon: BookOpen },
          { id: 'board', label: 'Board', icon: LayoutGrid, count: tasks.length },
          { id: 'comments', label: 'Comments', icon: MessageSquare, count: comments.length },
          { id: 'announcements', label: 'Announcements', icon: Megaphone, count: announcements.length },
          { id: 'activity', label: 'Activity', icon: Activity },
          { id: 'members', label: isIndividualProject ? 'Owner' : 'Members', icon: Users, count: visibleMembers.length },
          ...(!isIndividualProject ? [{ id: 'chat', label: 'Chat', icon: MessageSquare, count: unreadChat || undefined }] : []),
        ].map(item => ({ ...item, href: workspaceSectionHref(location.pathname, location.search, item.id) }))} />
        <div className="workspace-content" key={`${user?.id}:${projectId}`}>
          <WorkspaceSection active={activeSection === 'overview'} label="Project overview">
            <Card>
              <h2 className="tw:font-semibold tw:mb-2 tw:text-sm">Project overview</h2>
              <p className="tw:mb-4 tw:text-muted-foreground">Use the board to organize work, comments for project feedback, and activity to follow changes.</p>
              <ProgressBar color="success" label="Project progress" showValue value={progress} />
              <Button className="tw:mt-4" href={workspaceSectionHref(location.pathname, location.search, 'board')}>Open board</Button>
            </Card>
          </WorkspaceSection>
          <WorkspaceSection active={activeSection === 'board'} label="Project board">
            <Card>
              <div className="tw:mb-6 tw:flex tw:items-center tw:justify-between tw:gap-4">
                <div>
                  <h2 ref={boardHeading} tabIndex={-1} className="tw:font-semibold tw:mb-0 tw:text-sm" style={{ color: 'var(--foreground)' }}>Project Board</h2>
                  <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>Monday-style task flow from backlog to done.</p>
                </div>
                {capabilities.canCreateTask && (
                  <Button color="primary" size="sm" iconLeading={Plus} onClick={() => setShowTaskForm(value => !value)}>
                    Add Task
                  </Button>
                )}
              </div>

              {showTaskForm && capabilities.canCreateTask && (
                <div className="tw:mb-6 tw:rounded-lg tw:border tw:p-4" style={{ borderColor: 'var(--border)', backgroundColor: 'color-mix(in srgb, var(--muted) 30%, transparent)' }}>
                  <div className="ds-project-grid ds-project-gap-3 ds-project-cols-1 ds-project-md-2">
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
                    <div className="tw:flex tw:flex-col tw:gap-1 tw:w-full">
                      <Label htmlFor="new-task-due-date">Due date</Label>
                      <UiInput
                        id="new-task-due-date"
                        type="date"
                        className=""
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
                    className="tw:mt-4"
                    value={taskForm.description}
                    onChange={e => setTaskForm(form => ({ ...form, description: e.target.value }))}
                  />
                  <div className="tw:mt-4 tw:flex tw:justify-end tw:gap-2">
                    <Button color="secondary" size="sm" onClick={() => setShowTaskForm(false)}>Cancel</Button>
                    <Button color="primary" size="sm" onClick={createTask} isDisabled={saving || !taskForm.title.trim()} isLoading={saving}>Save Task</Button>
                  </div>
                </div>
              )}

              <ProjectBoard
                tasks={tasks.map(t => ({ id: t.id, title: t.title, status: t.status, due_date: t.due_date, assigned_to: t.assigned_to, created_by: t.created_by }))}
                columns={boardColumns}
                focusedTaskId={linkedTaskId}
                canDragTask={(task) => canMoveProjectTask(task, user?.id, capabilities)}
                onStatusChange={handleTaskStatusChange}
                renderTaskDetails={(boardTask) => {
                  const task = tasks.find(item => item.id === boardTask.id)
                  if (!task) return null
                  const editable = canEditProjectTask(task, user?.id, capabilities)
                  const assignedToCurrentUser = task.assigned_to === user?.id
                  const accessLabel = assignedToCurrentUser ? 'Your task' : editable ? 'Manage' : 'View only'
                  return (
                    <div style={{ minWidth: 0 }}>
                      <div className="tw:flex tw:items-start tw:justify-between tw:gap-1">
                        <h4 className="tw:truncate tw:font-semibold tw:mb-0" style={{ fontSize: '0.75rem', lineHeight: '1.25rem', color: 'var(--foreground)' }}>{task.title}</h4>
                        <Pill size="sm" color={priorityPillColor[task.priority]} uppercase className="tw:shrink-0">{task.priority}</Pill>
                      </div>
                      {task.description && <p className="tw:mt-1 tw:mb-0" style={{ ...clamp2, fontSize: '.8125rem', lineHeight: '1.25rem', color: 'var(--muted-foreground)' }}>{task.description}</p>}
                      <div className="tw:mt-2 tw:flex tw:flex-wrap tw:items-center tw:gap-2" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>
                        <span className="tw:flex tw:items-center tw:gap-1"><CalendarDays style={{ width: 12, height: 12 }} />{formatAcademicDate(task.due_date)}</span>
                        <TaskAssigneeDetail
                          projectId={project.id}
                          projectSectionId={project.section_id}
                          assigneeName={task.profiles?.full_name || task.profiles?.email}
                          showOnPersonalProject
                        />
                        <Pill size="sm" color={assignedToCurrentUser ? 'success' : 'neutral'}>{accessLabel}</Pill>
                        {task.offlineMutationState && <Pill size="sm" color={task.offlineMutationState === 'needs-attention' ? 'error' : 'warning'}>{task.offlineMutationState === 'needs-attention' ? 'Sync issue' : 'Saving'}</Pill>}
                        {editable && <UiButton variant="outline" type="button" className="tw:text-sm tw:border tw:rounded-md tw:px-3 tw:py-2" aria-label={`Edit task: ${task.title}`} onClick={() => setEditingTask(task)}>Edit</UiButton>}
                      </div>
                    </div>
                  )
                }}
              />
            </Card>
          </WorkspaceSection>
          <WorkspaceSection active={activeSection === 'comments'} label="Project comments">
            <ProjectComments comments={comments} currentUserId={user?.id} canComment={capabilities.canComment && !isArchived} onCreate={addComment} onUpdate={updateComment} onDelete={deleteComment} onMutationError={() => loadWorkspace(true)} />
          </WorkspaceSection>
          <WorkspaceSection active={activeSection === 'announcements'} label="Project announcements">
            <ProjectAnnouncements projectId={project.id} announcements={announcements} canPublish={capabilities.canAnnounce && !isArchived} onRefresh={() => loadWorkspace(true)} />
          </WorkspaceSection>
          <WorkspaceSection active={activeSection === 'activity'} label="Project activity">
            <Card>
              <div className="tw:mb-6 tw:flex tw:items-center tw:gap-2">
                <Activity style={{ width: 16, height: 16, color: 'var(--primary)' }} />
                <div>
                  <h2 className="tw:font-semibold tw:mb-0 tw:text-sm" style={{ color: 'var(--foreground)' }}>Activity Feed</h2>
                  <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>Recent project movement.</p>
                </div>
              </div>
              <div className="tw:flex tw:flex-col tw:gap-4">
                {activity.length === 0 ? (
                  <div className="tw:rounded-lg tw:border tw:border-dashed tw:px-6 tw:py-4 tw:text-center" style={{ fontSize: '0.75rem', borderColor: 'var(--border)', backgroundColor: 'var(--card)', color: 'var(--muted-foreground)' }}>No activity yet.</div>
                ) : activity.map(item => (
                  <div key={item.id} className="tw:flex tw:gap-4 tw:rounded-lg tw:border tw:px-4 tw:py-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
                    {item.action === 'moved_task' ? <CheckCircle2 className="tw:shrink-0 tw:mt-1" style={{ width: 16, height: 16, color: 'var(--success-foreground)' }} /> : <Clock className="tw:shrink-0 tw:mt-1" style={{ width: 16, height: 16, color: 'var(--primary)' }} />}
                    <div style={{ minWidth: 0 }}>
                      <p className="tw:mb-0" style={{ fontSize: '0.75rem', color: 'var(--foreground)' }}>{item.profiles?.full_name || 'Team member'} {item.summary}</p>
                      <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>{formatAcademicDateTime(item.created_at)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </WorkspaceSection>
          <WorkspaceSection active={activeSection === 'members'} label="Project members">
            <Card>
              <div className="tw:mb-6 tw:flex tw:items-center tw:justify-between tw:gap-4">
                <div className="tw:flex tw:items-center tw:gap-2">
                  <Users style={{ width: 16, height: 16, color: 'var(--primary)' }} />
                  <div>
                    <h2 className="tw:font-semibold tw:mb-0 tw:text-sm" style={{ color: 'var(--foreground)' }}>{isIndividualProject ? 'Project Owner' : 'Team Workload'}</h2>
                    <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>{isIndividualProject ? 'Student owner and task load.' : 'Assignees and task load.'}</p>
                  </div>
                </div>
                {capabilities.canManageMembersInWorkspace && (
                  <Button color="secondary" size="sm" iconLeading={Plus} onClick={() => setShowInviteForm(value => !value)} isDisabled={!isOnline} title={!isOnline ? 'Requires an internet connection.' : undefined}>
                    Invite
                  </Button>
                )}
              </div>

              {showInviteForm && capabilities.canManageMembersInWorkspace && (
                <div className="tw:mb-6 tw:rounded-lg tw:border tw:p-4" style={{ borderColor: 'var(--border)', backgroundColor: 'color-mix(in srgb, var(--muted) 30%, transparent)' }}>
                  <Select
                    aria-label="Student to invite"
                    value={inviteForm.userId}
                    onChange={event => setInviteForm({ userId: event.target.value, role: 'member' })}
                  >
                    <option value="">Select a student</option>
                    {inviteCandidates.map(student => (
                      <SelectItem key={student.id} id={student.id} label={student.full_name || student.email || 'Student'} />
                    ))}
                  </Select>
                  {inviteCandidates.length === 0 && <p className="tw:mt-2 tw:mb-0" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>All available students are already on this project.</p>}
                  <Button color="primary" size="sm" className="tw:mt-2" onClick={inviteMember} isDisabled={!isOnline || saving || !inviteForm.userId} title={!isOnline ? 'Requires an internet connection.' : undefined}>
                    Add Member
                  </Button>
                </div>
              )}

              <div className="tw:flex tw:flex-col tw:gap-2">
                {visibleMembers.length === 0 ? (
                  <div className="tw:rounded-lg tw:border tw:border-dashed tw:px-6 tw:py-4 tw:text-center" style={{ fontSize: '0.75rem', borderColor: 'var(--border)', backgroundColor: 'var(--card)', color: 'var(--muted-foreground)' }}>No team members yet.</div>
                ) : visibleMembers.map(member => {
                  const name = member.profiles?.full_name || member.profiles?.email || 'Team member'
                  const assigned = tasks.filter(task => task.assigned_to === member.user_id)
                  const done = assigned.filter(task => task.status === 'completed').length
                  return (
                    <div key={member.id} className="tw:rounded-lg tw:border tw:px-4 tw:py-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
                      <div className="tw:flex tw:items-center tw:gap-4">
                        {/* `className` carries the role tint for the initials fallback. It is
                            dropped when a picture is shown, otherwise the tint would sit behind
                            a photo that already fills the circle. */}
                        <Avatar
                          size="md"
                          src={member.profiles?.avatar_url ?? undefined}
                          alt=""
                          initials={initialsFromName(name, 'PM')}
                          className={member.profiles?.avatar_url ? undefined : `${roleAccent.softBg} ${roleAccent.softFg}`}
                        />
                        <div className="tw:grow" style={{ minWidth: 0 }}>
                          <p className="tw:truncate tw:mb-0 tw:font-semibold" style={{ fontSize: '0.75rem', color: 'var(--foreground)' }}>{name}</p>
                          {/* One line, not two. `isGroupLeader` is true exactly when
                              `projectRoleLabel` already returns "Group Leader", so rendering both
                              printed "Group Leader" and "Current Group Leader" stacked. Emphasis
                              carries the distinction instead of a second line of text. */}
                          <p
                            className={`tw:mb-0 ${!isIndividualProject && isGroupLeader(member) ? 'fw-semibold' : ''}`}
                            style={{
                              fontSize: '.75rem',
                              color: !isIndividualProject && isGroupLeader(member) ? 'var(--primary)' : 'var(--muted-foreground)',
                            }}
                          >
                            {projectRoleLabel(member.role, member.profiles?.role, project.project_type)}
                          </p>
                        </div>
                        <div className="tw:flex tw:flex-col tw:items-end tw:gap-1">
                          <span style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>{done}/{assigned.length}</span>
                          {!isIndividualProject && canRequestLeaderTransfer && member.profiles?.role === 'student' && !isGroupLeader(member) && (
                            pendingLeaderTransfer?.requested_to === member.user_id ? (
                              <Pill size="sm" color="coral">Transfer requested</Pill>
                            ) : (
                              <UiButton variant="outline" onClick={() => requestLeaderTransfer(member)} disabled={!isOnline || saving || Boolean(pendingLeaderTransfer)} title={!isOnline ? 'Requires an internet connection.' : undefined} className="tw:rounded-md tw:border tw:font-semibold" style={{ padding: '4px 8px', fontSize: '.75rem', color: 'var(--muted-foreground)', borderColor: 'var(--border)' }}>
                                Request Transfer
                              </UiButton>
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>
          </WorkspaceSection>
          {user?.id && projectId && !isIndividualProject && <WorkspaceSection active={activeSection === 'chat'} label="Group chat">
            <ChatWorkspace accountId={user.id} scope={{ kind: 'project', id: projectId }} active={activeSection === 'chat'} onUnreadChange={updateChatBadge} />
          </WorkspaceSection>}
        </div>
      </div>
    </div>
  )
}
