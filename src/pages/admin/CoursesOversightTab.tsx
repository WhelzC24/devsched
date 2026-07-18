import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, CheckCircle2, ClipboardList, FileText, Loader2, MessageSquare, Users } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'

type CourseSection = {
  id: string
  code: string | null
  name: string
  instructor_id: string | null
}

type Profile = {
  id: string
  full_name: string | null
  email: string | null
}

type Enrollment = {
  section_id: string
  student_id: string
}

type CourseTask = {
  id: string
  section_id: string | null
  status: string | null
  due_date: string | null
}

type SectionRow = CourseSection & {
  instructor: Profile | null
  students: number
  assignments: number
  pendingAssignments: number
  posts: number
  materials: number
  submissions: number
  gradedSubmissions: number
  nextDueDate: string | null
}

function formatDate(value: string | null) {
  if (!value) return 'No due date'
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function CoursesOversightTab() {
  const [loading, setLoading] = useState(true)
  const [sections, setSections] = useState<SectionRow[]>([])

  const loadCourses = useCallback(async () => {
    setLoading(true)
    try {
      const [sectionsResult, profilesResult, enrollmentsResult, tasksResult, postsResult, materialsResult, submissionsResult] = await Promise.all([
        supabase.from('course_sections').select('id, code, name, instructor_id').order('name', { ascending: true }),
        supabase.from('profiles').select('id, full_name, email'),
        supabase.from('enrollments').select('section_id, student_id'),
        supabase.from('tasks').select('id, section_id, status, due_date').not('section_id', 'is', null),
        supabase.from('course_posts').select('id, section_id'),
        supabase.from('course_materials').select('id, section_id'),
        supabase.from('assignment_submissions').select('id, task_id, status'),
      ])

      if (sectionsResult.error) throw sectionsResult.error
      if (profilesResult.error) throw profilesResult.error
      if (enrollmentsResult.error) throw enrollmentsResult.error
      if (tasksResult.error) throw tasksResult.error
      if (postsResult.error) throw postsResult.error
      if (materialsResult.error) throw materialsResult.error
      if (submissionsResult.error) throw submissionsResult.error

      const profilesById = new Map((profilesResult.data ?? []).map(profile => [profile.id, profile as Profile]))
      const enrollments = (enrollmentsResult.data ?? []) as Enrollment[]
      const tasks = (tasksResult.data ?? []) as CourseTask[]
      const taskSectionById = new Map(tasks.map(task => [task.id, task.section_id]))

      setSections(((sectionsResult.data ?? []) as CourseSection[]).map(section => {
        const sectionTasks = tasks.filter(task => task.section_id === section.id)
        const submissions = (submissionsResult.data ?? []).filter(submission => taskSectionById.get(submission.task_id) === section.id)
        const nextDueDate = sectionTasks
          .map(task => task.due_date)
          .filter((date): date is string => Boolean(date))
          .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0] ?? null

        return {
          ...section,
          instructor: section.instructor_id ? profilesById.get(section.instructor_id) ?? null : null,
          students: enrollments.filter(enrollment => enrollment.section_id === section.id).length,
          assignments: sectionTasks.length,
          pendingAssignments: sectionTasks.filter(task => task.status !== 'completed').length,
          posts: (postsResult.data ?? []).filter(post => post.section_id === section.id).length,
          materials: (materialsResult.data ?? []).filter(material => material.section_id === section.id).length,
          submissions: submissions.length,
          gradedSubmissions: submissions.filter(submission => submission.status === 'graded').length,
          nextDueDate,
        }
      }))
    } catch (error) {
      toast.error('Course oversight failed to load', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    queueMicrotask(() => { void loadCourses() })
  }, [loadCourses])

  const totals = useMemo(() => sections.reduce((acc, section) => ({
    courses: acc.courses + 1,
    students: acc.students + section.students,
    assignments: acc.assignments + section.assignments,
    submissions: acc.submissions + section.submissions,
  }), { courses: 0, students: 0, assignments: 0, submissions: 0 }), [sections])

  if (loading) {
    return <div className="glass-card flex items-center gap-2 p-5 text-sm text-deep-300"><Loader2 className="h-4 w-4 animate-spin" /> Loading course oversight...</div>
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { icon: BookOpen, value: totals.courses, label: 'Courses', sub: 'Active sections', tone: 'text-accent bg-accent/10' },
          { icon: Users, value: totals.students, label: 'Enrollments', sub: 'Student seats', tone: 'text-emerald bg-emerald/10' },
          { icon: ClipboardList, value: totals.assignments, label: 'Assignments', sub: 'Course tasks', tone: 'text-amber bg-amber/10' },
          { icon: CheckCircle2, value: totals.submissions, label: 'Submissions', sub: 'Student work', tone: 'text-rose bg-rose/10' },
        ].map(stat => (
          <div key={stat.label} className="stat-card">
            <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${stat.tone}`}><stat.icon className="h-[18px] w-[18px]" /></div>
            <div className="mt-3 text-2xl font-bold text-deep-50">{stat.value}</div>
            <div className="text-[11px] text-deep-300">{stat.label}</div>
            <div className="mt-1 text-[10px] text-deep-400">{stat.sub}</div>
          </div>
        ))}
      </div>

      <div className="glass-card p-5">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-deep-50">Course Oversight</h3>
          <p className="mt-1 text-xs text-deep-400">Administrative visibility into course workspaces, resources, rosters, and submission flow.</p>
        </div>
        <div className="grid gap-3 xl:grid-cols-2">
          {sections.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-cream p-6 text-center text-xs text-deep-400 xl:col-span-2">No courses found.</div>
          ) : sections.map(section => (
            <article key={section.id} className="rounded-xl border border-border-cream bg-surface-warm/20 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-deep-50">{section.name}</div>
                  <div className="mt-1 text-[11px] text-deep-400">{section.code || 'No code'} · {section.instructor?.full_name || section.instructor?.email || 'No instructor'}</div>
                </div>
                <Link to={`/courses/${section.id}`} className="btn btn-ghost px-3 py-2 text-xs">Open Workspace</Link>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                <div className="rounded-lg bg-surface px-3 py-2"><Users className="mb-1 h-3.5 w-3.5 text-emerald" />{section.students} students</div>
                <div className="rounded-lg bg-surface px-3 py-2"><ClipboardList className="mb-1 h-3.5 w-3.5 text-amber" />{section.assignments} assignments</div>
                <div className="rounded-lg bg-surface px-3 py-2"><MessageSquare className="mb-1 h-3.5 w-3.5 text-accent" />{section.posts} posts</div>
                <div className="rounded-lg bg-surface px-3 py-2"><FileText className="mb-1 h-3.5 w-3.5 text-rose" />{section.materials} materials</div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-deep-400">
                <span>{section.pendingAssignments} open assignments</span>
                <span>·</span>
                <span>{section.gradedSubmissions}/{section.submissions} graded</span>
                <span>·</span>
                <span>Next due: {formatDate(section.nextDueDate)}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}
