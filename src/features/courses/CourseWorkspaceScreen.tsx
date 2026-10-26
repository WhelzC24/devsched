import { ChatWorkspace } from '../chat/ChatWorkspace'
import { ClassCodeCopy, CourseManagement } from './CourseManagement'
import { insertCreatedRecord } from '../../lib/createRecord'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, CheckCircle2, ExternalLink, FileText, Loader2, MessageSquare, Plus, Send, Users } from 'lucide-react'
import { toast } from 'sonner'
import useAuth from '../../hooks/useAuth'
import useOnlineStatus from '../../hooks/useOnlineStatus'
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh'
import { supabase } from '../../lib/supabase'
import { getProfiles } from '../../lib/profilePii'
import { Card } from '@/components/base/card/card'
import { Pill, type PillColor } from '@/components/base/badges/pill'
import { Button } from '@/components/base/buttons/button'
import { Input } from '@/components/base/input/input'
import { Textarea } from '@/components/base/textarea/textarea'
import { Select, SelectItem } from '@/components/base/select/select'
import { Checkbox } from '@/components/base/checkbox/checkbox'
import { Avatar } from '@/components/base/avatar/avatar'
import { ProgressBar } from '@/components/base/progress-bar/progress-bar'
import { formatAcademicDate, formatAcademicDateTime } from '../academic/sharedDateFormat'
import type { AssignmentForm, AssignmentSubmission, CourseMaterial, CoursePost, CourseProject, CourseSection, CourseTask, Enrollment, ProjectActivitySummary, ProjectForm, ProjectMemberSummary, ProjectTaskSummary, StudentProgress } from './courseWorkspaceTypes'
import { CourseProjectAdministration } from './CourseProjectAdministration'
import { createCourseProjectWithRoster, createIndividualCourseProjects, persistCourseProjectRoster } from './courseProjectRoster'
import { initialsFromName } from '../academic/sharedDisplay'
import { assignmentIdFromHash, useLinkedElementFocus } from '../tasks/taskNavigation'
import AssignmentEditor from './AssignmentEditor'
import { reviewCourseSubmission, submitCourseAssignment, updateCourseAssignment, type SubmissionUpdate } from './courseworkService'
import AssignmentSubmissionEditor from './AssignmentSubmissionEditor'
import AssignmentFiles from './AssignmentFiles'
import AssignmentInstructionFiles from './AssignmentInstructionFiles'
import type { AssignmentAttachment } from './assignmentAttachments'
import CourseGradesheet from './CourseGradesheet'
import AssignmentPointsEditor from './AssignmentPointsEditor'
import AssignmentReviewHistory from './AssignmentReviewHistory'
import { buildGradesheet } from './gradesheet'
import SubmissionReviewEditor from './SubmissionReviewEditor'
import { loadAllCourseworkRows } from './courseworkPagination'
import WorkspaceNavigation, { WorkspaceSection } from '../../components/WorkspaceNavigation'
import { courseSectionFromLocation, workspaceSectionHref } from './courseNavigation'
import { useCreationNavigation } from '../../hooks/useCreationNavigation'


function priorityPillColor(priority: string | null): PillColor {
  switch (priority) {
    case 'low': return 'success'
    case 'high': return 'error'
    case 'critical': return 'error'
    default: return 'warning'
  }
}

function submissionPillColor(status: AssignmentSubmission['status']): PillColor {
  switch (status) {
    case 'graded': return 'success'
    case 'returned': return 'warning'
    default: return 'info'
  }
}


function isTaskOpen(status: string | null) {
  return status !== 'completed' && status !== 'cancelled'
}


function isOverdue(value: string | null) {
  if (!value) return false
  const due = new Date(value)
  due.setHours(23, 59, 59, 999)
  return due < new Date()
}

function isDueWithinDays(value: string | null, days: number) {
  if (!value) return false
  const due = new Date(value)
  const end = new Date()
  end.setDate(end.getDate() + days)
  return due <= end
}

