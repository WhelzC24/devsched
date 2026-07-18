import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

type Course = {
  id: string
  code: string | null
  name: string
  instructorName: string | null
  enrollmentCount: number
  color: string
}

type CourseSectionRow = {
  id: string
  code: string | null
  name: string
  profiles: { full_name: string | null } | { full_name: string | null }[] | null
  enrollments: { id: string }[] | null
}

function getInstructorName(profiles: CourseSectionRow['profiles']) {
  const profile = Array.isArray(profiles) ? profiles[0] : profiles
  return profile?.full_name ?? null
}

const colorCycle = ['accent', 'emerald', 'amber', 'rose', 'cyan']

const colorMap: Record<string, string> = {
  accent: 'border-accent/30 bg-accent/8 text-accent-dark',
  emerald: 'border-emerald/30 bg-emerald/8 text-emerald-dark',
  amber: 'border-amber/30 bg-amber/8 text-amber-dark',
  rose: 'border-rose/30 bg-rose/8 text-rose',
  cyan: 'border-accent-light/30 bg-accent-light/8 text-accent-light',
}

export default function Courses() {
  const [selected, setSelected] = useState<string | null>(null)
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function loadCourses() {
      const { data } = await supabase
        .from('course_sections')
        .select('id, name, code, profiles:instructor_id(full_name), enrollments(id)')
        .order('created_at', { ascending: true })

      if (cancelled) return

      const rows = (data ?? []) as unknown as CourseSectionRow[]

      setCourses(rows.map((course, index) => ({
        id: course.id,
        code: course.code,
        name: course.name,
        instructorName: getInstructorName(course.profiles),
        enrollmentCount: Array.isArray(course.enrollments) ? course.enrollments.length : 0,
        color: colorCycle[index % colorCycle.length],
      })))
      setLoading(false)
    }

    loadCourses()
    return () => { cancelled = true }
  }, [])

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

      {loading ? (
        <div className="rounded-xl border border-border-cream bg-surface px-4 py-8 text-center">
          <p className="text-sm font-medium text-deep-200">Loading courses...</p>
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-warm bg-surface px-4 py-8 text-center">
          <p className="text-sm font-medium text-deep-200">No courses yet</p>
          <p className="mt-1 text-xs text-deep-400">Course sections you create or join will appear here.</p>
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
              </div>

              {selected === course.id && (
                <div className="mt-3 pt-3 border-t border-border-cream space-y-2">
                  <div className="flex items-center gap-2 text-xs text-deep-200">
                    <span className="text-deep-400">Status:</span>
                    <span className="rounded bg-emerald/8 px-1.5 py-0.5 text-[11px] font-medium text-emerald-dark">Active</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-deep-200">
                    <span className="text-deep-400">Section:</span>
                    <span className="text-deep-300">{course.code || course.name}</span>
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
