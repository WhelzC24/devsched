import { Input as UiInput } from '@/components/ui/input'
import './course-presentation.css'
import { ChatWorkspace } from '../chat/ChatWorkspace'
import { ClassCodeCopy, CourseManagement } from './CourseManagement'
import { insertCreatedRecord } from '../../lib/createRecord'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, CheckCircle2, Download, ExternalLink, FileText, Loader2, MessageSquare, Plus, Send, Users } from 'lucide-react'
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
import { CourseRosterManager } from './CourseRosterManager'
import { AutomaticGroupingDialog } from './AutomaticGroupingDialog'
import { createCourseProjectWithRoster, createIndividualCourseProjects, persistCourseProjectRoster } from './courseProjectRoster'
import { initialsFromName } from '../academic/sharedDisplay'
import { assignmentIdFromHash, useLinkedElementFocus } from '../tasks/taskNavigation'
import AssignmentEditor from './AssignmentEditor'
import { reviewCourseSubmission, submitCourseAssignment, updateCourseAssignment, type SubmissionUpdate } from './courseworkService'
import AssignmentSubmissionEditor from './AssignmentSubmissionEditor'
import AssignmentFiles from './AssignmentFiles'
import AssignmentInstructionFiles from './AssignmentInstructionFiles'
import { validateAssignmentFiles, type AssignmentAttachment } from './assignmentAttachments'
import { CourseFilePicker } from './CourseFilePicker'
import { createCourseMaterial, downloadCourseMaterial, materialLink } from './courseMaterialFiles'
import CourseGradesheet from './CourseGradesheet'
import AssignmentPointsEditor from './AssignmentPointsEditor'
import AssignmentReviewHistory from './AssignmentReviewHistory'
import { buildGradesheet } from './gradesheet'
import SubmissionReviewEditor from './SubmissionReviewEditor'
import { loadAllCourseworkRows } from './courseworkPagination'
import WorkspaceNavigation, { WorkspaceSection } from '../../components/WorkspaceNavigation'
import { courseSectionFromLocation, workspaceSectionHref } from './courseNavigation'
import { useCreationNavigation } from '../../hooks/useCreationNavigation'


type CourseProjectMember = ProjectMemberSummary & { projects: Pick<CourseProject, 'name' | 'project_type' | 'archived_at' | 'status'> | null }

