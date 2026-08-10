import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, CheckCircle2, ExternalLink, FileText, Loader2, MessageSquare, Plus, Send, Users } from 'lucide-react'
import { toast } from 'sonner'
import { parseDate } from '@internationalized/date'
import { DatePicker } from '../components/application/date-picker/date-picker'
import useAuth from '../hooks/useAuth'
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh'
import { supabase } from '../lib/supabase'
import { getProfiles } from '../lib/profilePii'
import { Card } from '@/components/base/card/card'
import { Pill, type PillColor } from '@/components/base/badges/pill'
import { Button } from '@/components/base/buttons/button'
import { Input } from '@/components/base/input/input'
import { Textarea } from '@/components/base/textarea/textarea'
import { Select, SelectItem } from '@/components/base/select/select'
import { Checkbox } from '@/components/base/checkbox/checkbox'
import { Avatar } from '@/components/base/avatar/avatar'
import { ProgressBar } from '@/components/base/progress-bar/progress-bar'

type CourseSection = {
  id: string
  code: string | null
  name: string
  year_level: string | null
  section: string | null
  class_code: string | null
  instructor_id: string
  profiles: { full_name: string | null } | null
}

type CoursePost = {
  id: string
  title: string
  body: string
  post_type: 'announcement' | 'discussion'
  created_at: string
  author_id: string
  profiles: { full_name: string | null } | null
}

type CourseMaterial = {
  id: string
  title: string
  description: string | null
  url: string | null
  file_path: string | null
  created_at: string
}

type CourseTask = {
  id: string
  title: string
  description: string | null
  status: string | null
  priority: string | null
  due_date: string | null
  assigned_to: string | null
  created_by: string | null
}

type Enrollment = {
  id: string
  student_id: string
  profiles: { full_name: string | null; email: string | null } | null
}

type AssignmentSubmission = {
  id: string
  task_id: string
  student_id: string
  content: string | null
  attachment_url: string | null
  status: 'submitted' | 'returned' | 'graded'
  grade: number | null
  feedback: string | null
  submitted_at: string
  profiles: { full_name: string | null; email: string | null } | null
}

type CourseProject = {
  id: string
  name: string
  project_type: 'individual' | 'group'
  status: string | null
  due_date: string | null
  progress: number
  taskCount: number
  completedTaskCount: number
  openTaskCount: number
  overdueTaskCount: number
  myTaskCount: number
  memberCount: number
  groupLeader: string | null
  ownerName: string | null
  latestActivity: string | null
}

type ProjectTaskSummary = {
  project_id: string | null
  status: string | null
  due_date: string | null
  assigned_to: string | null
}

type ProjectMemberSummary = {
  project_id: string | null
  user_id: string | null
  role: string | null
  profiles: { full_name: string | null; email: string | null; role: string | null } | { full_name: string | null; email: string | null; role: string | null }[] | null
}

type ProjectActivitySummary = {
  project_id: string | null
  summary: string | null
  created_at: string
}

type StudentProgress = {
  studentId: string
  name: string
  email: string
  submittedAssignments: number
  missingAssignments: number
  gradedAssignments: number
  averageGrade: number | null
  ownedIndividualProjects: number
  groupProjects: number
  assignedProjectTasks: number
  completedProjectTasks: number
  overdueProjectTasks: number
  averageProjectProgress: number
}

type ReviewDraft = {
  grade: string
  feedback: string
}

type AssignmentForm = {
  title: string
  description: string
  priority: 'low' | 'medium' | 'high' | 'critical'
  dueDate: string
}