export default function CourseWorkspace() {
  const { courseId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const creationNavigation = useCreationNavigation({ accountId: user?.id, scopeKey: `course:${courseId}:${user?.role}` })
  const isOnline = useOnlineStatus()
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [course, setCourse] = useState<CourseSection | null>(null)
  const [posts, setPosts] = useState<CoursePost[]>([])
  const [materials, setMaterials] = useState<CourseMaterial[]>([])
  const [assignments, setAssignments] = useState<CourseTask[]>([])
  const [roster, setRoster] = useState<Enrollment[]>([])
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([])
  const [attachments, setAttachments] = useState<AssignmentAttachment[]>([])
  const [projects, setProjects] = useState<CourseProject[]>([])
  const [projectTaskSummaries, setProjectTaskSummaries] = useState<ProjectTaskSummary[]>([])
  const [projectMemberSummaries, setProjectMemberSummaries] = useState<ProjectMemberSummary[]>([])
  const [postForm, setPostForm] = useState({ title: '', body: '' })
  const [materialForm, setMaterialForm] = useState({ title: '', description: '', url: '' })
  const [assignmentForm, setAssignmentForm] = useState<AssignmentForm>({
    title: '',
    description: '',
    priority: 'medium',
    dueDate: '',
  })
  const [projectForm, setProjectForm] = useState<ProjectForm>({ name: '', projectType: 'group', dueDate: '', memberIds: [], leaderId: '' })
  const [saving, setSaving] = useState(false)
  const [editingAssignment, setEditingAssignment] = useState<string | null>(null)
  const [createdProjectBatch, setCreatedProjectBatch] = useState<{ scope: string; items: { id: string; name: string }[] } | null>(null)
  const loadedScope = useRef<string | null>(null)
  const loadRequest = useRef(0)

  const canTeach = user?.role === 'admin' || (user?.role === 'instructor' && course?.instructor_id === user.id)
  const isArchived = Boolean(course?.archived_at)
  const canWrite = canTeach && !isArchived
  const linkedAssignmentId = assignmentIdFromHash(location.hash)
  const activeSection = courseSectionFromLocation(location.search, location.hash)
  const chatScope = `${user?.id}:${courseId}`
  const [chatBadge, setChatBadge] = useState({ scope: '', count: 0 })
  const updateChatBadge = useCallback((count: number) => setChatBadge({ scope: chatScope, count }), [chatScope])
  const unreadChat = chatBadge.scope === chatScope ? chatBadge.count : 0

  useLinkedElementFocus(
    `${location.key}:${location.hash}`,
    linkedAssignmentId ? `assignment-${linkedAssignmentId}` : null,
    !loading && Boolean(linkedAssignmentId && assignments.some(assignment => assignment.id === linkedAssignmentId)),
  )

  const clearWorkspace = useCallback(() => {
    setCourse(null)
    setPosts([])
    setMaterials([])
    setAssignments([])
    setRoster([])
    setSubmissions([])
    setAttachments([])
    setProjects([])
    setProjectTaskSummaries([])
    setProjectMemberSummaries([])
  }, [])

  const loadWorkspace = useCallback(async (isBackground = true) => {
    const scope = `${user?.id}:${user?.role}:${courseId}`
    const request = ++loadRequest.current
    isBackground = isBackground && loadedScope.current === scope
    if (!isBackground) {
      setLoading(true)
      clearWorkspace()
    }
    if (!isOnline) {
      setLoadError('Course workspace is unavailable while offline. Reconnect to load it.')
      setLoading(false)
      return
    }
    if (!courseId) {
      clearWorkspace()
      setLoading(false)
      return
    }
    setLoadError(null)

    try {
      const { data: courseData, error: courseError } = await supabase
        .from('course_sections')
        .select('id, name, code, year_level, section, instructor_id, archived_at, management_revision')
        .eq('id', courseId)
        .maybeSingle()

      if (courseError) throw courseError
      if (request !== loadRequest.current) return
      if (!courseData) {
        clearWorkspace()
        return
      }

      const normalizedCourse: CourseSection = { ...(courseData as unknown as CourseSection), class_code: null, profiles: null }
      if (user?.role === 'admin' || (user?.role === 'instructor' && normalizedCourse.instructor_id === user.id)) {
        const { data: classCode, error: classCodeError } = await supabase.rpc('get_course_class_code', { p_section_id: courseId })
        if (classCodeError) throw classCodeError
        normalizedCourse.class_code = classCode
      }

      const [postsResult, materialsResult, tasksResult, rosterResult, projectsResult] = await Promise.all([
        supabase
          .from('course_posts')
          .select('id, title, body, post_type, created_at, author_id')
          .eq('section_id', courseId)
          .order('created_at', { ascending: false }),
        supabase
          .from('course_materials')
          .select('id, title, description, url, file_path, created_at')
          .eq('section_id', courseId)
          .order('created_at', { ascending: false }),
        loadAllCourseworkRows((start,end)=>supabase
          .from('tasks')
          .select('id, title, description, status, priority, due_date, assigned_to, created_by, updated_at, instructions_edited_at, max_points, max_points_locked')
          .eq('section_id', courseId)
          .order('due_date', { ascending: true }).order('id',{ascending:true}).range(start,end)).then(data=>({data,error:null})),
        loadAllCourseworkRows((start,end)=>supabase
          .from('enrollments')
          .select('id, student_id')
          .eq('section_id', courseId).order('id',{ascending:true}).range(start,end)).then(data=>({data,error:null})),
        supabase
          .from('projects')
          .select('id, name, project_type, status, due_date, archived_at, submission_state')
          .eq('section_id', courseId)
          .order('created_at', { ascending: false }),
      ])

      if (postsResult.error) throw postsResult.error
      if (materialsResult.error) throw materialsResult.error
      if (tasksResult.error) throw tasksResult.error
      if (rosterResult.error) throw rosterResult.error
      if (projectsResult.error) throw projectsResult.error
      if (request !== loadRequest.current) return

      const courseTasks = (tasksResult.data ?? []) as CourseTask[]
      const taskIds = courseTasks.map(task => task.id)
      let submissionRows: AssignmentSubmission[] = []
      let projectRows: CourseProject[] = ((projectsResult.data ?? []) as Array<Pick<CourseProject, 'id' | 'name' | 'project_type' | 'status' | 'due_date' | 'archived_at' | 'submission_state'>>).map(project => ({
        ...project,
        project_type: project.project_type === 'individual' ? 'individual' : 'group',
        progress: 0,
        taskCount: 0,
        completedTaskCount: 0,
        openTaskCount: 0,
        overdueTaskCount: 0,
        myTaskCount: 0,
        memberCount: 0,
        groupLeader: null,
        ownerName: null,
        latestActivity: null,
      }))

      if (taskIds.length > 0) {
        const data = await loadAllCourseworkRows((start,end) => supabase
          .from('assignment_submissions')
          .select('id, task_id, student_id, content, attachment_url, status, grade, feedback, submitted_at, updated_at')
          .in('task_id', taskIds)
          .order('id', { ascending: true }).range(start,end))

        if (request !== loadRequest.current) return
        submissionRows = ((data ?? []) as unknown as AssignmentSubmission[]).map(row => ({ ...row, profiles: null }))
      }

      const files = taskIds.length ? await loadAllCourseworkRows((start,end)=>supabase.from('assignment_uploads')
        .select('id, task_id, student_id, submission_id, storage_path, original_name, content_type, size_bytes, purpose, instruction_attached_at')
        .in('task_id', taskIds).or('submission_id.not.is.null,instruction_attached_at.not.is.null').order('id',{ascending:true}).range(start,end)) : []
      if (request !== loadRequest.current) return
      setAttachments(files as AssignmentAttachment[])

      const projectIds = projectRows.map(project => project.id)
      if (projectIds.length > 0) {
        const [projectTasksResult, projectMembersResult, projectActivityResult] = await Promise.all([
          supabase
            .from('tasks')
            .select('project_id, status, due_date, assigned_to')
            .in('project_id', projectIds),
          supabase
            .from('project_members')
            .select('project_id, user_id, role')
            .in('project_id', projectIds),
          supabase
            .from('project_activity')
            .select('project_id, summary, created_at')
            .in('project_id', projectIds)
          .order('created_at', { ascending: false }),
        ])

        if (projectTasksResult.error) throw projectTasksResult.error
        if (projectMembersResult.error) throw projectMembersResult.error
        if (projectActivityResult.error) throw projectActivityResult.error
        if (request !== loadRequest.current) return

        const projectTasks = (projectTasksResult.data ?? []) as ProjectTaskSummary[]
        const projectMembers = (projectMembersResult.data ?? []) as unknown as ProjectMemberSummary[]
        const projectActivities = (projectActivityResult.data ?? []) as ProjectActivitySummary[]
        setProjectTaskSummaries(projectTasks)
        setProjectMemberSummaries(projectMembers)
        const memberProfilesById = await getProfiles(projectMembers.map(member => member.user_id))
        if (request !== loadRequest.current) return
        const projectMembersWithProfiles = projectMembers.map(member => ({
          ...member,
          profiles: member.user_id ? memberProfilesById.get(member.user_id) ?? null : null,
        }))

        projectRows = projectRows.map(project => {
          const tasks = projectTasks.filter(task => task.project_id === project.id)
          const members = projectMembersWithProfiles.filter(member => member.project_id === project.id)
          const completedTaskCount = tasks.filter(task => task.status === 'completed').length
          const taskCount = tasks.length
          const leader = members.find(member => member.role === 'manager')
          const owner = members.find(member => {
            const profile = Array.isArray(member.profiles) ? member.profiles[0] ?? null : member.profiles
            return profile?.role === 'student' && ['owner', 'manager'].includes(member.role || 'member')
          })
          const leaderProfile = Array.isArray(leader?.profiles) ? leader.profiles[0] ?? null : leader?.profiles ?? null
          const ownerProfile = Array.isArray(owner?.profiles) ? owner.profiles[0] ?? null : owner?.profiles ?? null
          return {
            ...project,
            progress: taskCount > 0 ? Math.round((completedTaskCount / taskCount) * 100) : 0,
            taskCount,
            completedTaskCount,
            openTaskCount: tasks.filter(task => isTaskOpen(task.status)).length,
            overdueTaskCount: tasks.filter(task => isTaskOpen(task.status) && isOverdue(task.due_date)).length,
            myTaskCount: tasks.filter(task => task.assigned_to === user?.id && isTaskOpen(task.status)).length,
            memberCount: members.length,
            groupLeader: leaderProfile?.full_name || leaderProfile?.email || null,
            ownerName: ownerProfile?.full_name || ownerProfile?.email || null,
            latestActivity: projectActivities.find(activity => activity.project_id === project.id)?.summary || null,
          }
        })
      } else {
        setProjectTaskSummaries([])
        setProjectMemberSummaries([])
      }

      const rosterRows = ((rosterResult.data ?? []) as unknown as Enrollment[]).map(row => ({ ...row, profiles: null }))
      const postRows = ((postsResult.data ?? []) as unknown as CoursePost[]).map(row => ({ ...row, profiles: null }))
      const profileIds = [
        normalizedCourse.instructor_id,
        ...postRows.map(post => post.author_id),
        ...rosterRows.map(enrollment => enrollment.student_id),
        ...submissionRows.map(submission => submission.student_id),
      ]
      const profilesById = await getProfiles(profileIds)
      if (request !== loadRequest.current) return
      normalizedCourse.profiles = profilesById.get(normalizedCourse.instructor_id) ?? null

      setCourse(normalizedCourse)
      setPosts(postRows.map(post => ({ ...post, profiles: profilesById.get(post.author_id) ?? null })))
      setMaterials((materialsResult.data ?? []) as unknown as CourseMaterial[])
      setAssignments(courseTasks)
      setRoster(rosterRows.map(enrollment => ({ ...enrollment, profiles: profilesById.get(enrollment.student_id) ?? null })))
      setSubmissions(submissionRows.map(submission => ({ ...submission, profiles: profilesById.get(submission.student_id) ?? null })))
      setProjects(projectRows)
      loadedScope.current = scope
    } catch (error) {
      if (request !== loadRequest.current) return
      setLoadError('Course workspace is unavailable. Check your connection and try again.')
      if (!isBackground) {
        clearWorkspace()
        toast.error('Course workspace failed to load', {
          description: error instanceof Error ? error.message : 'Please try again.',
        })
      }
    } finally {
      if (request === loadRequest.current && !isBackground) setLoading(false)
    }
  }, [clearWorkspace, courseId, isOnline, user])

  useEffect(() => {
    void Promise.resolve().then(() => loadWorkspace())
  }, [loadWorkspace])

  const realtimeSubscriptions = useMemo(() => courseId ? [
    { table: 'course_sections', filter: `id=eq.${courseId}` },
    { table: 'course_posts', filter: `section_id=eq.${courseId}` },
    { table: 'course_materials', filter: `section_id=eq.${courseId}` },
    { table: 'tasks', filter: `section_id=eq.${courseId}` },
    { table: 'assignment_submissions' },
    { table: 'enrollments', filter: `section_id=eq.${courseId}` },
    { table: 'projects', filter: `section_id=eq.${courseId}` },
    { table: 'project_members' },
    { table: 'project_activity' },
  ] : [], [courseId])

  useRealtimeRefresh({
    channelName: courseId ? `course-workspace:${courseId}` : null,
    subscriptions: realtimeSubscriptions,
    onRefresh: () => loadWorkspace(true),
  })

  async function createPost() {
    if (!isOnline) {
      toast.error('Requires an internet connection to publish a course post.')
      return
    }
    if (!courseId || !user?.id || !postForm.title.trim()) return
    const context = creationNavigation.begin(JSON.stringify(['course_posts', postForm]))
    const id = context.ids[0]
    setSaving(true)
    try {
      await insertCreatedRecord('course_posts', {
        id,
        section_id: courseId,
        author_id: user.id,
        title: postForm.title.trim(),
        body: postForm.body.trim(),
        post_type: 'announcement',
      })

      toast.success('Course post published')
      setPostForm({ title: '', body: '' })
      await loadWorkspace()
      creationNavigation.reveal(context, { id, href: `${workspaceSectionHref(location.pathname, location.search, 'overview')}#course-post-${id}`, elementId: `course-post-${id}`, label: 'Course post' })
    } catch (error) {
      toast.error('Post was not saved', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function addMaterial() {
    if (!isOnline) {
      toast.error('Requires an internet connection to add course material.')
      return
    }
    if (!courseId || !user?.id || !materialForm.title.trim() || !materialForm.url.trim()) return
    const context = creationNavigation.begin(JSON.stringify(['course_materials', materialForm]))
    const id = context.ids[0]
    setSaving(true)
    try {
      await insertCreatedRecord('course_materials', {
        id,
        section_id: courseId,
        created_by: user.id,
        title: materialForm.title.trim(),
        description: materialForm.description.trim() || null,
        url: materialForm.url.trim(),
      })

      toast.success('Material added')
      setMaterialForm({ title: '', description: '', url: '' })
      await loadWorkspace()
      creationNavigation.reveal(context, { id, href: `${workspaceSectionHref(location.pathname, location.search, 'materials')}#course-material-${id}`, elementId: `course-material-${id}`, label: 'Material' })
    } catch (error) {
      toast.error('Material was not saved', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function createAssignment() {
    if (!isOnline) {
      toast.error('Requires an internet connection to create an assignment.')
      return
    }
    if (!courseId || !user?.id || !course || !assignmentForm.title.trim()) return
    const context = creationNavigation.begin(JSON.stringify(['tasks', assignmentForm]))
    const id = context.ids[0]
    setSaving(true)
    try {
      const dueDate = assignmentForm.dueDate
        ? new Date(`${assignmentForm.dueDate}T23:59:00`).toISOString()
        : null

      await insertCreatedRecord('tasks', {
        id,
        section_id: courseId,
        created_by: user.id,
        title: assignmentForm.title.trim(),
        description: assignmentForm.description.trim() || null,
        priority: assignmentForm.priority,
        due_date: dueDate,
        status: 'todo',
        course: course.code || course.name,
      })


      toast.success('Assignment created')
      setAssignmentForm({ title: '', description: '', priority: 'medium', dueDate: '' })
      await loadWorkspace()
      creationNavigation.reveal(context, { id, href: `${workspaceSectionHref(location.pathname, location.search, 'assignments')}#assignment-${id}`, elementId: `assignment-${id}`, label: 'Assignment' })
    } catch (error) {
      toast.error('Assignment was not saved', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  function toggleProjectMember(studentId: string) {
    setProjectForm(form => {
      if (form.memberIds.includes(studentId)) {
        const memberIds = form.memberIds.filter(id => id !== studentId)
        return { ...form, memberIds, leaderId: form.leaderId === studentId ? '' : form.leaderId }
      }

      return { ...form, memberIds: [...form.memberIds, studentId] }
    })
  }

  async function createCourseProject() {
    if (!isOnline) {
      toast.error('Requires an internet connection to create a course project.')
      return
    }
    if (!courseId || !user?.id || !projectForm.name.trim()) return
    if (projectForm.projectType === 'group' && !projectForm.leaderId) return
    if (projectForm.projectType === 'individual' && roster.length === 0) return
    const projectName = projectForm.name.trim()
    const names = roster.map(enrollment => `${projectName} - ${enrollment.profiles?.full_name || enrollment.profiles?.email || 'Student'}`)
    const context = creationNavigation.begin(JSON.stringify(projectForm.projectType === 'individual'
      ? { kind: 'individual', names, studentIds: roster.map(enrollment => enrollment.student_id), dueDate: projectForm.dueDate || null }
      : { kind: 'group', name: projectName, projectType: 'group', dueDate: projectForm.dueDate || null, memberIds: projectForm.memberIds, leaderId: projectForm.leaderId }))
    setSaving(true)
    try {
      if (projectForm.projectType === 'individual') {
        const ids = await createIndividualCourseProjects({
          operationId: context.ids[0],
          sectionId: courseId,
          names,
          dueDate: projectForm.dueDate || null,
          studentIds: roster.map(enrollment => enrollment.student_id),
        })

        toast.success(`Individual projects created for ${roster.length} student${roster.length === 1 ? '' : 's'}`)
        setCreatedProjectBatch({ scope: `${user.id}:${courseId}`, items: ids.map((id, index) => ({ id, name: names[index] || 'Project' })) })
        setProjectForm({ name: '', projectType: 'group', dueDate: '', memberIds: [], leaderId: '' })
        await loadWorkspace()
        creationNavigation.reveal(context, { id: courseId, href: `${workspaceSectionHref(location.pathname, location.search, 'projects')}#course-project-results`, elementId: 'course-project-results', label: 'Individual projects' })
        return
      }

      const id = await createCourseProjectWithRoster({
        operationId: context.ids[0],
        sectionId: courseId,
        name: projectName,
        projectType: 'group',
        dueDate: projectForm.dueDate || null,
        memberIds: projectForm.memberIds,
        leaderId: projectForm.leaderId,
      })

      toast.success('Group project created')
      setProjectForm({ name: '', projectType: 'group', dueDate: '', memberIds: [], leaderId: '' })
      creationNavigation.reveal(context, { id, href: `/projects/${id}`, elementId: `project-${id}`, label: 'Project' })
    } catch (error) {
      toast.error('Project was not saved', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function saveCourseProjectRoster(projectId: string, memberIds: string[], leaderId: string) {
    if (!isOnline) throw new Error('Requires an internet connection to update a project group.')
    if (!canTeach) throw new Error('You cannot manage this project group.')
    await persistCourseProjectRoster(projectId, memberIds, leaderId)
    toast.success('Project group updated')
    await loadWorkspace(true)
  }

  async function archiveCourseProject(projectId: string, archived: boolean) {
    if (!isOnline) throw new Error('Requires an internet connection to update a course project.')
    if (!canTeach) throw new Error('You cannot update this project.')
    const { error } = await supabase.from('projects').update({
      archived_at: archived ? new Date().toISOString() : null,
      status: archived ? 'archived' : 'active',
    }).eq('id', projectId)
    if (error) throw error
    toast.success(archived ? 'Project archived' : 'Project restored')
    await loadWorkspace(true)
  }

  async function deleteCourseProject(projectId: string) {
    if (!isOnline) throw new Error('Requires an internet connection to delete a course project.')
    if (!canTeach) throw new Error('You cannot delete this project.')
    if (!window.confirm('Delete this course project permanently?')) return
    const { error } = await supabase.from('projects').delete().eq('id', projectId)
    if (error) throw error
    toast.success('Project deleted')
    await loadWorkspace(true)
  }

  async function submitAssignment(input: SubmissionUpdate) {
    if (!isOnline || !user?.id) throw new Error('Connect to the internet to submit work.')
    const result = await submitCourseAssignment(input)
    toast.success('Assignment submitted')
    await loadWorkspace()
    return result
  }

  async function reviewSubmission(submission: AssignmentSubmission, grade: string, feedback: string) {
    if (!isOnline) throw new Error('Connect to review work.')
    const result = await reviewCourseSubmission(submission, grade, feedback)
    toast.success('Submission reviewed')
    await loadWorkspace()
    return result
  }

  if (loading) {
    return (
      <div className="d-flex align-items-center justify-content-center" style={{ minHeight: '40vh', fontSize: '14px', color: 'var(--color-deep-400)' }}>
        <Loader2 size={16} className="me-2" style={{ animation: 'spinner-border 0.75s linear infinite' }} />
        Loading course workspace...
      </div>
    )
  }

  if (!course) {
    return (
      <div className="rounded-4 border border-dashed text-center p-4" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}>
        <p role={loadError ? 'alert' : undefined} className="fw-medium mb-0" style={{ fontSize: '14px', color: 'var(--color-deep-100)' }}>{loadError ?? 'Course not found'}</p>
        {loadError && isOnline && <Button className="mt-3" onClick={() => void loadWorkspace()}>Try again</Button>}
        <Link to="/courses" className="mt-3 d-inline-flex fw-semibold text-primary" style={{ fontSize: '12px' }}>Back to courses</Link>
      </div>
    )
  }

  const instructorPriorityItems = canTeach
    ? [
        ...assignments
          .filter(assignment => isTaskOpen(assignment.status))
          .map(assignment => {
            const submitted = submissions.filter(submission => submission.task_id === assignment.id).length
            const missing = Math.max(roster.length - submitted, 0)
            const urgent = isOverdue(assignment.due_date) || isDueWithinDays(assignment.due_date, 7)
            const important = ['high', 'critical'].includes(assignment.priority || '') || missing > 0
            return {
              id: `assignment-${assignment.id}`,
              title: assignment.title,
              type: 'Assignment',
              urgency: urgent ? 'Urgent' : 'Not urgent',
              importance: important ? 'Important' : 'Normal',
              detail: `${missing} missing · Due ${formatAcademicDate(assignment.due_date)}`,
              href: `#assignment-${assignment.id}`,
            }
          }),
            ...projects.filter(project => project.submission_state !== 'submitted' && !project.archived_at && project.status !== 'inactive').map(project => {
              const urgent = project.overdueTaskCount > 0 || isOverdue(project.due_date)
              const important = project.progress < 50 || project.openTaskCount > 0
              return {
                id: `project-${project.id}`,
                title: project.name,
                type: project.project_type === 'individual' ? 'Individual Project' : 'Group Project',
            urgency: urgent ? 'Urgent' : 'Not urgent',
            importance: important ? 'Important' : 'Normal',
            detail: `${project.progress}% complete · ${project.overdueTaskCount} overdue`,
            href: `/projects/${project.id}`,
          }
        }),
      ].sort((a, b) => Number(b.urgency === 'Urgent') - Number(a.urgency === 'Urgent') || Number(b.importance === 'Important') - Number(a.importance === 'Important')).slice(0, 6)
    : []

  const studentProgress: StudentProgress[] = canTeach
    ? roster.map(enrollment => {
        const studentId = enrollment.student_id
        const studentSubmissions = submissions.filter(submission => submission.student_id === studentId)
        const submittedAssignmentIds = new Set(studentSubmissions.map(submission => submission.task_id))
        const gradedSubmissions = studentSubmissions.filter(submission => typeof submission.grade === 'number')
        const normalized = buildGradesheet(assignments.map(item => ({ id: item.id, title: item.title, max_points: item.max_points ?? null })), [{ id: studentId, name: '', email: '' }], studentSubmissions)[0]
        const ownedIndividualProjectIds = new Set(
          projectMemberSummaries
            .filter(member => member.user_id === studentId && ['owner', 'manager'].includes(member.role || ''))
            .map(member => member.project_id)
            .filter((projectId): projectId is string => Boolean(projectId && projects.some(project => project.id === projectId && project.project_type === 'individual')))
        )
        const studentProjectIds = new Set(
          projectMemberSummaries
            .filter(member => member.user_id === studentId)
            .map(member => member.project_id)
            .filter((projectId): projectId is string => Boolean(projectId))
        )
        const studentProjects = projects.filter(project => studentProjectIds.has(project.id))
        const relevantProjectTasks = projectTaskSummaries.filter(task => {
          if (!task.project_id) return false
          return task.assigned_to === studentId || ownedIndividualProjectIds.has(task.project_id)
        })

        return {
          studentId,
          name: enrollment.profiles?.full_name || 'Student',
          email: enrollment.profiles?.email || 'No email',
          submittedAssignments: submittedAssignmentIds.size,
          missingAssignments: assignments.filter(assignment => !submittedAssignmentIds.has(assignment.id)).length,
          gradedAssignments: gradedSubmissions.length,
          averageGrade: normalized.possible !== null && normalized.possible > 0 && normalized.earned !== null
            ? Math.round(normalized.earned / normalized.possible * 100)
            : null,
          ownedIndividualProjects: studentProjects.filter(project => project.project_type === 'individual').length,
          groupProjects: studentProjects.filter(project => project.project_type === 'group').length,
          assignedProjectTasks: relevantProjectTasks.length,
          completedProjectTasks: relevantProjectTasks.filter(task => task.status === 'completed').length,
          overdueProjectTasks: relevantProjectTasks.filter(task => isTaskOpen(task.status) && isOverdue(task.due_date)).length,
          averageProjectProgress: studentProjects.length > 0
            ? Math.round(studentProjects.reduce((sum, project) => sum + project.progress, 0) / studentProjects.length)
            : 0,
        }
      }).sort((a, b) => b.missingAssignments - a.missingAssignments || b.overdueProjectTasks - a.overdueProjectTasks || a.name.localeCompare(b.name))
    : []

  return (
    <div className="d-flex flex-column gap-4">
      {loadError && isOnline && course && <div role="alert" className="border rounded p-3">{loadError} Your current work is kept below. <Button size="sm" color="secondary" onClick={() => void loadWorkspace()}>Retry refresh</Button></div>}
      {!isOnline && (
        <Card variant="gold" noPadding className="px-4 py-3" style={{ fontSize: '12px', color: 'var(--color-amber-dark)' }}>
          Course posts, materials, assignments, submissions, grades, and project administration require an internet connection. Personal task changes can still be saved locally.
        </Card>
      )}
      <Card>
        <Link to={isArchived ? '/courses?view=archived' : '/courses'} className="mb-4 d-inline-flex align-items-center gap-2 fw-semibold text-decoration-none" style={{ fontSize: '12px', color: 'var(--color-deep-400)' }}>
          <ArrowLeft size={14} />
          Back to courses
        </Link>
        <div className="d-flex flex-column flex-lg-row align-items-lg-end justify-content-lg-between gap-4">
          <div>
            <Pill color="coral" size="sm" uppercase>{course.code || 'COURSE'}</Pill>
            <h2 id={`course-${course.id}`} tabIndex={-1} className="mt-3 fs-3 fw-bold mb-0" style={{ letterSpacing: 'var(--tracking-display)', color: 'var(--color-deep-50)' }}>{course.name}</h2>
            <div className="mt-3 d-flex flex-wrap gap-2">
              <Pill size="sm" color="neutral">Year: {course.year_level || 'No year level'}</Pill>
              <Pill size="sm" color="neutral">Section: {course.section || 'No section'}</Pill>
              {canTeach && <ClassCodeCopy code={course.class_code} />}
              <Pill size="sm" color="neutral">Instructor: {course.profiles?.full_name || 'Not assigned'}</Pill>
            </div>
          </div>
          <div className="row row-cols-3 g-2 text-center">
            <div className="col">
              <div className="rounded-3 px-3 py-2" style={{ backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 60%, transparent)' }}>
                <div className="fw-bold" style={{ fontSize: '18px', color: 'var(--color-deep-50)' }}>{assignments.length}</div>
                <div className="text-uppercase" style={{ fontSize: '10px', letterSpacing: '0.06em', color: 'var(--color-deep-400)' }}>Assignments</div>
              </div>
            </div>
            <div className="col">
              <div className="rounded-3 px-3 py-2" style={{ backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 60%, transparent)' }}>
                <div className="fw-bold" style={{ fontSize: '18px', color: 'var(--color-deep-50)' }}>{materials.length}</div>
                <div className="text-uppercase" style={{ fontSize: '10px', letterSpacing: '0.06em', color: 'var(--color-deep-400)' }}>Materials</div>
              </div>
            </div>
            <div className="col">
              <div className="rounded-3 px-3 py-2" style={{ backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 60%, transparent)' }}>
                <div className="fw-bold" style={{ fontSize: '18px', color: 'var(--color-deep-50)' }}>{roster.length}</div>
                <div className="text-uppercase" style={{ fontSize: '10px', letterSpacing: '0.06em', color: 'var(--color-deep-400)' }}>Students</div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {isArchived && <p role="status" className="alert alert-secondary mb-0">Archived course: existing work is available to read. Restore the course to make academic changes.</p>}
      {canTeach && <CourseManagement course={course} online={isOnline} onChanged={result => {
        ++loadRequest.current
        if (result.deleted) { navigate('/courses?view=archived'); return }
        if (result.course) setCourse(current => current && (result.course!.management_revision ?? 0) >= (current.management_revision ?? 0) ? { ...current, ...result.course } : current)
      }} />}

      <div className="workspace-layout">
        <WorkspaceNavigation label="Course sections" activeId={activeSection} items={[
          { id: 'overview', label: 'Overview', icon: BookOpen },
          { id: 'assignments', label: 'Assignments', icon: CheckCircle2, count: assignments.length },
          { id: 'grades', label: 'Grades', icon: FileText },
          { id: 'materials', label: 'Materials', icon: FileText, count: materials.length },
          { id: 'projects', label: 'Projects', icon: Users, count: projects.length },
          { id: 'people', label: 'People', icon: Users, count: roster.length },
          { id: 'chat', label: 'Chat', icon: Users, count: unreadChat || undefined },
        ].map(item => ({ ...item, href: workspaceSectionHref(location.pathname, location.search, item.id) }))} />
        <div className="workspace-content" key={`${user?.id}:${courseId}`}>
          <WorkspaceSection active={activeSection === 'overview'} label="Course overview">
            <Card>
              <div className="mb-4 d-flex align-items-center justify-content-between gap-3">
                <div>
                  <h2 className="fw-bold mb-0" style={{ fontSize: '14px', color: 'var(--color-deep-50)' }}>Course Stream</h2>
                  <p className="mt-1 mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-400)' }}>Instructor posts and class updates.</p>
                </div>
                <MessageSquare size={16} className="text-primary" />
              </div>

              {canWrite && (
                <div className="mb-4 rounded-3 p-3" style={{ border: '1px solid var(--color-border-cream)', backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 30%, transparent)' }}>
                  <Input
                    aria-label="Announcement title"
                    placeholder="Announcement title"
                    value={postForm.title}
                    onChange={e => setPostForm(form => ({ ...form, title: e.target.value }))}
                  />
                  <Textarea
                    aria-label="Course update"
                    placeholder="Write a course update..."
                    rows={3}
                    className="mt-2"
                    value={postForm.body}
                    onChange={e => setPostForm(form => ({ ...form, body: e.target.value }))}
                  />
                  <Button color="primary" size="sm" iconLeading={Send} className="mt-2" onClick={createPost} isDisabled={!isOnline || saving || !postForm.title.trim()} title={!isOnline ? 'Requires an internet connection.' : undefined} isLoading={saving}>
                    Publish Post
                  </Button>
                </div>
              )}

              <div className="d-flex flex-column gap-3">
                {posts.length === 0 ? (
                  <div className="rounded-3 border border-dashed px-4 py-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)', fontSize: '12px', color: 'var(--color-deep-400)' }}>
                    No course posts yet.
                  </div>
                ) : posts.map(post => (
                  <article id={`course-post-${post.id}`} tabIndex={-1} key={post.id} className="rounded-3 px-4 py-3" style={{ border: '1px solid var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
                    <div className="d-flex align-items-start justify-content-between gap-3">
                      <div>
                        <h3 className="fw-semibold mb-0" style={{ fontSize: '14px', color: 'var(--color-deep-100)' }}>{post.title}</h3>
                        <p className="mt-1 mb-0" style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>{post.profiles?.full_name || 'Instructor'} · {formatAcademicDateTime(post.created_at)}</p>
                      </div>
                      <Pill size="sm" color={post.post_type === 'announcement' ? 'info' : 'purple'} uppercase>{post.post_type}</Pill>
                    </div>
                    {post.body && <p className="mt-3 mb-0" style={{ whiteSpace: 'pre-wrap', fontSize: '14px', lineHeight: 1.5, color: 'var(--color-deep-300)' }}>{post.body}</p>}
                  </article>
                ))}
              </div>
            </Card>
            {canWrite && (
              <Card>
                <div className="mb-4 d-flex align-items-center justify-content-between gap-3">
                  <div>
                    <h2 className="fw-bold mb-0" style={{ fontSize: '14px', color: 'var(--color-deep-50)' }}>Priority Matrix</h2>
                    <p className="mt-1 mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-400)' }}>Urgent course work and project progress signals.</p>
                  </div>
                  <CheckCircle2 size={16} className="text-warning" />
                </div>
                {instructorPriorityItems.length === 0 ? (
                  <div className="rounded-3 border border-dashed px-4 py-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)', fontSize: '12px', color: 'var(--color-deep-400)' }}>No urgent course or project items.</div>
                ) : (
                  <div className="d-flex flex-column gap-2">
                    {instructorPriorityItems.map(item => (
                      <Link key={item.id} to={item.href} className="d-block rounded-3 px-3 py-3 text-decoration-none" style={{ border: '1px solid var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
                        <div className="d-flex align-items-start justify-content-between gap-3">
                          <div>
                            <p className="fw-semibold mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-100)' }}>{item.title}</p>
                            <p className="mt-1 mb-0" style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>{item.type} · {item.detail}</p>
                          </div>
                          <Pill size="sm" color={item.urgency === 'Urgent' ? 'error' : 'neutral'} uppercase>{item.urgency}</Pill>
                        </div>
                        <p className="mt-2 mb-0 fw-semibold text-primary-emphasis" style={{ fontSize: '10px' }}>{item.importance}</p>
                      </Link>
                    ))}
                  </div>
                )}
              </Card>
            )}
            <Card>
              <div className="d-flex align-items-start gap-3">
                <BookOpen size={16} className="text-primary" style={{ marginTop: 2 }} />
                <div>
                  <h2 className="fw-bold mb-0" style={{ fontSize: '14px', color: 'var(--color-deep-50)' }}>Your course workspace</h2>
                  <p className="mt-1 mb-0" style={{ fontSize: '12px', lineHeight: 1.4, color: 'var(--color-deep-400)' }}>
                    Choose a section to follow course updates, submit work, check grades, and collaborate on projects.
                  </p>
                </div>
              </div>
            </Card>
          </WorkspaceSection>
          <WorkspaceSection active={activeSection === 'assignments'} label="Course assignments">
            <Card>
              <div className="mb-4 d-flex align-items-center justify-content-between gap-3">
                <div>
                  <h2 className="fw-bold mb-0" style={{ fontSize: '14px', color: 'var(--color-deep-50)' }}>Course Assignments</h2>
                  <p className="mt-1 mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-400)' }}>Coursework, submissions, and instructor review.</p>
                </div>
                <CheckCircle2 size={16} className="text-success" />
              </div>

              {canWrite && (
                <div className="mb-4 rounded-3 p-3" style={{ border: '1px solid var(--color-border-cream)', backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 30%, transparent)' }}>
                  <div className="row g-3">
                    <div className="col-12 col-md-6">
                      <Input
                        aria-label="Assignment title"
                        placeholder="Assignment title"
                        value={assignmentForm.title}
                        onChange={e => setAssignmentForm(form => ({ ...form, title: e.target.value }))}
                      />
                    </div>
                    <div className="col-6 col-md-3">
                      <Select
                        aria-label="Assignment priority"
                        value={assignmentForm.priority}
                        onChange={e => setAssignmentForm(form => ({ ...form, priority: e.target.value as AssignmentForm['priority'] }))}
                      >
                        <SelectItem id="low" label="Low" />
                        <SelectItem id="medium" label="Medium" />
                        <SelectItem id="high" label="High" />
                        <SelectItem id="critical" label="Critical" />
                      </Select>
                    </div>
                    <div className="col-6 col-md-3">
                      <input
                        id="assignment-due-date"
                        name="assignment-due-date"
                        type="date"
                        className="form-control"
                        aria-label="Assignment due date"
                        value={assignmentForm.dueDate}
                        onChange={e => setAssignmentForm(form => ({ ...form, dueDate: e.target.value }))}
                      />
                    </div>
                  </div>
                  <Textarea
                    aria-label="Assignment instructions"
                    placeholder="Assignment instructions"
                    rows={3}
                    className="mt-2"
                    value={assignmentForm.description}
                    onChange={e => setAssignmentForm(form => ({ ...form, description: e.target.value }))}
                  />
                  <p className="small mt-2 mb-0">Create the assignment first, then add activity sheets or templates in its file editor. DevSched opens the new assignment for you.</p>
                  <Button color="primary" size="sm" iconLeading={Plus} className="mt-2" onClick={createAssignment} isDisabled={!isOnline || saving || !assignmentForm.title.trim()} title={!isOnline ? 'Requires an internet connection.' : undefined} isLoading={saving}>
                    Create Assignment
                  </Button>
                </div>
              )}

              <div className="d-flex flex-column gap-3">
                {assignments.length === 0 ? (
                  <div className="rounded-3 border border-dashed px-4 py-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)', fontSize: '12px', color: 'var(--color-deep-400)' }}>
                    No course assignments yet.
                  </div>
                ) : assignments.map(assignment => {
                  const taskSubmissions = submissions.filter(submission => submission.task_id === assignment.id)
                  const mySubmission = taskSubmissions.find(submission => submission.student_id === user?.id)
                  return (
                    <article id={`assignment-${assignment.id}`} tabIndex={-1} key={assignment.id} className="rounded-3 p-4" style={{ border: '1px solid var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
                      <div className="d-flex flex-column flex-md-row align-items-md-start justify-content-md-between gap-3">
                        <div>
                          <h3 className="fw-semibold mb-0" style={{ fontSize: '14px', color: 'var(--color-deep-100)' }}>{assignment.title}</h3>
                          <p className="mt-1 mb-0" style={{ fontSize: '12px', lineHeight: 1.4, color: 'var(--color-deep-400)' }}>{assignment.description || 'No description provided.'}</p>
                          {assignment.instructions_edited_at && <p className="mt-1 mb-0 small">Edited {formatAcademicDateTime(assignment.instructions_edited_at)}</p>}
                          <div className="mt-3 d-flex flex-wrap gap-2">
                            <Pill size="sm" color="neutral" dot>Due {formatAcademicDate(assignment.due_date)}</Pill>
                            <Pill size="sm" color={priorityPillColor(assignment.priority)} uppercase>{assignment.priority || 'medium'}</Pill>
                            {canTeach && <Pill size="sm" color="neutral">{taskSubmissions.length}/{roster.length} submitted</Pill>}
                            <Pill size="sm" color="neutral">Maximum: {assignment.max_points ?? 'not set'}</Pill>
                          </div>
                        </div>
                        {mySubmission && (
                          <Pill size="sm" color={submissionPillColor(mySubmission.status)} uppercase>{mySubmission.status}</Pill>
                        )}
                      </div>

                      {canWrite && (editingAssignment === assignment.id
                        ? <AssignmentEditor assignment={assignment} online={isOnline} onCancel={() => setEditingAssignment(null)} onReload={async () => { await loadWorkspace(); setEditingAssignment(null) }} onSave={async input => {
                          await updateCourseAssignment(input)
                          setEditingAssignment(null)
                          toast.success('Instructions updated')
                          await loadWorkspace()
                        }} />
                        : <Button color="secondary" size="sm" className="mt-3" onClick={() => setEditingAssignment(assignment.id)} isDisabled={!isOnline}>Edit assignment</Button>)}
                      {canWrite && <AssignmentPointsEditor key={`${assignment.id}:${assignment.updated_at}`} assignment={assignment} online={isOnline} locked={Boolean(assignment.max_points_locked)} onSaved={loadWorkspace} />}
                      {attachments.some(file => file.task_id === assignment.id && file.purpose === 'instruction' && file.instruction_attached_at) && <div className="mt-3">
                        <h4 className="small fw-semibold mb-0">Activity Sheets / Templates</h4>
                        <AssignmentFiles files={attachments.filter(file => file.task_id === assignment.id && file.purpose === 'instruction' && file.instruction_attached_at)} online={isOnline} />
                      </div>}
                      {canTeach && <AssignmentInstructionFiles key={`${user?.id}:${assignment.id}`} assignment={assignment} files={attachments.filter(file => file.task_id === assignment.id && file.purpose === 'instruction' && file.instruction_attached_at)} online={isOnline} readOnly={isArchived} onSaved={loadWorkspace} />}

                      {!canTeach && (
                        <div className="mt-4 rounded-3 p-3" style={{ border: '1px solid var(--color-border-cream)', backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 30%, transparent)' }}>
                          {mySubmission ? (
                            <div style={{ fontSize: '12px', color: 'var(--color-deep-300)' }}>
                              <p className="fw-semibold mb-0" style={{ color: 'var(--color-deep-100)' }}>Submitted {formatAcademicDateTime(mySubmission.submitted_at)}</p>
                              <p className="mt-2 mb-0" style={{ whiteSpace: 'pre-wrap' }}>{mySubmission.content}</p>
                              <AssignmentFiles files={attachments.filter(file => file.submission_id === mySubmission.id)} online={isOnline} />
                              <AssignmentReviewHistory key={`${user?.id}:${mySubmission.id}`} submissionId={mySubmission.id} online={isOnline} />
                              {mySubmission.feedback && <p className="mt-2 mb-0 rounded-2 px-3 py-2" style={{ backgroundColor: 'var(--color-surface)' }}>Feedback: {mySubmission.feedback}</p>}
                              {mySubmission.grade !== null && <p className="mt-2 mb-0 fw-semibold text-primary-emphasis">Grade: {mySubmission.grade}</p>}
                            </div>
                          ) : null}
                          {!isArchived && <AssignmentSubmissionEditor
                            key={`${user?.id}:${assignment.id}`}
                            taskId={assignment.id} online={isOnline && !isArchived} initial={mySubmission}
                            attachments={attachments.filter(file => file.submission_id === mySubmission?.id)}
                            onSubmit={submitAssignment} />}
                        </div>
                      )}

                      {canTeach && taskSubmissions.length > 0 && (
                        <div className="mt-4 d-flex flex-column gap-2">
                          {taskSubmissions.map(submission => {
                            return (
                              <div key={submission.id} className="rounded-3 p-3" style={{ border: '1px solid var(--color-border-cream)', backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 30%, transparent)' }}>
                                <div className="d-flex flex-column flex-md-row align-items-md-start justify-content-md-between gap-2">
                                  <div style={{ fontSize: '12px', color: 'var(--color-deep-300)' }}>
                                    <p className="fw-semibold mb-0" style={{ color: 'var(--color-deep-100)' }}>{submission.profiles?.full_name || submission.profiles?.email || 'Student'}</p>
                                    <p className="mt-1 mb-0" style={{ whiteSpace: 'pre-wrap' }}>{submission.content}</p>
                                    <AssignmentFiles files={attachments.filter(file => file.submission_id === submission.id)} online={isOnline} />
                                    <AssignmentReviewHistory key={`${user?.id}:${submission.id}`} submissionId={submission.id} online={isOnline} />
                                  </div>
                                  <Pill size="sm" color={submissionPillColor(submission.status)} uppercase>{submission.status}</Pill>
                                </div>
                                <SubmissionReviewEditor key={`${user?.id}:${submission.id}`} submission={submission} online={isOnline && !isArchived} onSave={reviewSubmission} />
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            </Card>
          </WorkspaceSection>
          <WorkspaceSection active={activeSection === 'grades'} label="Course grades">
            <Card>
              <CourseGradesheet
                  assignments={assignments.map(item => ({ id: item.id, title: item.title, max_points: item.max_points ?? null }))}
                  students={roster.filter(item => canTeach || item.student_id === user?.id).map(item => ({ id: item.student_id, name: item.profiles?.full_name || item.profiles?.email || 'Student', email: item.profiles?.email ?? '' }))}
                  submissions={submissions} canExport={canTeach}
                  onOpenAssignment={id => navigate(`${workspaceSectionHref(location.pathname, location.search, 'assignments')}#assignment-${encodeURIComponent(id)}`)} />
            </Card>
          </WorkspaceSection>
          <WorkspaceSection active={activeSection === 'materials'} label="Course materials">
            <Card>
              <div className="mb-4 d-flex align-items-center justify-content-between gap-3">
                <div>
                  <h2 className="fw-bold mb-0" style={{ fontSize: '14px', color: 'var(--color-deep-50)' }}>Materials</h2>
                  <p className="mt-1 mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-400)' }}>Links and files for this course.</p>
                </div>
                <FileText size={16} className="text-primary" />
              </div>

              {canWrite && (
                <div className="mb-4 d-flex flex-column gap-2 rounded-3 p-3" style={{ border: '1px solid var(--color-border-cream)', backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 30%, transparent)' }}>
                  <Input aria-label="Material title" placeholder="Material title" value={materialForm.title} onChange={e => setMaterialForm(form => ({ ...form, title: e.target.value }))} />
                  <Input aria-label="Material link" placeholder="https://resource-link" value={materialForm.url} onChange={e => setMaterialForm(form => ({ ...form, url: e.target.value }))} />
                  <Textarea aria-label="Material note" placeholder="Optional note" rows={2} value={materialForm.description} onChange={e => setMaterialForm(form => ({ ...form, description: e.target.value }))} />
                  <Button color="primary" size="sm" onClick={addMaterial} isDisabled={!isOnline || saving || !materialForm.title.trim() || !materialForm.url.trim()} title={!isOnline ? 'Requires an internet connection.' : undefined} isLoading={saving}>Add Material</Button>
                </div>
              )}

              <div className="d-flex flex-column gap-2">
                {materials.length === 0 ? (
                  <div className="rounded-3 border border-dashed px-4 py-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)', fontSize: '12px', color: 'var(--color-deep-400)' }}>No materials yet.</div>
                ) : materials.map(material => (
                  <a id={`course-material-${material.id}`} key={material.id} href={material.url || '#'} target="_blank" rel="noopener noreferrer" className="d-block rounded-3 px-3 py-3 text-decoration-none" style={{ border: '1px solid var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
                    <div className="d-flex align-items-start justify-content-between gap-2">
                      <div>
                        <p className="fw-semibold mb-0" style={{ fontSize: '14px', color: 'var(--color-deep-100)' }}>{material.title}</p>
                        {material.description && <p className="mt-1 mb-0" style={{ fontSize: '12px', lineHeight: 1.4, color: 'var(--color-deep-400)' }}>{material.description}</p>}
                      </div>
                      <ExternalLink size={14} className="flex-shrink-0" style={{ color: 'var(--color-deep-400)' }} />
                    </div>
                  </a>
                ))}
              </div>
            </Card>
          </WorkspaceSection>
          <WorkspaceSection active={activeSection === 'projects'} label="Course projects">
            {createdProjectBatch?.scope === `${user?.id}:${courseId}` && <Card id="course-project-results" tabIndex={-1}>
              <h2 className="h6">Individual projects created</h2>
              <p className="small">Open a newly created workspace below.</p>
              <ul className="mb-0">{createdProjectBatch.items.map(item => <li key={item.id}><Link to={`/projects/${item.id}`}>{item.name}</Link></li>)}</ul>
            </Card>}
            <Card>
              <div className="mb-4 d-flex align-items-center justify-content-between gap-3">
                <div>
                  <h2 className="fw-bold mb-0" style={{ fontSize: '14px', color: 'var(--color-deep-50)' }}>Student Project Work</h2>
                  <p className="mt-1 mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-400)' }}>Student-owned individual and group work for this course section.</p>
                </div>
                <Users size={16} className="text-success" />
              </div>

              {canWrite && (
                <div className="mb-4 d-flex flex-column gap-3 rounded-3 p-3" style={{ border: '1px solid var(--color-border-cream)', backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 30%, transparent)' }}>
                  <Input
                    aria-label="Project title"
                    placeholder="Project title"
                    value={projectForm.name}
                    onChange={e => setProjectForm(form => ({ ...form, name: e.target.value }))}
                  />
                  <Select
                    aria-label="Project Type"
                    value={projectForm.projectType}
                    onChange={e => setProjectForm(form => ({ ...form, projectType: e.target.value as ProjectForm['projectType'], memberIds: [], leaderId: '' }))}
                  >
                    <SelectItem id="individual" label="Individual Project" />
                    <SelectItem id="group" label="Group Project" />
                  </Select>
                  <input
                    id="project-due-date"
                    name="project-due-date"
                    type="date"
                    className="form-control"
                    aria-label="Project due date"
                    value={projectForm.dueDate}
                    onChange={e => setProjectForm(form => ({ ...form, dueDate: e.target.value }))}
                  />
                  {projectForm.projectType === 'group' && (
                    <div>
                      <p className="mb-2 fw-semibold text-uppercase" style={{ fontSize: '11px', letterSpacing: '0.04em', color: 'var(--color-deep-400)' }}>Students</p>
                      {roster.length === 0 ? (
                        <p className="mb-0 rounded-2 border border-dashed px-3 py-3" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)', fontSize: '12px', color: 'var(--color-deep-400)' }}>Enroll students before creating a group project.</p>
                      ) : (
                        <div className="d-flex flex-column gap-2">
                          {roster.map(enrollment => (
                            <div key={enrollment.student_id} className="rounded-2 px-3 py-2" style={{ backgroundColor: 'var(--color-surface)' }}>
                              <Checkbox
                                label={enrollment.profiles?.full_name || enrollment.profiles?.email || 'Student'}
                                checked={projectForm.memberIds.includes(enrollment.student_id)}
                                onChange={() => toggleProjectMember(enrollment.student_id)}
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  {projectForm.projectType === 'individual' ? (
                    <p className="mb-0 rounded-2 border border-dashed px-3 py-3" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)', fontSize: '12px', color: 'var(--color-deep-400)' }}>
                      Creates one separate individual workspace for each enrolled student. Students are assigned as Owner automatically.
                    </p>
                  ) : (
                    <Select
                      aria-label="Group Leader"
                      value={projectForm.leaderId}
                      onChange={e => setProjectForm(form => ({ ...form, leaderId: e.target.value }))}
                    >
                      <option value="">Select Group Leader</option>
                      {roster
                        .filter(enrollment => projectForm.memberIds.includes(enrollment.student_id))
                        .map(enrollment => <SelectItem key={enrollment.student_id} id={enrollment.student_id} label={enrollment.profiles?.full_name || enrollment.profiles?.email || 'Student'} />)}
                    </Select>
                  )}
                  <Button
                    color="primary"
                    size="sm"
                    iconLeading={Plus}
                    onClick={createCourseProject}
                    isDisabled={!isOnline || saving || !projectForm.name.trim() || (projectForm.projectType === 'group' ? !projectForm.leaderId : roster.length === 0)}
                    title={!isOnline ? 'Requires an internet connection.' : undefined}
                    isLoading={saving}
                  >
                    {projectForm.projectType === 'individual' ? 'Create for All Enrolled Students' : 'Create Group Project'}
                  </Button>
                </div>
              )}

              {projects.length === 0 ? (
                <div className="rounded-3 border border-dashed px-4 py-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)', fontSize: '12px', color: 'var(--color-deep-400)' }}>No course projects yet.</div>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {projects.map(project => (
                    <article key={project.id} className="rounded-3 px-3 py-3" style={{ border: '1px solid var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
                      <Link to={`/projects/${project.id}`} className="d-block text-decoration-none">
                      <div className="d-flex align-items-start justify-content-between gap-3">
                        <div style={{ minWidth: 0 }}>
                          <p className="text-truncate fw-semibold mb-0" style={{ fontSize: '14px', color: 'var(--color-deep-100)' }}>{project.name}</p>
                          <p className="mt-1 mb-0" style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>
                            {project.project_type === 'individual'
                              ? `Individual Project · Due ${formatAcademicDate(project.due_date)}`
                              : `Group Project · Due ${formatAcademicDate(project.due_date)} · ${project.memberCount} member${project.memberCount === 1 ? '' : 's'}`}
                          </p>
                        </div>
                        <div className="d-flex align-items-end flex-column gap-1"><Pill size="sm" color={project.submission_state === 'submitted' ? 'success' : 'neutral'}>{project.submission_state === 'submitted' ? 'Submitted' : 'In progress'}</Pill><span className="fw-semibold text-primary-emphasis" style={{ fontSize: '11px' }}>{project.progress}%</span></div>
                      </div>
                      <ProgressBar className="mt-3" color="coral" value={project.progress} />
                      <div className="mt-2 row row-cols-2 g-1" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>
                        <div className="col">{project.completedTaskCount}/{project.taskCount} tasks done</div>
                        <div className="col">{project.openTaskCount} open</div>
                        <div className="col">{project.taskCount} student tasks total</div>
                        <div className="col">{project.overdueTaskCount} overdue</div>
                      </div>
                      {project.project_type === 'individual'
                        ? project.ownerName && <p className="mt-2 mb-0" style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>Owner: {project.ownerName}</p>
                        : project.groupLeader && <p className="mt-2 mb-0" style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>Group Leader: {project.groupLeader}</p>}
                      {project.latestActivity && (
                        <p
                          className="mt-1 mb-0"
                          style={{
                            fontSize: '11px',
                            color: 'var(--color-deep-400)',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          Latest activity: {project.latestActivity}
                        </p>
                      )}
                      <p className="mt-2 mb-0 fw-semibold text-primary-emphasis" style={{ fontSize: '11px' }}>Open Project →</p>
                      </Link>
                      {canWrite && <CourseProjectAdministration
                        project={project}
                        roster={roster}
                        members={projectMemberSummaries}
                        isOnline={isOnline}
                        onSaveRoster={saveCourseProjectRoster}
                        onArchive={archiveCourseProject}
                        onDelete={deleteCourseProject}
                        onActionError={() => loadWorkspace(true)}
                      />}
                    </article>
                  ))}
                </div>
              )}
            </Card>
          </WorkspaceSection>
          <WorkspaceSection active={activeSection === 'people'} label="Course people">
            {canTeach && (
              <Card>
                <div className="mb-4 d-flex align-items-center justify-content-between gap-3">
                  <div>
                    <h2 className="fw-bold mb-0" style={{ fontSize: '14px', color: 'var(--color-deep-50)' }}>Student Progress</h2>
                    <p className="mt-1 mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-400)' }}>Per-student assignment, project, and overdue work status.</p>
                  </div>
                  <Users size={16} className="text-success" />
                </div>
                {studentProgress.length === 0 ? (
                  <div className="rounded-3 border border-dashed px-4 py-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)', fontSize: '12px', color: 'var(--color-deep-400)' }}>No enrolled students to monitor yet.</div>
                ) : (
                  <div className="d-flex flex-column gap-3">
                    {studentProgress.map(student => {
                      const assignmentTotal = assignments.length
                      const projectTaskLabel = `${student.completedProjectTasks}/${student.assignedProjectTasks} project tasks done`
                      const needsAttention = student.missingAssignments > 0 || student.overdueProjectTasks > 0
                      return (
                        <article key={student.studentId} className="rounded-3 px-3 py-3" style={{ border: '1px solid var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
                          <div className="d-flex align-items-start justify-content-between gap-3">
                            <div style={{ minWidth: 0 }}>
                              <p className="text-truncate fw-semibold mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-100)' }}>{student.name}</p>
                              <p className="text-truncate mb-0" style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>{student.email}</p>
                            </div>
                            <Pill size="sm" color={needsAttention ? 'error' : 'success'} uppercase>{needsAttention ? 'Needs attention' : 'On track'}</Pill>
                          </div>
                          <div className="mt-3 row row-cols-2 g-2" style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>
                            <div className="col">{student.submittedAssignments}/{assignmentTotal} assignments submitted</div>
                            <div className="col">{student.missingAssignments} missing</div>
                            <div className="col">{student.gradedAssignments} graded</div>
                            <div className="col">Known-scale graded score: {student.averageGrade === null ? 'N/A' : `${student.averageGrade}%`}</div>
                            <div className="col">{student.ownedIndividualProjects} individual project{student.ownedIndividualProjects === 1 ? '' : 's'}</div>
                            <div className="col">{student.groupProjects} group project{student.groupProjects === 1 ? '' : 's'}</div>
                            <div className="col">{projectTaskLabel}</div>
                            <div className="col">{student.overdueProjectTasks} overdue task{student.overdueProjectTasks === 1 ? '' : 's'}</div>
                          </div>
                          {student.averageProjectProgress > 0 && (
                            <ProgressBar className="mt-3" color="success" label="Project progress" showValue value={student.averageProjectProgress} />
                          )}
                        </article>
                      )
                    })}
                  </div>
                )}
              </Card>
            )}
            <Card>
              <div className="mb-4 d-flex align-items-center justify-content-between gap-3">
                <div>
                  <h2 className="fw-bold mb-0" style={{ fontSize: '14px', color: 'var(--color-deep-50)' }}>Roster</h2>
                  <p className="mt-1 mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-400)' }}>Students enrolled in this section.</p>
                </div>
                <Users size={16} className="text-primary" />
              </div>

              {roster.length === 0 ? (
                <div className="rounded-3 border border-dashed px-4 py-4 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)', fontSize: '12px', color: 'var(--color-deep-400)' }}>No students enrolled yet.</div>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {roster.map(enrollment => (
                    <div key={enrollment.id} className="d-flex align-items-center gap-3 rounded-3 px-3 py-2" style={{ border: '1px solid var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
                      <Avatar
                        size="sm"
                        src={enrollment.profiles?.avatar_url ?? undefined}
                        alt=""
                        initials={enrollment.profiles?.full_name ? initialsFromName(enrollment.profiles.full_name, 'S') : (enrollment.profiles?.email || 'S').slice(0, 2).toUpperCase()}
                      />
                      <div style={{ minWidth: 0 }}>
                        <p className="text-truncate fw-semibold mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-100)' }}>{enrollment.profiles?.full_name || 'Student'}</p>
                        <p className="text-truncate mb-0" style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>{enrollment.profiles?.email || 'No email'}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </WorkspaceSection>
          {user?.id && courseId && <WorkspaceSection active={activeSection === 'chat'} label="Course chat">
            <ChatWorkspace accountId={user.id} scope={{ kind: 'course', id: courseId }} active={activeSection === 'chat'} onUnreadChange={updateChatBadge} />
          </WorkspaceSection>}
        </div>
      </div>
    </div>
  )
}