function hasActiveGroup(member: CourseProjectMember) {
  const project = member.projects
  return project?.project_type === 'group' && !project.archived_at && project.status !== 'inactive'
}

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
  const [projectMemberSummaries, setProjectMemberSummaries] = useState<CourseProjectMember[]>([])
  const [postForm, setPostForm] = useState({ title: '', body: '' })
  const [materialForm, setMaterialForm] = useState({ title: '', description: '', url: '' })
  const [materialSource, setMaterialSource] = useState<'link' | 'file'>('link')
  const [materialFile, setMaterialFile] = useState<{ file: File; selectionId: string } | null>(null)
  const [assignmentForm, setAssignmentForm] = useState<AssignmentForm>({
    title: '',
    description: '',
    priority: 'medium',
    dueDate: '',
  })
  const [assignmentFiles, setAssignmentFiles] = useState<File[]>([])
  const [attachmentDrafts, setAttachmentDrafts] = useState<Record<string, File[]>>({})
  const [groupPreview, setGroupPreview] = useState('')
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
    setMaterialForm({ title: '', description: '', url: '' })
    setMaterialSource('link')
    setMaterialFile(null)
    setAssignments([])
    setRoster([])
    setSubmissions([])
    setAttachments([])
    setAssignmentFiles([])
    setGroupPreview('')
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
          .select('id, title, description, url, file_path, file_name, created_at')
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
        const [projectTasksResult, projectMemberRows, projectActivityResult] = await Promise.all([
          supabase
            .from('tasks')
            .select('project_id, status, due_date, assigned_to')
            .in('project_id', projectIds),
          loadAllCourseworkRows((start, end) => supabase
            .from('project_members')
            .select('project_id, user_id, role, projects!inner(name, section_id, project_type, status, archived_at)')
            .eq('projects.section_id', courseId).order('id', { ascending: true }).range(start, end)),
          supabase
            .from('project_activity')
            .select('project_id, summary, created_at')
            .in('project_id', projectIds)
          .order('created_at', { ascending: false }),
        ])

        if (projectTasksResult.error) throw projectTasksResult.error
        if (projectActivityResult.error) throw projectActivityResult.error
        if (request !== loadRequest.current) return

        const projectTasks = (projectTasksResult.data ?? []) as ProjectTaskSummary[]
        const projectMembers = projectMemberRows as unknown as CourseProjectMember[]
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
    if (!canWrite || saving || !courseId || !user?.id || !materialForm.title.trim()) return
    const url = materialSource === 'link' ? materialLink(materialForm.url.trim()) : null
    const selection = materialSource === 'file' ? materialFile : null
    if (!url && !selection) return

    const context = creationNavigation.begin(JSON.stringify(['course_materials', materialForm, materialSource, selection?.selectionId]))
    const id = context.ids[0]
    setSaving(true)
    try {
      await createCourseMaterial({
        id, sectionId: courseId, userId: user.id, title: materialForm.title.trim(),
        description: materialForm.description.trim(), url, file: selection?.file ?? null,
      })

      toast.success('Material added')
      if (creationNavigation.isCurrent(context)) {
        setMaterialForm({ title: '', description: '', url: '' })
        setMaterialFile(null)
        await loadWorkspace()
      }
      creationNavigation.reveal(context, { id, href: `${workspaceSectionHref(location.pathname, location.search, 'materials')}#course-material-${id}`, elementId: `course-material-${id}`, label: 'Material' })
    } catch (error) {
      toast.error('Material was not saved', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  function updateAttachmentDraft(key: string, files: File[]) {
    setAttachmentDrafts(current => {
      const next = { ...current }
      if (files.length) next[key] = files
      else delete next[key]
      return next
    })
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


      if (assignmentFiles.length) updateAttachmentDraft(`${user.id}:${id}`, assignmentFiles)
      setAssignmentFiles([])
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

  const groupedStudents = new Map<string, string>()
  for (const member of projectMemberSummaries) {
    if (member.user_id && member.projects && hasActiveGroup(member)) groupedStudents.set(member.user_id, member.projects.name)
  }
  const selectedGroup = roster.filter(enrollment => projectForm.memberIds.includes(enrollment.student_id))
  const validGroup = selectedGroup.length === projectForm.memberIds.length
    && selectedGroup.some(student => student.student_id === projectForm.leaderId)
    && selectedGroup.every(student => !groupedStudents.has(student.student_id))
  const groupPreviewKey = JSON.stringify([courseId, user?.id, projectForm])
  const reviewingGroup = validGroup && groupPreview === groupPreviewKey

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
    if (projectForm.projectType === 'group' && !reviewingGroup) return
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

      setGroupPreview('')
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
      <div className="tw:flex tw:items-center tw:justify-center" style={{ minHeight: '40vh', fontSize: '14px', color: 'var(--muted-foreground)' }}>
        <Loader2 size={16} className="tw:mr-2 tw:animate-spin"  />
        Loading course workspace...
      </div>
    )
  }

  if (!course) {
    return (
      <div className="tw:rounded-xl tw:border tw:border-dashed tw:text-center tw:p-6" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
        <p role={loadError ? 'alert' : undefined} className="tw:font-medium tw:mb-0" style={{ fontSize: '14px', color: 'var(--foreground)' }}>{loadError ?? 'Course not found'}</p>
        {loadError && isOnline && <Button className="tw:mt-4" onClick={() => void loadWorkspace()}>Try again</Button>}
        <Link to="/courses" className="tw:mt-4 tw:inline-flex tw:font-semibold tw:text-primary" style={{ fontSize: '.875rem' }}>Back to courses</Link>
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
    <div data-ds-ui="" className="ds-course-page tw:flex tw:flex-col tw:gap-6">
      {loadError && isOnline && course && <div role="alert" className="tw:border tw:rounded-md tw:p-4">{loadError} Your current work is kept below. <Button size="sm" color="secondary" onClick={() => void loadWorkspace()}>Retry refresh</Button></div>}
      {!isOnline && (
        <Card variant="gold" noPadding className="tw:px-6 tw:py-4" style={{ fontSize: '.875rem', color: 'var(--warning-foreground)' }}>
          Course posts, materials, assignments, submissions, grades, and project administration require an internet connection. Personal task changes can still be saved locally.
        </Card>
      )}
      <Card>
        <Link to={isArchived ? '/courses?view=archived' : '/courses'} className="tw:mb-6 tw:inline-flex tw:items-center tw:gap-2 tw:font-semibold tw:no-underline" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
          <ArrowLeft size={14} />
          Back to courses
        </Link>
        <div className="tw:flex tw:flex-col tw:xl:flex-row tw:xl:items-end tw:xl:justify-between tw:gap-6">
          <div>
            <Pill color="coral" size="sm" uppercase>{course.code || 'COURSE'}</Pill>
            <h2 id={`course-${course.id}`} tabIndex={-1} className="tw:mt-4 tw:text-3xl tw:font-semibold tw:mb-0" style={{ letterSpacing: 'var(--tracking-tight)', color: 'var(--foreground)' }}>{course.name}</h2>
            <div className="tw:mt-4 tw:flex tw:flex-wrap tw:gap-2">
              <Pill size="sm" color="neutral">Year: {course.year_level || 'No year level'}</Pill>
              <Pill size="sm" color="neutral">Section: {course.section || 'No section'}</Pill>
              {canTeach && <ClassCodeCopy code={course.class_code} />}
              <Pill size="sm" color="neutral">Instructor: {course.profiles?.full_name || 'Not assigned'}</Pill>
            </div>
          </div>
          <div className="ds-course-grid ds-course-cols-3 ds-course-summary ds-course-gap-2 tw:text-center">
            <div className="ds-course-cell">
              <div className="tw:rounded-lg tw:px-4 tw:py-2" style={{ backgroundColor: 'color-mix(in srgb, var(--muted) 60%, transparent)' }}>
                <div className="tw:font-semibold" style={{ fontSize: '18px', color: 'var(--foreground)' }}>{assignments.length}</div>
                <div className="tw:uppercase" style={{ fontSize: '.75rem', letterSpacing: '0.06em', color: 'var(--muted-foreground)' }}>Assignments</div>
              </div>
            </div>
            <div className="ds-course-cell">
              <div className="tw:rounded-lg tw:px-4 tw:py-2" style={{ backgroundColor: 'color-mix(in srgb, var(--muted) 60%, transparent)' }}>
                <div className="tw:font-semibold" style={{ fontSize: '18px', color: 'var(--foreground)' }}>{materials.length}</div>
                <div className="tw:uppercase" style={{ fontSize: '.75rem', letterSpacing: '0.06em', color: 'var(--muted-foreground)' }}>Materials</div>
              </div>
            </div>
            <div className="ds-course-cell">
              <div className="tw:rounded-lg tw:px-4 tw:py-2" style={{ backgroundColor: 'color-mix(in srgb, var(--muted) 60%, transparent)' }}>
                <div className="tw:font-semibold" style={{ fontSize: '18px', color: 'var(--foreground)' }}>{roster.length}</div>
                <div className="tw:uppercase" style={{ fontSize: '.75rem', letterSpacing: '0.06em', color: 'var(--muted-foreground)' }}>Students</div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {isArchived && <p role="status" className="tw:rounded-lg tw:p-4 tw:bg-muted tw:text-muted-foreground tw:mb-0">Archived course: existing work is available to read. Restore the course to make academic changes.</p>}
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
              <div className="tw:mb-6 tw:flex tw:items-center tw:justify-between tw:gap-4">
                <div>
                  <h2 className="tw:font-semibold tw:mb-0" style={{ fontSize: '14px', color: 'var(--foreground)' }}>Course Stream</h2>
                  <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>Instructor posts and class updates.</p>
                </div>
                <MessageSquare size={16} className="tw:text-primary" />
              </div>

              {canWrite && (
                <div className="tw:mb-6 tw:rounded-lg tw:p-4" style={{ border: '1px solid var(--border)', backgroundColor: 'color-mix(in srgb, var(--muted) 30%, transparent)' }}>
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
                    className="tw:mt-2"
                    value={postForm.body}
                    onChange={e => setPostForm(form => ({ ...form, body: e.target.value }))}
                  />
                  <Button color="primary" size="sm" iconLeading={Send} className="tw:mt-2" onClick={createPost} isDisabled={!isOnline || saving || !postForm.title.trim()} title={!isOnline ? 'Requires an internet connection.' : undefined} isLoading={saving}>
                    Publish Post
                  </Button>
                </div>
              )}

              <div className="tw:flex tw:flex-col tw:gap-4">
                {posts.length === 0 ? (
                  <div className="tw:rounded-lg tw:border tw:border-dashed tw:px-6 tw:py-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)', fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
                    No course posts yet.
                  </div>
                ) : posts.map(post => (
                  <article id={`course-post-${post.id}`} tabIndex={-1} key={post.id} className="tw:rounded-lg tw:px-6 tw:py-4" style={{ border: '1px solid var(--border)', backgroundColor: 'var(--card)' }}>
                    <div className="tw:flex tw:items-start tw:justify-between tw:gap-4">
                      <div>
                        <h3 className="tw:font-semibold tw:mb-0" style={{ fontSize: '14px', color: 'var(--foreground)' }}>{post.title}</h3>
                        <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>{post.profiles?.full_name || 'Instructor'} · {formatAcademicDateTime(post.created_at)}</p>
                      </div>
                      <Pill size="sm" color={post.post_type === 'announcement' ? 'info' : 'purple'} uppercase>{post.post_type}</Pill>
                    </div>
                    {post.body && <p className="tw:mt-4 tw:mb-0" style={{ whiteSpace: 'pre-wrap', fontSize: '14px', lineHeight: 1.5, color: 'var(--muted-foreground)' }}>{post.body}</p>}
                  </article>
                ))}
              </div>
            </Card>
            {canWrite && (
              <Card>
                <div className="tw:mb-6 tw:flex tw:items-center tw:justify-between tw:gap-4">
                  <div>
                    <h2 className="tw:font-semibold tw:mb-0" style={{ fontSize: '14px', color: 'var(--foreground)' }}>Priority Matrix</h2>
                    <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>Urgent course work and project progress signals.</p>
                  </div>
                  <CheckCircle2 size={16} className="tw:text-warning-foreground" />
                </div>
                {instructorPriorityItems.length === 0 ? (
                  <div className="tw:rounded-lg tw:border tw:border-dashed tw:px-6 tw:py-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)', fontSize: '.875rem', color: 'var(--muted-foreground)' }}>No urgent course or project items.</div>
                ) : (
                  <div className="tw:flex tw:flex-col tw:gap-2">
                    {instructorPriorityItems.map(item => (
                      <Link key={item.id} to={item.href} className="tw:block tw:rounded-lg tw:px-4 tw:py-4 tw:no-underline" style={{ border: '1px solid var(--border)', backgroundColor: 'var(--card)' }}>
                        <div className="tw:flex tw:items-start tw:justify-between tw:gap-4">
                          <div>
                            <p className="tw:font-semibold tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--foreground)' }}>{item.title}</p>
                            <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>{item.type} · {item.detail}</p>
                          </div>
                          <Pill size="sm" color={item.urgency === 'Urgent' ? 'error' : 'neutral'} uppercase>{item.urgency}</Pill>
                        </div>
                        <p className="tw:mt-2 tw:mb-0 tw:font-semibold tw:text-primary" style={{ fontSize: '.75rem' }}>{item.importance}</p>
                      </Link>
                    ))}
                  </div>
                )}
              </Card>
            )}
            <Card>
              <div className="tw:flex tw:items-start tw:gap-4">
                <BookOpen size={16} className="tw:text-primary" style={{ marginTop: 2 }} />
                <div>
                  <h2 className="tw:font-semibold tw:mb-0" style={{ fontSize: '14px', color: 'var(--foreground)' }}>Your course workspace</h2>
                  <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.875rem', lineHeight: 1.4, color: 'var(--muted-foreground)' }}>
                    Choose a section to follow course updates, submit work, check grades, and collaborate on projects.
                  </p>
                </div>
              </div>
            </Card>
          </WorkspaceSection>
          <WorkspaceSection active={activeSection === 'assignments'} label="Course assignments">
            <Card>
              <div className="tw:mb-6 tw:flex tw:items-center tw:justify-between tw:gap-4">
                <div>
                  <h2 className="tw:font-semibold tw:mb-0" style={{ fontSize: '14px', color: 'var(--foreground)' }}>Course Assignments</h2>
                  <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>Coursework, submissions, and instructor review.</p>
                </div>
                <CheckCircle2 size={16} className="tw:text-success-foreground" />
              </div>

              {canWrite && (
                <div className="tw:mb-6 tw:rounded-lg tw:p-4" style={{ border: '1px solid var(--border)', backgroundColor: 'color-mix(in srgb, var(--muted) 30%, transparent)' }}>
                  <div className="ds-course-grid ds-course-gap-3">
                    <div className="ds-course-full ds-course-md-half">
                      <Input
                        aria-label="Assignment title"
                        placeholder="Assignment title"
                        value={assignmentForm.title}
                        onChange={e => setAssignmentForm(form => ({ ...form, title: e.target.value }))}
                      />
                    </div>
                    <div className="ds-course-half ds-course-md-quarter">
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
                    <div className="ds-course-half ds-course-md-quarter">
                      <UiInput
                        id="assignment-due-date"
                        name="assignment-due-date"
                        type="date"
                        className=""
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
                    className="tw:mt-2"
                    value={assignmentForm.description}
                    onChange={e => setAssignmentForm(form => ({ ...form, description: e.target.value }))}
                  />
                  <div className="tw:mt-3">
                    <CourseFilePicker id="new-assignment-attachments" label="Assignment attachments" multiple
                      hint="Up to five files, 10 MB each. After creating the assignment, choose Save Files to publish them."
                      files={assignmentFiles} disabled={!isOnline || saving} onSelect={files => {
                        const error = validateAssignmentFiles(files)
                        if (error) toast.error(error)
                        else setAssignmentFiles(files)
                      }} />
                  </div>
                  <Button color="primary" size="sm" iconLeading={Plus} className="tw:mt-2" onClick={createAssignment} isDisabled={!isOnline || saving || !assignmentForm.title.trim()} title={!isOnline ? 'Requires an internet connection.' : undefined} isLoading={saving}>
                    Create Assignment
                  </Button>
                </div>
              )}

              <div className="tw:flex tw:flex-col tw:gap-4">
                {assignments.length === 0 ? (
                  <div className="tw:rounded-lg tw:border tw:border-dashed tw:px-6 tw:py-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)', fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
                    No course assignments yet.
                  </div>
                ) : assignments.map(assignment => {
                  const taskSubmissions = submissions.filter(submission => submission.task_id === assignment.id)
                  const mySubmission = taskSubmissions.find(submission => submission.student_id === user?.id)
                  return (
                    <article id={`assignment-${assignment.id}`} tabIndex={-1} key={assignment.id} className="tw:rounded-lg tw:p-6" style={{ border: '1px solid var(--border)', backgroundColor: 'var(--card)' }}>
                      <div className="tw:flex tw:flex-col tw:md:flex-row tw:md:items-start tw:md:justify-between tw:gap-4">
                        <div>
                          <h3 className="tw:font-semibold tw:mb-0" style={{ fontSize: '14px', color: 'var(--foreground)' }}>{assignment.title}</h3>
                          <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.875rem', lineHeight: 1.4, color: 'var(--muted-foreground)' }}>{assignment.description || 'No description provided.'}</p>
                          {assignment.instructions_edited_at && <p className="tw:mt-1 tw:mb-0 tw:text-sm">Edited {formatAcademicDateTime(assignment.instructions_edited_at)}</p>}
                          <div className="tw:mt-4 tw:flex tw:flex-wrap tw:gap-2">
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
                        : <Button color="secondary" size="sm" className="tw:mt-4" onClick={() => setEditingAssignment(assignment.id)} isDisabled={!isOnline}>Edit assignment</Button>)}
                      {canWrite && <AssignmentPointsEditor key={`${assignment.id}:${assignment.updated_at}`} assignment={assignment} online={isOnline} locked={Boolean(assignment.max_points_locked)} onSaved={loadWorkspace} />}
                      {attachments.some(file => file.task_id === assignment.id && file.purpose === 'instruction' && file.instruction_attached_at) && <div className="tw:mt-4">
                        <h4 className="tw:text-sm tw:font-semibold tw:mb-0">Activity Sheets / Templates</h4>
                        <AssignmentFiles files={attachments.filter(file => file.task_id === assignment.id && file.purpose === 'instruction' && file.instruction_attached_at)} online={isOnline} />
                      </div>}
                      {canTeach && <AssignmentInstructionFiles key={`${user?.id}:${assignment.id}`} assignment={assignment} files={attachments.filter(file => file.task_id === assignment.id && file.purpose === 'instruction' && file.instruction_attached_at)} online={isOnline} readOnly={isArchived} initialFiles={attachmentDrafts[`${user?.id}:${assignment.id}`]} onDraftChange={files => updateAttachmentDraft(`${user?.id}:${assignment.id}`, files)} onSaved={loadWorkspace} />}

                      {!canTeach && (
                        <div className="tw:mt-6 tw:rounded-lg tw:p-4" style={{ border: '1px solid var(--border)', backgroundColor: 'color-mix(in srgb, var(--muted) 30%, transparent)' }}>
                          {mySubmission ? (
                            <div style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
                              <p className="tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>Submitted {formatAcademicDateTime(mySubmission.submitted_at)}</p>
                              <p className="tw:mt-2 tw:mb-0" style={{ whiteSpace: 'pre-wrap' }}>{mySubmission.content}</p>
                              <AssignmentFiles files={attachments.filter(file => file.submission_id === mySubmission.id)} online={isOnline} />
                              <AssignmentReviewHistory key={`${user?.id}:${mySubmission.id}`} submissionId={mySubmission.id} online={isOnline} />
                              {mySubmission.feedback && <p className="tw:mt-2 tw:mb-0 tw:rounded-md tw:px-4 tw:py-2" style={{ backgroundColor: 'var(--card)' }}>Feedback: {mySubmission.feedback}</p>}
                              {mySubmission.grade !== null && <p className="tw:mt-2 tw:mb-0 tw:font-semibold tw:text-primary">Grade: {mySubmission.grade}</p>}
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
                        <div className="tw:mt-6 tw:flex tw:flex-col tw:gap-2">
                          {taskSubmissions.map(submission => {
                            return (
                              <div key={submission.id} className="tw:rounded-lg tw:p-4" style={{ border: '1px solid var(--border)', backgroundColor: 'color-mix(in srgb, var(--muted) 30%, transparent)' }}>
                                <div className="tw:flex tw:flex-col tw:md:flex-row tw:md:items-start tw:md:justify-between tw:gap-2">
                                  <div style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
                                    <p className="tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>{submission.profiles?.full_name || submission.profiles?.email || 'Student'}</p>
                                    <p className="tw:mt-1 tw:mb-0" style={{ whiteSpace: 'pre-wrap' }}>{submission.content}</p>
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
              <div className="tw:mb-6 tw:flex tw:items-center tw:justify-between tw:gap-4">
                <div>
                  <h2 className="tw:font-semibold tw:mb-0" style={{ fontSize: '14px', color: 'var(--foreground)' }}>Materials</h2>
                  <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>Links and files for this course.</p>
                </div>
                <FileText size={16} className="tw:text-primary" />
              </div>

              {canWrite && (
                <form className="tw:mb-6 tw:grid tw:min-w-0 tw:gap-4 tw:rounded-xl tw:bg-muted/40 tw:p-4"
                  onSubmit={event => { event.preventDefault(); void addMaterial() }}>
                  <h3 className="tw:mb-0 tw:text-sm tw:font-semibold">Add material</h3>
                  <fieldset disabled={saving} className="tw:grid tw:min-w-0 tw:gap-3">
                    <legend className="tw:sr-only">Material type</legend>
                    <div className="tw:flex tw:flex-wrap tw:gap-2">
                      {(['link', 'file'] as const).map(source => <Button key={source} type="button"
                        aria-pressed={materialSource === source} color={materialSource === source ? 'primary' : 'secondary'}
                        size="sm" iconLeading={source === 'link' ? ExternalLink : FileText}
                        isDisabled={saving} onClick={() => setMaterialSource(source)}>{source === 'link' ? 'Link' : 'File upload'}</Button>)}
                    </div>
                    <Input label="Material title" required value={materialForm.title} onChange={e => setMaterialForm(form => ({ ...form, title: e.target.value }))} />
                    {materialSource === 'link'
                      ? <Input label="Material link" type="url" required placeholder="https://example.com" value={materialForm.url}
                          isInvalid={Boolean(materialForm.url.trim() && !materialLink(materialForm.url.trim()))}
                          hint={materialForm.url.trim() && !materialLink(materialForm.url.trim()) ? 'Enter an HTTP or HTTPS link.' : undefined}
                          onChange={e => setMaterialForm(form => ({ ...form, url: e.target.value }))} />
                      : <CourseFilePicker id="new-course-material" label="Material file"
                          hint="PDF, Word, Excel, PowerPoint, JPEG or PNG. Maximum 10 MB."
                          files={materialFile ? [materialFile.file] : []} disabled={!isOnline || saving}
                          onSelect={files => {
                            const error = validateAssignmentFiles(files)
                            if (error) toast.error(error)
                            else setMaterialFile(files[0] ? { file: files[0], selectionId: crypto.randomUUID() } : null)
                          }} />}
                    <Textarea label="Note (optional)" rows={2} value={materialForm.description} onChange={e => setMaterialForm(form => ({ ...form, description: e.target.value }))} />
                  </fieldset>
                  <Button type="submit" color="primary" size="sm" iconLeading={Plus} className="tw:justify-self-start"
                    isDisabled={!isOnline || saving || !materialForm.title.trim() || !(materialSource === 'link' ? materialLink(materialForm.url.trim()) : materialFile)}
                    isLoading={saving}>Add Material</Button>
                </form>
              )}

              <div className="tw:flex tw:flex-col tw:gap-2">
                {materials.length === 0 ? (
                  <div className="tw:rounded-lg tw:border tw:border-dashed tw:p-6 tw:text-center tw:text-sm tw:text-muted-foreground">No materials yet.</div>
                ) : materials.map(material => {
                  const link = materialLink(material.url, window.location.href)
                  return <article id={`course-material-${material.id}`} key={material.id} tabIndex={-1}
                    className="tw:flex tw:min-w-0 tw:flex-wrap tw:items-center tw:justify-between tw:gap-3 tw:rounded-lg tw:bg-muted/40 tw:p-4">
                    <div className="tw:min-w-0 tw:flex-1 tw:basis-40 tw:[overflow-wrap:anywhere]">
                      <h3 className="tw:mb-0 tw:text-sm tw:font-semibold">{material.title}</h3>
                      {material.description && <p className="tw:mb-0 tw:mt-1 tw:text-sm tw:text-muted-foreground">{material.description}</p>}
                      {material.file_name && <p className="tw:mb-0 tw:mt-1 tw:text-xs tw:text-muted-foreground">{material.file_name}</p>}
                    </div>
                    <div className="tw:flex tw:flex-wrap tw:gap-2">
                      {link && <Button color="secondary" size="sm" href={link} target="_blank" rel="noopener noreferrer" iconLeading={ExternalLink}>Open link</Button>}
                      {material.file_path && material.file_name && <Button color="secondary" size="sm" iconLeading={Download}
                        isDisabled={!isOnline} onClick={async () => {
                          try {
                            await downloadCourseMaterial(material.file_path!, material.file_name!)
                          } catch {
                            toast.error('Download unavailable. Check your course access and retry.')
                          }
                        }}>Download file</Button>}
                    </div>
                  </article>
                })}
              </div>
            </Card>
          </WorkspaceSection>
          <WorkspaceSection active={activeSection === 'projects'} label="Course projects">
            {createdProjectBatch?.scope === `${user?.id}:${courseId}` && <Card id="course-project-results" tabIndex={-1}>
              <h2 className="tw:text-base tw:font-semibold">Project workspaces created</h2>
              <p className="tw:text-sm">Open a newly created workspace below.</p>
              <ul className="tw:mb-0">{createdProjectBatch.items.map(item => <li key={item.id}><Link to={`/projects/${item.id}`}>{item.name}</Link></li>)}</ul>
            </Card>}
            <Card>
              <div className="tw:mb-6 tw:flex tw:items-center tw:justify-between tw:gap-4">
                <div>
                  <h2 className="tw:font-semibold tw:mb-0" style={{ fontSize: '14px', color: 'var(--foreground)' }}>Student Project Work</h2>
                  <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>Student-owned individual and group work for this course section.</p>
                  {canWrite && courseId && user?.id && <div className="tw:mt-3"><AutomaticGroupingDialog accountId={user.id} courseId={courseId} online={isOnline} onCreated={async items => {
                    setCreatedProjectBatch({ scope: `${user.id}:${courseId}`, items })
                    toast.success(`${items.length} project groups created`)
                    await loadWorkspace()
                    document.getElementById('course-project-results')?.focus()
                    document.getElementById('course-project-results')?.scrollIntoView({ block: 'start', behavior: 'instant' })
                  }} /></div>}
                </div>
                <Users size={16} className="tw:text-success-foreground" />
              </div>

              {canWrite && (
                <details className="tw:mb-6">
                <summary className="tw:w-fit tw:cursor-pointer tw:rounded-md tw:px-2 tw:py-3 tw:text-sm tw:font-medium tw:text-link">
                  Create a project manually
                </summary>
                <div className="tw:mb-6 tw:flex tw:flex-col tw:gap-4 tw:rounded-lg tw:p-4" style={{ border: '1px solid var(--border)', backgroundColor: 'color-mix(in srgb, var(--muted) 30%, transparent)' }}>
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
                  <UiInput
                    id="project-due-date"
                    name="project-due-date"
                    type="date"
                    className=""
                    aria-label="Project due date"
                    value={projectForm.dueDate}
                    onChange={e => setProjectForm(form => ({ ...form, dueDate: e.target.value }))}
                  />
                  {projectForm.projectType === 'group' && (
                    <div>
                      <p className="tw:mb-2 tw:font-semibold tw:uppercase" style={{ fontSize: '.8125rem', letterSpacing: '0.04em', color: 'var(--muted-foreground)' }}>Students</p>
                      {roster.length === 0 ? (
                        <p className="tw:mb-0 tw:rounded-md tw:border tw:border-dashed tw:px-4 tw:py-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)', fontSize: '.875rem', color: 'var(--muted-foreground)' }}>Enroll students before creating a group project.</p>
                      ) : (
                        <div className="tw:flex tw:flex-col tw:gap-2">
                          {roster.map(enrollment => (
                            <div key={enrollment.student_id} className="tw:rounded-md tw:px-4 tw:py-2" style={{ backgroundColor: 'var(--card)' }}>
                              <Checkbox
                                label={enrollment.profiles?.full_name || enrollment.profiles?.email || 'Student'}
                                checked={projectForm.memberIds.includes(enrollment.student_id)}
                                disabled={groupedStudents.has(enrollment.student_id) && !projectForm.memberIds.includes(enrollment.student_id)}
                                onChange={() => toggleProjectMember(enrollment.student_id)}
                              />
                              {groupedStudents.has(enrollment.student_id) && <p className="tw:mb-0 tw:text-sm tw:text-muted-foreground tw:[overflow-wrap:anywhere]">In {groupedStudents.get(enrollment.student_id)}</p>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  {projectForm.projectType === 'individual' ? (
                    <p className="tw:mb-0 tw:rounded-md tw:border tw:border-dashed tw:px-4 tw:py-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)', fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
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
                  {projectForm.projectType === 'group' && reviewingGroup && <section aria-label="Group preview" className="tw:rounded-lg tw:border tw:bg-card tw:p-4">
                    <h4 className="tw:mb-1 tw:font-semibold">Group preview</h4>
                    <p className="tw:mb-2 tw:[overflow-wrap:anywhere]">{projectForm.name.trim()} · {projectForm.dueDate || 'No due date'}</p>
                    <ul className="tw:mb-3 tw:pl-5 tw:text-sm">{selectedGroup.map(student => <li className="tw:[overflow-wrap:anywhere]" key={student.student_id}>
                      {student.profiles?.full_name || student.profiles?.email || 'Student'}{student.student_id === projectForm.leaderId ? ' (Group Leader)' : ''}
                    </li>)}</ul>
                    <Button size="sm" color="secondary" isDisabled={saving} onClick={() => setGroupPreview('')}>Back to editing</Button>
                  </section>}
                  <Button
                    color="primary"
                    size="sm"
                    iconLeading={Plus}
                    onClick={() => {
                      if (projectForm.projectType === 'group' && !reviewingGroup) setGroupPreview(groupPreviewKey)
                      else void createCourseProject()
                    }}
                    isDisabled={!isOnline || saving || !projectForm.name.trim() || (projectForm.projectType === 'group' ? !validGroup : roster.length === 0)}
                    title={!isOnline ? 'Requires an internet connection.' : undefined}
                    isLoading={saving}
                  >
                    {projectForm.projectType === 'individual' ? 'Create for All Enrolled Students' : reviewingGroup ? 'Create Group Project' : 'Preview Group'}
                  </Button>
                </div>
                </details>
              )}

              {projects.length === 0 ? (
                <div className="tw:rounded-lg tw:border tw:border-dashed tw:px-6 tw:py-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)', fontSize: '.875rem', color: 'var(--muted-foreground)' }}>No course projects yet.</div>
              ) : (
                <div className="tw:flex tw:flex-col tw:gap-2">
                  {projects.map(project => (
                    <article key={project.id} className="tw:rounded-lg tw:px-4 tw:py-4" style={{ border: '1px solid var(--border)', backgroundColor: 'var(--card)' }}>
                      <Link to={`/projects/${project.id}`} className="tw:group tw:block tw:-m-2 tw:rounded-md tw:p-2 tw:no-underline tw:hover:bg-primary/10 tw:active:bg-primary/15 tw:focus-visible:bg-primary/10 tw:focus-visible:outline-2 tw:focus-visible:outline-ring">
                      <div className="tw:flex tw:items-start tw:justify-between tw:gap-4">
                        <div style={{ minWidth: 0 }}>
                          <p className="tw:truncate tw:font-semibold tw:mb-0" style={{ fontSize: '14px', color: 'var(--foreground)' }}>{project.name}</p>
                          <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>
                            {project.project_type === 'individual'
                              ? `Individual Project · Due ${formatAcademicDate(project.due_date)}`
                              : `Group Project · Due ${formatAcademicDate(project.due_date)} · ${project.memberCount} member${project.memberCount === 1 ? '' : 's'}`}
                          </p>
                        </div>
                        <div className="tw:flex tw:items-end tw:flex-col tw:gap-1"><Pill size="sm" color={project.submission_state === 'submitted' ? 'success' : 'neutral'}>{project.submission_state === 'submitted' ? 'Submitted' : 'In progress'}</Pill><span className="tw:font-semibold tw:text-primary" style={{ fontSize: '.8125rem' }}>{project.progress}%</span></div>
                      </div>
                      <ProgressBar className="tw:mt-4" color="coral" value={project.progress} />
                      <div className="tw:mt-2 ds-course-grid ds-course-cols-2 g-1" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>
                        <div className="ds-course-cell">{project.completedTaskCount}/{project.taskCount} tasks done</div>
                        <div className="ds-course-cell">{project.openTaskCount} open</div>
                        <div className="ds-course-cell">{project.taskCount} student tasks total</div>
                        <div className="ds-course-cell">{project.overdueTaskCount} overdue</div>
                      </div>
                      {project.project_type === 'individual'
                        ? project.ownerName && <p className="tw:mt-2 tw:mb-0" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>Owner: {project.ownerName}</p>
                        : project.groupLeader && <p className="tw:mt-2 tw:mb-0" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>Group Leader: {project.groupLeader}</p>}
                      {project.latestActivity && (
                        <p
                          className="tw:mt-1 tw:mb-0"
                          style={{
                            fontSize: '.8125rem',
                            color: 'var(--muted-foreground)',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          Latest activity: {project.latestActivity}
                        </p>
                      )}
                      <p className="tw:mt-2 tw:mb-0 tw:font-semibold tw:text-primary tw:underline-offset-4 tw:group-hover:underline tw:group-focus-visible:underline" style={{ fontSize: '.8125rem' }}>Open Project →</p>
                      </Link>
                      {canWrite && <CourseProjectAdministration
                        project={project}
                        roster={roster}
                        members={projectMemberSummaries}
                        unavailableStudentIds={projectMemberSummaries.filter(member => member.project_id !== project.id && hasActiveGroup(member)).map(member => member.user_id ?? '')}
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
            {canTeach && user && <CourseRosterManager key={`${user.id}:${courseId}`} courseId={course.id} active={activeSection === 'people'} online={isOnline} readOnly={isArchived} />}
            {canTeach && (
              <Card>
                <div className="tw:mb-6 tw:flex tw:items-center tw:justify-between tw:gap-4">
                  <div>
                    <h2 className="tw:font-semibold tw:mb-0" style={{ fontSize: '14px', color: 'var(--foreground)' }}>Student Progress</h2>
                    <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>Per-student assignment, project, and overdue work status.</p>
                  </div>
                  <Users size={16} className="tw:text-success-foreground" />
                </div>
                {studentProgress.length === 0 ? (
                  <div className="tw:rounded-lg tw:border tw:border-dashed tw:px-6 tw:py-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)', fontSize: '.875rem', color: 'var(--muted-foreground)' }}>No enrolled students to monitor yet.</div>
                ) : (
                  <div className="tw:flex tw:flex-col tw:gap-4">
                    {studentProgress.map(student => {
                      const assignmentTotal = assignments.length
                      const projectTaskLabel = `${student.completedProjectTasks}/${student.assignedProjectTasks} project tasks done`
                      const needsAttention = student.missingAssignments > 0 || student.overdueProjectTasks > 0
                      return (
                        <article key={student.studentId} className="tw:rounded-lg tw:px-4 tw:py-4" style={{ border: '1px solid var(--border)', backgroundColor: 'var(--card)' }}>
                          <div className="tw:flex tw:items-start tw:justify-between tw:gap-4">
                            <div style={{ minWidth: 0 }}>
                              <p className="tw:truncate tw:font-semibold tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--foreground)' }}>{student.name}</p>
                              <p className="tw:truncate tw:mb-0" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>{student.email}</p>
                            </div>
                            <Pill size="sm" color={needsAttention ? 'error' : 'success'} uppercase>{needsAttention ? 'Needs attention' : 'On track'}</Pill>
                          </div>
                          <div className="tw:mt-4 ds-course-grid ds-course-cols-2 ds-course-gap-2" style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>
                            <div className="ds-course-cell">{student.submittedAssignments}/{assignmentTotal} assignments submitted</div>
                            <div className="ds-course-cell">{student.missingAssignments} missing</div>
                            <div className="ds-course-cell">{student.gradedAssignments} graded</div>
                            <div className="ds-course-cell">Known-scale graded score: {student.averageGrade === null ? 'N/A' : `${student.averageGrade}%`}</div>
                            <div className="ds-course-cell">{student.ownedIndividualProjects} individual project{student.ownedIndividualProjects === 1 ? '' : 's'}</div>
                            <div className="ds-course-cell">{student.groupProjects} group project{student.groupProjects === 1 ? '' : 's'}</div>
                            <div className="ds-course-cell">{projectTaskLabel}</div>
                            <div className="ds-course-cell">{student.overdueProjectTasks} overdue task{student.overdueProjectTasks === 1 ? '' : 's'}</div>
                          </div>
                          {student.averageProjectProgress > 0 && (
                            <ProgressBar className="tw:mt-4" color="success" label="Project progress" showValue value={student.averageProjectProgress} />
                          )}
                        </article>
                      )
                    })}
                  </div>
                )}
              </Card>
            )}
            <Card>
              <div className="tw:mb-6 tw:flex tw:items-center tw:justify-between tw:gap-4">
                <div>
                  <h2 className="tw:font-semibold tw:mb-0" style={{ fontSize: '14px', color: 'var(--foreground)' }}>Roster</h2>
                  <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>Students enrolled in this section.</p>
                </div>
                <Users size={16} className="tw:text-primary" />
              </div>

              {roster.length === 0 ? (
                <div className="tw:rounded-lg tw:border tw:border-dashed tw:px-6 tw:py-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)', fontSize: '.875rem', color: 'var(--muted-foreground)' }}>No students enrolled yet.</div>
              ) : (
                <div className="tw:flex tw:flex-col tw:gap-2">
                  {roster.map(enrollment => (
                    <div key={enrollment.id} className="tw:flex tw:items-center tw:gap-4 tw:rounded-lg tw:px-4 tw:py-2" style={{ border: '1px solid var(--border)', backgroundColor: 'var(--card)' }}>
                      <Avatar
                        size="sm"
                        src={enrollment.profiles?.avatar_url ?? undefined}
                        alt=""
                        initials={enrollment.profiles?.full_name ? initialsFromName(enrollment.profiles.full_name, 'S') : (enrollment.profiles?.email || 'S').slice(0, 2).toUpperCase()}
                      />
                      <div style={{ minWidth: 0 }}>
                        <p className="tw:truncate tw:font-semibold tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--foreground)' }}>{enrollment.profiles?.full_name || 'Student'}</p>
                        <p className="tw:truncate tw:mb-0" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>{enrollment.profiles?.email || 'No email'}</p>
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