type ProjectForm = {
  name: string
  projectType: 'individual' | 'group'
  dueDate: string
  memberIds: string[]
  leaderId: string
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

function formatDate(value: string | null) {
  if (!value) return 'No due date'
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

function isTaskOpen(status: string | null) {
  return status !== 'completed' && status !== 'cancelled'
}

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .map(word => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'S'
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
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [course, setCourse] = useState<CourseSection | null>(null)
  const [posts, setPosts] = useState<CoursePost[]>([])
  const [materials, setMaterials] = useState<CourseMaterial[]>([])
  const [assignments, setAssignments] = useState<CourseTask[]>([])
  const [roster, setRoster] = useState<Enrollment[]>([])
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([])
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
  const [submissionDrafts, setSubmissionDrafts] = useState<Record<string, string>>({})
  const [reviewDrafts, setReviewDrafts] = useState<Record<string, ReviewDraft>>({})
  const [saving, setSaving] = useState(false)

  const canTeach = user?.role === 'admin' || (user?.role === 'instructor' && course?.instructor_id === user.id)

  const clearWorkspace = useCallback(() => {
    setCourse(null)
    setPosts([])
    setMaterials([])
    setAssignments([])
    setRoster([])
    setSubmissions([])
    setProjects([])
    setProjectTaskSummaries([])
    setProjectMemberSummaries([])
  }, [])

  const loadWorkspace = useCallback(async (isBackground = false) => {
    if (!courseId) {
      clearWorkspace()
      setLoading(false)
      return
    }
    if (!isBackground) {
      setLoading(true)
      clearWorkspace()
    }

    try {
      const { data: courseData, error: courseError } = await supabase
        .from('course_sections')
        .select('id, name, code, year_level, section, instructor_id')
        .eq('id', courseId)
        .single()

      if (courseError) throw courseError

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
        supabase
          .from('tasks')
          .select('id, title, description, status, priority, due_date, assigned_to, created_by')
          .eq('section_id', courseId)
          .order('due_date', { ascending: true }),
        supabase
          .from('enrollments')
          .select('id, student_id')
          .eq('section_id', courseId),
        supabase
          .from('projects')
          .select('id, name, project_type, status, due_date')
          .eq('section_id', courseId)
          .is('archived_at', null)
          .order('created_at', { ascending: false }),
      ])

      if (postsResult.error) throw postsResult.error
      if (materialsResult.error) throw materialsResult.error
      if (tasksResult.error) throw tasksResult.error
      if (rosterResult.error) throw rosterResult.error
      if (projectsResult.error) throw projectsResult.error

      const courseTasks = (tasksResult.data ?? []) as CourseTask[]
      const taskIds = courseTasks.map(task => task.id)
      let submissionRows: AssignmentSubmission[] = []
      let projectRows: CourseProject[] = ((projectsResult.data ?? []) as Array<Pick<CourseProject, 'id' | 'name' | 'project_type' | 'status' | 'due_date'>>).map(project => ({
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
        const { data, error } = await supabase
          .from('assignment_submissions')
          .select('id, task_id, student_id, content, attachment_url, status, grade, feedback, submitted_at')
          .in('task_id', taskIds)
          .order('submitted_at', { ascending: false })

        if (error) throw error
        submissionRows = ((data ?? []) as unknown as AssignmentSubmission[]).map(row => ({ ...row, profiles: null }))
      }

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

        const projectTasks = (projectTasksResult.data ?? []) as ProjectTaskSummary[]
        const projectMembers = (projectMembersResult.data ?? []) as unknown as ProjectMemberSummary[]
        const projectActivities = (projectActivityResult.data ?? []) as ProjectActivitySummary[]
        setProjectTaskSummaries(projectTasks)
        setProjectMemberSummaries(projectMembers)
        const memberProfilesById = await getProfiles(projectMembers.map(member => member.user_id))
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
      normalizedCourse.profiles = profilesById.get(normalizedCourse.instructor_id) ?? null

      setCourse(normalizedCourse)
      setPosts(postRows.map(post => ({ ...post, profiles: profilesById.get(post.author_id) ?? null })))
      setMaterials((materialsResult.data ?? []) as unknown as CourseMaterial[])
      setAssignments(courseTasks)
      setRoster(rosterRows.map(enrollment => ({ ...enrollment, profiles: profilesById.get(enrollment.student_id) ?? null })))
      setSubmissions(submissionRows.map(submission => ({ ...submission, profiles: profilesById.get(submission.student_id) ?? null })))
      setProjects(projectRows)
    } catch (error) {
      if (!isBackground) {
        clearWorkspace()
        toast.error('Course workspace failed to load', {
          description: error instanceof Error ? error.message : 'Please try again.',
        })
      }
    } finally {
      if (!isBackground) setLoading(false)
    }
  }, [clearWorkspace, courseId, user])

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
    if (!courseId || !user?.id || !postForm.title.trim()) return
    setSaving(true)
    try {
      const { error } = await supabase.from('course_posts').insert({
        section_id: courseId,
        author_id: user.id,
        title: postForm.title.trim(),
        body: postForm.body.trim(),
        post_type: 'announcement',
      })
      if (error) throw error
      toast.success('Course post published')
      setPostForm({ title: '', body: '' })
      await loadWorkspace()
    } catch (error) {
      toast.error('Post was not saved', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function addMaterial() {
    if (!courseId || !user?.id || !materialForm.title.trim() || !materialForm.url.trim()) return
    setSaving(true)
    try {
      const { error } = await supabase.from('course_materials').insert({
        section_id: courseId,
        created_by: user.id,
        title: materialForm.title.trim(),
        description: materialForm.description.trim() || null,
        url: materialForm.url.trim(),
      })
      if (error) throw error
      toast.success('Material added')
      setMaterialForm({ title: '', description: '', url: '' })
      await loadWorkspace()
    } catch (error) {
      toast.error('Material was not saved', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function createAssignment() {
    if (!courseId || !user?.id || !course || !assignmentForm.title.trim()) return
    setSaving(true)
    try {
      const dueDate = assignmentForm.dueDate
        ? new Date(`${assignmentForm.dueDate}T23:59:00`).toISOString()
        : null

      const { error } = await supabase.from('tasks').insert({
        section_id: courseId,
        created_by: user.id,
        title: assignmentForm.title.trim(),
        description: assignmentForm.description.trim() || null,
        priority: assignmentForm.priority,
        due_date: dueDate,
        status: 'todo',
        course: course.code || course.name,
      })

      if (error) throw error
      toast.success('Assignment created')
      setAssignmentForm({ title: '', description: '', priority: 'medium', dueDate: '' })
      await loadWorkspace()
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
    if (!courseId || !user?.id || !projectForm.name.trim()) return
    if (projectForm.projectType === 'group' && !projectForm.leaderId) return
    if (projectForm.projectType === 'individual' && roster.length === 0) return
    setSaving(true)
    try {
      const projectName = projectForm.name.trim()
      if (projectForm.projectType === 'individual') {
        const projectRows = roster.map(enrollment => ({
          name: `${projectName} - ${enrollment.profiles?.full_name || enrollment.profiles?.email || 'Student'}`,
          section_id: courseId,
          created_by: user.id,
          project_type: 'individual' as const,
          due_date: projectForm.dueDate || null,
          status: 'active',
        }))

        const { data: createdProjects, error: projectError } = await supabase
          .from('projects')
          .insert(projectRows)
          .select('id, name')

        if (projectError) throw projectError

        const projectsByStudent = roster.map((enrollment, index) => ({ enrollment, project: createdProjects?.[index] }))
        const { error: memberError } = await supabase.from('project_members').insert(
          projectsByStudent
            .filter(({ project }) => project?.id)
            .map(({ enrollment, project }) => ({ project_id: project?.id, user_id: enrollment.student_id, role: 'manager' }))
        )
        if (memberError) throw memberError

        const activityRows = projectsByStudent
          .filter(({ project }) => project?.id)
          .map(({ enrollment, project }) => ({
            project_id: project?.id,
            actor_id: user.id,
            action: 'created_project',
            summary: `created individual project for ${enrollment.profiles?.full_name || enrollment.profiles?.email || 'a student'}`,
          }))
        if (activityRows.length > 0) {
          await supabase.from('project_activity').insert(activityRows)
        }

        toast.success(`Individual projects created for ${createdProjects?.length || 0} student${createdProjects?.length === 1 ? '' : 's'}`)
        setProjectForm({ name: '', projectType: 'group', dueDate: '', memberIds: [], leaderId: '' })
        await loadWorkspace()
        return
      }

      const { data: project, error: projectError } = await supabase
        .from('projects')
        .insert({
          name: projectName,
          section_id: courseId,
          created_by: user.id,
          project_type: projectForm.projectType,
          due_date: projectForm.dueDate || null,
          status: 'active',
        })
        .select('id')
        .single()

      if (projectError) throw projectError

      const memberRows = projectForm.memberIds.map(studentId => ({
          project_id: project.id,
          user_id: studentId,
          role: studentId === projectForm.leaderId ? 'manager' : 'member',
        }))

      if (memberRows.length > 0) {
        const { error: memberError } = await supabase.from('project_members').insert(memberRows)
        if (memberError) throw memberError
      }

      const leader = roster.find(enrollment => enrollment.student_id === projectForm.leaderId)
      await supabase.from('project_activity').insert({
        project_id: project.id,
        actor_id: user.id,
        action: 'created_project',
        summary: `created course group project with ${leader?.profiles?.full_name || 'a student'} as Group Leader`,
      })

      toast.success('Group project created')
      setProjectForm({ name: '', projectType: 'group', dueDate: '', memberIds: [], leaderId: '' })
      await loadWorkspace()
    } catch (error) {
      toast.error('Project was not saved', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function submitAssignment(taskId: string) {
    if (!user?.id) return
    const content = submissionDrafts[taskId]?.trim()
    if (!content) return
    setSaving(true)
    try {
      const { error } = await supabase.from('assignment_submissions').upsert({
        task_id: taskId,
        student_id: user.id,
        content,
        status: 'submitted',
        submitted_at: new Date().toISOString(),
      }, { onConflict: 'task_id,student_id' })
      if (error) throw error
      toast.success('Assignment submitted')
      setSubmissionDrafts(current => ({ ...current, [taskId]: '' }))
      await loadWorkspace()
    } catch (error) {
      toast.error('Submission failed', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function reviewSubmission(submission: AssignmentSubmission) {
    const draft = reviewDrafts[submission.id]
    if (!draft?.feedback.trim() && !draft?.grade.trim()) return
    setSaving(true)
    try {
      const { error } = await supabase
        .from('assignment_submissions')
        .update({
          feedback: draft.feedback.trim() || null,
          grade: draft.grade.trim() ? Number(draft.grade) : null,
          status: draft.grade.trim() ? 'graded' : 'returned',
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', submission.id)

      if (error) throw error
      toast.success('Submission reviewed')
      await loadWorkspace()
    } catch (error) {
      toast.error('Review failed', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-deep-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading course workspace...
      </div>
    )
  }

  if (!course) {
    return (
      <div className="rounded-xl border border-dashed border-border-warm bg-surface p-8 text-center">
        <p className="text-sm font-medium text-deep-100">Course not found</p>
        <Link to="/courses" className="mt-3 inline-flex text-xs font-semibold text-accent hover:text-accent-dark">Back to courses</Link>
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
              detail: `${missing} missing · Due ${formatDate(assignment.due_date)}`,
              href: `#assignment-${assignment.id}`,
            }
          }),
            ...projects.map(project => {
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
          averageGrade: gradedSubmissions.length > 0
            ? Math.round(gradedSubmissions.reduce((sum, submission) => sum + (submission.grade || 0), 0) / gradedSubmissions.length)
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
    <div className="space-y-5">
      <Card>
        <Link to="/courses" className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-deep-400 transition-colors hover:text-accent">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to courses
        </Link>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Pill color="coral" size="sm" uppercase>{course.code || 'COURSE'}</Pill>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-deep-50">{course.name}</h1>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Pill size="sm" color="neutral">Year: {course.year_level || 'No year level'}</Pill>
              <Pill size="sm" color="neutral">Section: {course.section || 'No section'}</Pill>
              {canTeach && <Pill size="sm" color="coral">Class Code: {course.class_code || 'Generating...'}</Pill>}
              <Pill size="sm" color="neutral">Instructor: {course.profiles?.full_name || 'Not assigned'}</Pill>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-surface-warm/60 px-4 py-2">
              <div className="text-lg font-bold text-deep-50">{assignments.length}</div>
              <div className="text-[10px] uppercase tracking-wider text-deep-400">Assignments</div>
            </div>
            <div className="rounded-lg bg-surface-warm/60 px-4 py-2">
              <div className="text-lg font-bold text-deep-50">{materials.length}</div>
              <div className="text-[10px] uppercase tracking-wider text-deep-400">Materials</div>
            </div>
            <div className="rounded-lg bg-surface-warm/60 px-4 py-2">
              <div className="text-lg font-bold text-deep-50">{roster.length}</div>
              <div className="text-[10px] uppercase tracking-wider text-deep-400">Students</div>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_0.9fr]">
        <div className="space-y-5">
          <Card>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-deep-50">Course Stream</h2>
                <p className="mt-1 text-xs text-deep-400">Instructor posts and class updates.</p>
              </div>
              <MessageSquare className="h-4 w-4 text-accent" />
            </div>

            {canTeach && (
              <div className="mb-4 rounded-lg border border-border-cream bg-surface-warm/30 p-3">
                <Input
                  aria-label="Announcement title"
                  placeholder="Announcement title"
                  value={postForm.title}
                  onChange={value => setPostForm(form => ({ ...form, title: value }))}
                />
                <Textarea
                  aria-label="Course update"
                  placeholder="Write a course update..."
                  rows={3}
                  className="mt-2"
                  value={postForm.body}
                  onChange={value => setPostForm(form => ({ ...form, body: value }))}
                />
                <Button color="primary" size="sm" iconLeading={Send} className="mt-2" onClick={createPost} isDisabled={saving || !postForm.title.trim()} isLoading={saving}>
                  Publish Post
                </Button>
              </div>
            )}

            <div className="space-y-3">
              {posts.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border-warm bg-surface px-4 py-6 text-center text-xs text-deep-400">
                  No course posts yet.
                </div>
              ) : posts.map(post => (
                <article key={post.id} className="rounded-lg border border-border-cream bg-surface px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-deep-100">{post.title}</h3>
                      <p className="mt-1 text-[11px] text-deep-400">{post.profiles?.full_name || 'Instructor'} · {formatDateTime(post.created_at)}</p>
                    </div>
                    <Pill size="sm" color={post.post_type === 'announcement' ? 'info' : 'purple'} uppercase>{post.post_type}</Pill>
                  </div>
                  {post.body && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-deep-300">{post.body}</p>}
                </article>
              ))}
            </div>
          </Card>

          <Card>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-deep-50">Assignments</h2>
                <p className="mt-1 text-xs text-deep-400">Coursework, submissions, and instructor review.</p>
              </div>
              <CheckCircle2 className="h-4 w-4 text-emerald" />
            </div>

            {canTeach && (
              <div className="mb-4 rounded-lg border border-border-cream bg-surface-warm/30 p-3">
                <div className="grid gap-3 md:grid-cols-[1fr_150px_150px]">
                  <Input
                    aria-label="Assignment title"
                    placeholder="Assignment title"
                    value={assignmentForm.title}
                    onChange={value => setAssignmentForm(form => ({ ...form, title: value }))}
                  />
                  <Select
                    aria-label="Assignment priority"
                    selectedKey={assignmentForm.priority}
                    onSelectionChange={key => setAssignmentForm(form => ({ ...form, priority: key as AssignmentForm['priority'] }))}
                  >
                    <SelectItem id="low" label="Low" />
                    <SelectItem id="medium" label="Medium" />
                    <SelectItem id="high" label="High" />
                    <SelectItem id="critical" label="Critical" />
                  </Select>
                  <DatePicker
                    aria-label="Assignment due date"
                    value={assignmentForm.dueDate ? parseDate(assignmentForm.dueDate) : null}
                    onChange={(newValue) => setAssignmentForm(form => ({ ...form, dueDate: newValue ? newValue.toString() : '' }))}
                  />
                </div>
                <Textarea
                  aria-label="Assignment instructions"
                  placeholder="Assignment instructions"
                  rows={3}
                  className="mt-2"
                  value={assignmentForm.description}
                  onChange={value => setAssignmentForm(form => ({ ...form, description: value }))}
                />
                <Button color="primary" size="sm" iconLeading={Plus} className="mt-2" onClick={createAssignment} isDisabled={saving || !assignmentForm.title.trim()} isLoading={saving}>
                  Create Assignment
                </Button>
              </div>
            )}

            <div className="space-y-3">
              {assignments.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border-warm bg-surface px-4 py-6 text-center text-xs text-deep-400">
                  No course assignments yet.
                </div>
              ) : assignments.map(assignment => {
                const taskSubmissions = submissions.filter(submission => submission.task_id === assignment.id)
                const mySubmission = taskSubmissions.find(submission => submission.student_id === user?.id)
                return (
                  <article id={`assignment-${assignment.id}`} key={assignment.id} className="rounded-lg border border-border-cream bg-surface p-4">
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-deep-100">{assignment.title}</h3>
                        <p className="mt-1 text-xs leading-5 text-deep-400">{assignment.description || 'No description provided.'}</p>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <Pill size="sm" color="neutral" dot>Due {formatDate(assignment.due_date)}</Pill>
                          <Pill size="sm" color={priorityPillColor(assignment.priority)} uppercase>{assignment.priority || 'medium'}</Pill>
                          <Pill size="sm" color="neutral">{taskSubmissions.length}/{roster.length} submitted</Pill>
                        </div>
                      </div>
                      {mySubmission && (
                        <Pill size="sm" color={submissionPillColor(mySubmission.status)} uppercase>{mySubmission.status}</Pill>
                      )}
                    </div>

                    {!canTeach && (
                      <div className="mt-4 rounded-lg border border-border-cream bg-surface-warm/30 p-3">
                        {mySubmission ? (
                          <div className="text-xs text-deep-300">
                            <p className="font-semibold text-deep-100">Submitted {formatDateTime(mySubmission.submitted_at)}</p>
                            <p className="mt-2 whitespace-pre-wrap">{mySubmission.content}</p>
                            {mySubmission.feedback && <p className="mt-2 rounded-md bg-surface px-3 py-2">Feedback: {mySubmission.feedback}</p>}
                            {mySubmission.grade !== null && <p className="mt-2 font-semibold text-accent-dark">Grade: {mySubmission.grade}</p>}
                          </div>
                        ) : (
                          <>
                            <Textarea
                              aria-label="Assignment submission"
                              placeholder="Write your answer or paste your submission link..."
                              rows={3}
                              value={submissionDrafts[assignment.id] || ''}
                              onChange={value => setSubmissionDrafts(current => ({ ...current, [assignment.id]: value }))}
                            />
                            <Button color="primary" size="sm" className="mt-2" onClick={() => submitAssignment(assignment.id)} isDisabled={saving || !submissionDrafts[assignment.id]?.trim()} isLoading={saving}>
                              Submit Assignment
                            </Button>
                          </>
                        )}
                      </div>
                    )}

                    {canTeach && taskSubmissions.length > 0 && (
                      <div className="mt-4 space-y-2">
                        {taskSubmissions.map(submission => {
                          const draft = reviewDrafts[submission.id] || { grade: submission.grade?.toString() || '', feedback: submission.feedback || '' }
                          return (
                            <div key={submission.id} className="rounded-lg border border-border-cream bg-surface-warm/30 p-3">
                              <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                                <div className="text-xs text-deep-300">
                                  <p className="font-semibold text-deep-100">{submission.profiles?.full_name || submission.profiles?.email || 'Student'}</p>
                                  <p className="mt-1 whitespace-pre-wrap">{submission.content}</p>
                                </div>
                                <Pill size="sm" color={submissionPillColor(submission.status)} uppercase>{submission.status}</Pill>
                              </div>
                              <div className="mt-3 grid gap-2 md:grid-cols-[90px_1fr_auto]">
                                <Input
                                  aria-label="Grade"
                                  placeholder="Grade"
                                  value={draft.grade}
                                  onChange={value => setReviewDrafts(current => ({ ...current, [submission.id]: { ...draft, grade: value } }))}
                                />
                                <Input
                                  aria-label="Feedback"
                                  placeholder="Feedback"
                                  value={draft.feedback}
                                  onChange={value => setReviewDrafts(current => ({ ...current, [submission.id]: { ...draft, feedback: value } }))}
                                />
                                <Button color="primary" size="sm" onClick={() => reviewSubmission(submission)} isDisabled={saving} isLoading={saving}>
                                  Review
                                </Button>
                              </div>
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
        </div>

        <aside className="space-y-5">
          {canTeach && (
            <Card>
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-deep-50">Priority Matrix</h2>
                  <p className="mt-1 text-xs text-deep-400">Urgent course work and project progress signals.</p>
                </div>
                <CheckCircle2 className="h-4 w-4 text-amber" />
              </div>
              {instructorPriorityItems.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border-warm bg-surface px-4 py-6 text-center text-xs text-deep-400">No urgent course or project items.</div>
              ) : (
                <div className="space-y-2">
                  {instructorPriorityItems.map(item => (
                    <Link key={item.id} to={item.href} className="block rounded-lg border border-border-cream bg-surface px-3 py-3 transition-colors hover:border-accent/30">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-deep-100">{item.title}</p>
                          <p className="mt-1 text-[11px] text-deep-400">{item.type} · {item.detail}</p>
                        </div>
                        <Pill size="sm" color={item.urgency === 'Urgent' ? 'error' : 'neutral'} uppercase>{item.urgency}</Pill>
                      </div>
                      <p className="mt-2 text-[10px] font-semibold text-accent-dark">{item.importance}</p>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          )}

          {canTeach && (
            <Card>
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-deep-50">Student Progress</h2>
                  <p className="mt-1 text-xs text-deep-400">Per-student assignment, project, and overdue work status.</p>
                </div>
                <Users className="h-4 w-4 text-emerald" />
              </div>
              {studentProgress.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border-warm bg-surface px-4 py-6 text-center text-xs text-deep-400">No enrolled students to monitor yet.</div>
              ) : (
                <div className="space-y-3">
                  {studentProgress.map(student => {
                    const assignmentTotal = assignments.length
                    const projectTaskLabel = `${student.completedProjectTasks}/${student.assignedProjectTasks} project tasks done`
                    const needsAttention = student.missingAssignments > 0 || student.overdueProjectTasks > 0
                    return (
                      <article key={student.studentId} className="rounded-lg border border-border-cream bg-surface px-3 py-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-deep-100">{student.name}</p>
                            <p className="truncate text-[11px] text-deep-400">{student.email}</p>
                          </div>
                          <Pill size="sm" color={needsAttention ? 'error' : 'success'} uppercase>{needsAttention ? 'Needs attention' : 'On track'}</Pill>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-2 text-[10px] text-deep-400">
                          <span>{student.submittedAssignments}/{assignmentTotal} assignments submitted</span>
                          <span>{student.missingAssignments} missing</span>
                          <span>{student.gradedAssignments} graded</span>
                          <span>Avg grade: {student.averageGrade ?? 'N/A'}</span>
                          <span>{student.ownedIndividualProjects} individual project{student.ownedIndividualProjects === 1 ? '' : 's'}</span>
                          <span>{student.groupProjects} group project{student.groupProjects === 1 ? '' : 's'}</span>
                          <span>{projectTaskLabel}</span>
                          <span>{student.overdueProjectTasks} overdue task{student.overdueProjectTasks === 1 ? '' : 's'}</span>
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
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-deep-50">Materials</h2>
                <p className="mt-1 text-xs text-deep-400">Links and files for this course.</p>
              </div>
              <FileText className="h-4 w-4 text-accent" />
            </div>

            {canTeach && (
              <div className="mb-4 space-y-2 rounded-lg border border-border-cream bg-surface-warm/30 p-3">
                <Input aria-label="Material title" placeholder="Material title" value={materialForm.title} onChange={value => setMaterialForm(form => ({ ...form, title: value }))} />
                <Input aria-label="Material link" placeholder="https://resource-link" value={materialForm.url} onChange={value => setMaterialForm(form => ({ ...form, url: value }))} />
                <Textarea aria-label="Material note" placeholder="Optional note" rows={2} value={materialForm.description} onChange={value => setMaterialForm(form => ({ ...form, description: value }))} />
                <Button color="primary" size="sm" onClick={addMaterial} isDisabled={saving || !materialForm.title.trim() || !materialForm.url.trim()} isLoading={saving}>Add Material</Button>
              </div>
            )}

            <div className="space-y-2">
              {materials.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border-warm bg-surface px-4 py-6 text-center text-xs text-deep-400">No materials yet.</div>
              ) : materials.map(material => (
                <a key={material.id} href={material.url || '#'} target="_blank" rel="noopener noreferrer" className="block rounded-lg border border-border-cream bg-surface px-3 py-3 transition-colors hover:border-accent/30">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-deep-100">{material.title}</p>
                      {material.description && <p className="mt-1 text-xs leading-5 text-deep-400">{material.description}</p>}
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-deep-400" />
                  </div>
                </a>
              ))}
            </div>
          </Card>

          <Card>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-deep-50">Roster</h2>
                <p className="mt-1 text-xs text-deep-400">Students enrolled in this section.</p>
              </div>
              <Users className="h-4 w-4 text-accent" />
            </div>

            {roster.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border-warm bg-surface px-4 py-6 text-center text-xs text-deep-400">No students enrolled yet.</div>
            ) : (
              <div className="space-y-2">
                {roster.map(enrollment => (
                  <div key={enrollment.id} className="flex items-center gap-3 rounded-lg border border-border-cream bg-surface px-3 py-2">
                    <Avatar
                      size="sm"
                      initials={enrollment.profiles?.full_name ? initials(enrollment.profiles.full_name) : (enrollment.profiles?.email || 'S').slice(0, 2).toUpperCase()}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-deep-100">{enrollment.profiles?.full_name || 'Student'}</p>
                      <p className="truncate text-[11px] text-deep-400">{enrollment.profiles?.email || 'No email'}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-deep-50">Course Projects</h2>
                <p className="mt-1 text-xs text-deep-400">Individual and group projects created for this course section.</p>
              </div>
              <Users className="h-4 w-4 text-emerald" />
            </div>

            {canTeach && (
              <div className="mb-4 space-y-3 rounded-lg border border-border-cream bg-surface-warm/30 p-3">
                <Input
                  aria-label="Project title"
                  placeholder="Project title"
                  value={projectForm.name}
                  onChange={value => setProjectForm(form => ({ ...form, name: value }))}
                />
                <Select
                  aria-label="Project Type"
                  selectedKey={projectForm.projectType}
                  onSelectionChange={key => setProjectForm(form => ({ ...form, projectType: key as ProjectForm['projectType'], memberIds: [], leaderId: '' }))}
                >
                  <SelectItem id="individual" label="Individual Project" />
                  <SelectItem id="group" label="Group Project" />
                </Select>
                <DatePicker
                  aria-label="Project due date"
                  value={projectForm.dueDate ? parseDate(projectForm.dueDate) : null}
                  onChange={(newValue) => setProjectForm(form => ({ ...form, dueDate: newValue ? newValue.toString() : '' }))}
                />
                {projectForm.projectType === 'group' && (
                  <div>
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-deep-400">Students</p>
                    {roster.length === 0 ? (
                      <p className="rounded-md border border-dashed border-border-warm bg-surface px-3 py-3 text-xs text-deep-400">Enroll students before creating a group project.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {roster.map(enrollment => (
                          <div key={enrollment.student_id} className="rounded-md bg-surface px-3 py-2">
                            <Checkbox
                              label={enrollment.profiles?.full_name || enrollment.profiles?.email || 'Student'}
                              isSelected={projectForm.memberIds.includes(enrollment.student_id)}
                              onChange={() => toggleProjectMember(enrollment.student_id)}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {projectForm.projectType === 'individual' ? (
                  <p className="rounded-md border border-dashed border-border-warm bg-surface px-3 py-3 text-xs text-deep-400">
                    Creates one separate individual workspace for each enrolled student. Students are assigned as Owner automatically.
                  </p>
                ) : (
                  <Select
                    aria-label="Group Leader"
                    placeholder="Select Group Leader"
                    selectedKey={projectForm.leaderId || null}
                    onSelectionChange={key => setProjectForm(form => ({ ...form, leaderId: key ? String(key) : '' }))}
                  >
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
                  isDisabled={saving || !projectForm.name.trim() || (projectForm.projectType === 'group' ? !projectForm.leaderId : roster.length === 0)}
                  isLoading={saving}
                >
                  {projectForm.projectType === 'individual' ? 'Create for All Enrolled Students' : 'Create Group Project'}
                </Button>
              </div>
            )}

            {projects.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border-warm bg-surface px-4 py-6 text-center text-xs text-deep-400">No course projects yet.</div>
            ) : (
              <div className="space-y-2">
                {projects.map(project => (
                  <Link key={project.id} to={`/projects/${project.id}`} className="block rounded-lg border border-border-cream bg-surface px-3 py-3 transition-colors hover:border-accent/30">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-deep-100">{project.name}</p>
                        <p className="mt-1 text-[11px] text-deep-400">
                          {project.project_type === 'individual'
                            ? `Individual Project · Due ${formatDate(project.due_date)}`
                            : `Group Project · Due ${formatDate(project.due_date)} · ${project.memberCount} member${project.memberCount === 1 ? '' : 's'}`}
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold text-accent-dark">{project.progress}%</span>
                    </div>
                    <ProgressBar className="mt-3" color="coral" value={project.progress} />
                    <div className="mt-2 grid grid-cols-2 gap-1 text-[10px] text-deep-400">
                      <span>{project.completedTaskCount}/{project.taskCount} tasks done</span>
                      <span>{project.openTaskCount} open</span>
                      <span>{project.myTaskCount} assigned to me</span>
                      <span>{project.overdueTaskCount} overdue</span>
                    </div>
                    {project.project_type === 'individual'
                      ? project.ownerName && <p className="mt-2 text-[11px] text-deep-400">Owner: {project.ownerName}</p>
                      : project.groupLeader && <p className="mt-2 text-[11px] text-deep-400">Group Leader: {project.groupLeader}</p>}
                    {project.latestActivity && <p className="mt-1 line-clamp-2 text-[11px] text-deep-400">Latest activity: {project.latestActivity}</p>}
                    <p className="mt-2 text-[11px] font-semibold text-accent-dark">Open Project →</p>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <div className="flex items-start gap-3">
              <BookOpen className="mt-0.5 h-4 w-4 text-accent" />
              <div>
                <h2 className="text-sm font-bold text-deep-50">Native Classroom Module</h2>
                <p className="mt-1 text-xs leading-5 text-deep-400">
                  This workspace keeps course posts, materials, assignments, roster, submissions, and feedback inside DevSched using Supabase.
                </p>
              </div>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  )
}
