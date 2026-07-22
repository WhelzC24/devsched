import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import { supabase } from '../lib/supabase'
import { toast } from 'sonner'

type Course = {
  id: string
  code: string | null
  name: string
  yearLevel: string | null
  section: string | null
  instructorName: string | null
  enrollmentCount: number
  source: string | null
  color: string
}

type CourseSectionRow = {
  id: string
  code: string | null
  name: string
  year_level: string | null
  section: string | null
  source: string | null
  profiles: { full_name: string | null } | { full_name: string | null }[] | null
  enrollments: { id: string }[] | null
}

type WorkspaceForm = {
  name: string
  yearLevel: string
  section: string
}

type EnrollmentCourseRow = {
  course_sections: CourseSectionRow | CourseSectionRow[] | null
}

function getInstructorName(profiles: CourseSectionRow['profiles']) {
  const profile = Array.isArray(profiles) ? profiles[0] : profiles
  return profile?.full_name ?? null
}

const colorCycle = ['accent', 'emerald', 'amber', 'rose', 'cyan']
const SECTION_OPTIONS = ['Block A', 'Block B'] as const
const emptyWorkspaceForm: WorkspaceForm = { name: '', yearLevel: '3rd Year', section: '' }

const colorMap: Record<string, string> = {
  accent: 'border-accent/30 bg-accent/8 text-accent-dark',
  emerald: 'border-emerald/30 bg-emerald/8 text-emerald-dark',
  amber: 'border-amber/30 bg-amber/8 text-amber-dark',
  rose: 'border-rose/30 bg-rose/8 text-rose',
  cyan: 'border-accent-light/30 bg-accent-light/8 text-accent-light',
}

