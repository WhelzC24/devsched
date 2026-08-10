import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, GraduationCap, Plus, UserPlus, Users } from 'lucide-react'
import useAuth from '../hooks/useAuth'
import { supabase } from '../lib/supabase'
import { getProfiles, profileName } from '../lib/profilePii'
import { toast } from 'sonner'
import { CardSkeleton } from '../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { Pill } from '@/components/base/badges/pill'
import { Button } from '@/components/base/buttons/button'
import { Input } from '@/components/base/input/input'
import { Select, SelectItem } from '@/components/base/select/select'
import { Avatar } from '@/components/base/avatar/avatar'

type CourseColor = 'coral' | 'purple' | 'gold'

type Course = {
  id: string
  code: string | null
  name: string
  yearLevel: string | null
  section: string | null
  instructorName: string | null
  enrollmentCount: number
  source: string | null
  color: CourseColor
}

type CourseSectionRow = {
  id: string
  code: string | null
  name: string
  year_level: string | null
  section: string | null
  source: string | null
  instructor_id: string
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

const colorCycle: CourseColor[] = ['coral', 'purple', 'gold']
const SECTION_OPTIONS = ['Block A', 'Block B'] as const
const emptyWorkspaceForm: WorkspaceForm = { name: '', yearLevel: '3rd Year', section: '' }

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .map(word => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'IN'
}

export default function Courses() {
  const { user } = useAuth()
  const navigate = useNavigate()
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
        .select('course_sections(id, name, code, year_level, section, source, instructor_id, enrollments(id))')
        .eq('student_id', user.id)

      rows = ((data ?? []) as unknown as EnrollmentCourseRow[])
        .map(enrollment => Array.isArray(enrollment.course_sections) ? enrollment.course_sections[0] : enrollment.course_sections)
        .filter((section): section is CourseSectionRow => Boolean(section))
    } else {
      let query = supabase
        .from('course_sections')
        .select('id, name, code, year_level, section, source, instructor_id, enrollments(id)')
        .order('created_at', { ascending: true })

      if (user.role === 'instructor') query = query.eq('instructor_id', user.id)

      const { data } = await query
      rows = (data ?? []) as unknown as CourseSectionRow[]
    }

    const profilesById = await getProfiles(rows.map(course => course.instructor_id))

    setCourses(rows.map((course, index) => ({
      id: course.id,
      code: course.code,
      name: course.name,
      yearLevel: course.year_level,
      section: course.section,
      instructorName: profileName(profilesById.get(course.instructor_id), 'Not assigned'),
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
  const averageClassSize = courses.length > 0 ? Math.round(totalEnrollments / courses.length) : 0

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-deep-50 tracking-tight">My Courses</h1>
          <p className="mt-1 text-sm text-deep-300">
            {loading ? 'Loading course sections...' : `${courses.length} course section${courses.length === 1 ? '' : 's'} · ${totalEnrollments} enrolled student${totalEnrollments === 1 ? '' : 's'}`}
          </p>
        </div>
      </header>

      {!loading && courses.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="stat-card">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10">
              <BookOpen className="h-[18px] w-[18px] text-accent" />
            </div>
            <div className="mt-3 text-2xl font-bold text-deep-50">{courses.length}</div>
            <div className="text-[11px] text-deep-300">Course Sections</div>
          </div>
          <div className="stat-card">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-purple/12">
              <Users className="h-[18px] w-[18px] text-purple-dark" />
            </div>
            <div className="mt-3 text-2xl font-bold text-deep-50">{totalEnrollments}</div>
            <div className="text-[11px] text-deep-300">Enrolled Students</div>
          </div>
          <div className="stat-card">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold/15">
              <GraduationCap className="h-[18px] w-[18px] text-gold-dark" />
            </div>
            <div className="mt-3 text-2xl font-bold text-deep-50">{averageClassSize}</div>
            <div className="text-[11px] text-deep-300">Avg. Class Size</div>
          </div>
        </div>
      )}

      {user?.role === 'student' && (
        <Card>
          <form onSubmit={joinCourse} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Input
                label="Join Course"
                hint="Enter the class code shared by your instructor or administrator."
                placeholder="Class code"
                value={classCode}
                onChange={value => setClassCode(value.toUpperCase())}
                inputClassName="uppercase tracking-wider"
              />
            </div>
            <Button type="submit" color="primary" iconLeading={UserPlus} isDisabled={joining || !classCode.trim()} isLoading={joining}>
              {joining ? 'Joining...' : 'Join Course'}
            </Button>
          </form>
        </Card>
      )}

      {user?.role === 'instructor' && (
        <Card>
          <form onSubmit={createWorkspace} className="space-y-3">
            <div>
              <h2 className="text-sm font-bold text-deep-50">Create Course Workspace</h2>
              <p className="mt-1 text-[11px] text-deep-400">Create a handled classroom. DevSched generates the course code and class code automatically.</p>
            </div>
            <div className="grid gap-3 lg:grid-cols-4">
              <Input
                className="lg:col-span-2"
                placeholder="Course name"
                value={workspaceForm.name}
                onChange={value => setWorkspaceForm(form => ({ ...form, name: value }))}
              />
              <Input
                placeholder="Year level"
                value={workspaceForm.yearLevel}
                onChange={value => setWorkspaceForm(form => ({ ...form, yearLevel: value }))}
              />
              <Select
                aria-label="Section"
                placeholder="Select section"
                selectedKey={workspaceForm.section || null}
                onSelectionChange={key => setWorkspaceForm(form => ({ ...form, section: key ? String(key) : '' }))}
              >
                {SECTION_OPTIONS.map(section => <SelectItem key={section} id={section} label={section} />)}
              </Select>
            </div>
            <Button
              type="submit"
              color="primary"
              className="w-full justify-center"
              iconLeading={Plus}
              isDisabled={creatingWorkspace || !workspaceForm.name.trim() || !workspaceForm.section}
              isLoading={creatingWorkspace}
            >
              {creatingWorkspace ? 'Creating...' : 'Create Course Workspace'}
            </Button>
          </form>
        </Card>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <Card className="border-2 border-dashed border-border-warm text-center py-8">
          <p className="text-sm font-medium text-deep-200">No courses yet</p>
          <p className="mt-1 text-xs text-deep-400">Your enrolled or handled course sections will appear here after joining, admin assignment, or instructor setup.</p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {courses.map(course => (
            <Card key={course.id} variant={course.color} className="flex h-full flex-col">
              <div className="flex items-center justify-between gap-2">
                <Pill color={course.color} size="sm">{course.code || 'COURSE'}</Pill>
                <Pill color="neutral" size="sm">{course.enrollmentCount} enrolled</Pill>
              </div>

              <h3 className="mt-3 text-base leading-snug font-bold text-deep-50">{course.name}</h3>

              <div className="mt-3 flex items-center gap-2">
                <Avatar size="xs" initials={initials(course.instructorName || 'NA')} />
                <span className="truncate text-xs text-deep-300">{course.instructorName || 'Instructor not assigned'}</span>
              </div>

              <div className="mt-3 flex flex-1 flex-wrap items-start gap-1.5">
                <Pill color="neutral" size="sm">{course.yearLevel || 'No year level'}</Pill>
                <Pill color="neutral" size="sm">{course.section || 'No section'}</Pill>
                {course.source === 'instructor' && <Pill color={course.color} size="sm">Instructor-created</Pill>}
              </div>

              <Button
                color="primary"
                size="sm"
                className="mt-4 w-full justify-center"
                onClick={() => navigate(`/courses/${course.id}`)}
              >
                Open Workspace
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