export default function Courses() {
  const { user } = useAuth()
  const [selected, setSelected] = useState<string | null>(null)
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [classCode, setClassCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [workspaceForm, setWorkspaceForm] = useState<WorkspaceForm>(emptyWorkspaceForm)
  const [creatingWorkspace, setCreatingWorkspace] = useState(false)

  const loadCourses = useCallback(async () => {
    if (!user) return

    let rows: CourseSectionRow[]

    if (user.role === 'student') {
      const { data } = await supabase
        .from('enrollments')
        .select('course_sections(id, name, code, year_level, section, source, profiles:instructor_id(full_name), enrollments(id))')
        .eq('student_id', user.id)

      rows = ((data ?? []) as unknown as EnrollmentCourseRow[])
        .map(enrollment => Array.isArray(enrollment.course_sections) ? enrollment.course_sections[0] : enrollment.course_sections)
        .filter((section): section is CourseSectionRow => Boolean(section))
    } else {
      let query = supabase
        .from('course_sections')
        .select('id, name, code, year_level, section, source, profiles:instructor_id(full_name), enrollments(id)')
        .order('created_at', { ascending: true })

      if (user.role === 'instructor') query = query.eq('instructor_id', user.id)

      const { data } = await query
      rows = (data ?? []) as unknown as CourseSectionRow[]
    }

    setCourses(rows.map((course, index) => ({
      id: course.id,
      code: course.code,
      name: course.name,
      yearLevel: course.year_level,
      section: course.section,
      instructorName: getInstructorName(course.profiles),
      enrollmentCount: Array.isArray(course.enrollments) ? course.enrollments.length : 0,
      source: course.source,
      color: colorCycle[index % colorCycle.length],
    })))
    setLoading(false)
  }, [user])

  useEffect(() => {
    let cancelled = false

    queueMicrotask(() => {
      void loadCourses().then(() => {
        if (cancelled) return
      })
    })
    return () => { cancelled = true }
  }, [loadCourses])

  async function joinCourse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!classCode.trim()) return

    setJoining(true)
    try {
      const { error } = await supabase.rpc('join_course_by_code', { p_class_code: classCode.trim() })
      if (error) throw error
      toast.success('Course joined')
      setClassCode('')
      await loadCourses()
    } catch (error) {
      toast.error('Course was not joined', { description: error instanceof Error ? error.message : 'Check the class code and try again.' })
    } finally {
      setJoining(false)
    }
  }

  async function createWorkspace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || user.role !== 'instructor') return
    if (!workspaceForm.name.trim() || !workspaceForm.section) {
      toast.error('Add a course name and section block.')
      return
    }

    setCreatingWorkspace(true)
    try {
      const { error } = await supabase.from('course_sections').insert({
        name: workspaceForm.name.trim(),
        year_level: workspaceForm.yearLevel.trim() || null,
        section: workspaceForm.section,
        instructor_id: user.id,
        created_by: user.id,
        source: 'instructor',
      })
      if (error) throw error
      toast.success('Course workspace created')
      setWorkspaceForm(emptyWorkspaceForm)
      await loadCourses()
    } catch (error) {
      toast.error('Course workspace was not created', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setCreatingWorkspace(false)
    }
  }

  const totalEnrollments = courses.reduce((sum, course) => sum + course.enrollmentCount, 0)

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-deep-50 tracking-tight">My Courses</h1>
          <p className="mt-1 text-sm text-deep-300">
            {loading ? 'Loading course sections...' : `${courses.length} course sections · ${totalEnrollments} enrolled students`}
          </p>
        </div>
      </header>

      {user?.role === 'student' && (
        <form onSubmit={joinCourse} className="glass-card flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="class-code" className="text-xs font-semibold text-deep-200">Join Course</label>
            <p className="mt-1 text-[11px] text-deep-400">Enter the class code shared by your instructor or administrator.</p>
            <input
              id="class-code"
              className="input-field mt-2 uppercase"
              placeholder="Class code"
              value={classCode}
              onChange={event => setClassCode(event.target.value.toUpperCase())}
            />
          </div>
          <button type="submit" disabled={joining || !classCode.trim()} className="btn btn-primary justify-center py-2 text-xs">
            {joining ? 'Joining...' : 'Join Course'}
          </button>
        </form>
      )}

      {user?.role === 'instructor' && (
        <form onSubmit={createWorkspace} className="glass-card grid gap-3 p-4 lg:grid-cols-4">
          <div className="lg:col-span-4">
            <h2 className="text-sm font-bold text-deep-50">Create Course Workspace</h2>
            <p className="mt-1 text-[11px] text-deep-400">Create a handled classroom. DevSched generates the course code and class code automatically.</p>
          </div>
          <input
            className="input-field lg:col-span-2"
            placeholder="Course name"
            value={workspaceForm.name}
            onChange={event => setWorkspaceForm(form => ({ ...form, name: event.target.value }))}
          />
          <input
            className="input-field"
            placeholder="Year level"
            value={workspaceForm.yearLevel}
            onChange={event => setWorkspaceForm(form => ({ ...form, yearLevel: event.target.value }))}
          />
          <select
            className="input-field"
            aria-label="Section"
            value={workspaceForm.section}
            onChange={event => setWorkspaceForm(form => ({ ...form, section: event.target.value }))}
          >
            <option value="">Select section</option>
            {SECTION_OPTIONS.map(section => <option key={section} value={section}>{section}</option>)}
          </select>
          <button type="submit" disabled={creatingWorkspace || !workspaceForm.name.trim() || !workspaceForm.section} className="btn btn-primary justify-center py-2 text-xs lg:col-span-4">
            {creatingWorkspace ? 'Creating...' : 'Create Course Workspace'}
          </button>
        </form>
      )}

      {loading ? (
        <div className="rounded-xl border border-border-cream bg-surface px-4 py-8 text-center">
          <p className="text-sm font-medium text-deep-200">Loading courses...</p>
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-warm bg-surface px-4 py-8 text-center">
          <p className="text-sm font-medium text-deep-200">No courses yet</p>
          <p className="mt-1 text-xs text-deep-400">Your enrolled or handled course sections will appear here after joining, admin assignment, or instructor setup.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <article
              key={course.id}
              className={`rounded-2xl border text-left bg-surface px-4 py-4 transition-all hover:shadow-sm ${
                selected === course.id ? 'ring-1 ring-accent/50 border-accent/40' : 'border-border-cream'
              }`}
            >
              <button type="button" onClick={() => setSelected(selected === course.id ? null : course.id)} className="w-full text-left">
                <div className="flex items-center justify-between mb-3">
                  <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${colorMap[course.color]}`}>
                    {course.code || 'COURSE'}
                  </span>
                  <span className="text-[11px] text-deep-400">{course.enrollmentCount} enrolled</span>
                </div>
                <h3 className="text-sm font-semibold text-deep-100">{course.name}</h3>
              </button>

              <div className="mt-2 space-y-1 text-xs text-deep-400">
                <div>{course.instructorName || 'Instructor not assigned'}</div>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded bg-surface-warm px-2 py-1">Year: {course.yearLevel || 'No year level'}</span>
                  <span className="rounded bg-surface-warm px-2 py-1">Section: {course.section || 'No section'}</span>
                  {course.source === 'instructor' && <span className="rounded bg-accent/10 px-2 py-1 font-medium text-accent-dark">Instructor-created</span>}
                </div>
              </div>

              {selected === course.id && (
                <div className="mt-3 pt-3 border-t border-border-cream space-y-2">
                  <div className="flex items-center gap-2 text-xs text-deep-200">
                    <span className="text-deep-400">Status:</span>
                    <span className="rounded bg-emerald/8 px-1.5 py-0.5 text-[11px] font-medium text-emerald-dark">Active</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-deep-200">
                    <span className="text-deep-400">Year:</span>
                    <span className="text-deep-300">{course.yearLevel || 'No year'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-deep-200">
                    <span className="text-deep-400">Section:</span>
                    <span className="text-deep-300">{course.section || 'No section'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-deep-200">
                    <span className="text-deep-400">Students:</span>
                    <span className="text-deep-300">{course.enrollmentCount}</span>
                  </div>
                </div>
              )}
              <Link to={`/courses/${course.id}`} className="btn btn-primary mt-4 w-full justify-center py-2 text-xs">
                Open Workspace
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
