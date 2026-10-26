import { insertCreatedRecord } from '../lib/createRecord'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh'
import { CourseManagement, type CourseManagementResult } from '../features/courses/CourseManagement'
import { BookOpen, GraduationCap, Plus, UserPlus, Users } from 'lucide-react'
import useAuth from '../hooks/useAuth'
import { useCreationNavigation } from '../hooks/useCreationNavigation'
import useOnlineStatus from '../hooks/useOnlineStatus'
import { supabase } from '../lib/supabase'
import { getProfiles, profileName } from '../lib/profilePii'
import { toast } from 'sonner'
import { CardSkeleton } from '../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { Pill } from '@/components/base/badges/pill'
import { Button } from '@/components/base/buttons/button'
import { Input } from '@/components/base/input/input'
import { Label } from '@/components/base/input/label'
import { HintText } from '@/components/base/input/hint-text'
import { Select, SelectItem } from '@/components/base/select/select'
import { Avatar } from '@/components/base/avatar/avatar'
import { initialsFromName } from '../features/academic/sharedDisplay'

type CourseColor = 'coral' | 'purple' | 'gold'

type Course = {
  id: string
  code: string | null
  name: string
  yearLevel: string | null
  section: string | null
  instructorName: string | null
  instructorAvatarUrl: string | null
  enrollmentCount: number
  source: string | null
  color: CourseColor
  instructorId: string
  archivedAt: string | null
  revision: number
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
  archived_at?: string | null
  management_revision?: number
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
const courseListSubscriptions = [{ table: 'course_sections' }, { table: 'enrollments' }]


export default function Courses() {
  const { user } = useAuth()
  const [search, setSearch] = useSearchParams()
  const archivedView = search.get('view') === 'archived'
  const loadVersion = useRef(0)
  const creationNavigation = useCreationNavigation({ accountId: user?.id, scopeKey: `courses:${user?.role}` })
  const isOnline = useOnlineStatus()
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [classCode, setClassCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [workspaceForm, setWorkspaceForm] = useState<WorkspaceForm>(emptyWorkspaceForm)
  const [creatingWorkspace, setCreatingWorkspace] = useState(false)

  const loadCourses = useCallback(async () => {
    if (!user) return
    const version = ++loadVersion.current

    let rows: CourseSectionRow[]

    if (user.role === 'student') {
      const { data, error } = await supabase
        .from('enrollments')
        .select('course_sections(id, name, code, year_level, section, source, instructor_id, archived_at, management_revision, enrollments(id))')
        .eq('student_id', user.id)
      if (error) throw error

      rows = ((data ?? []) as unknown as EnrollmentCourseRow[])
        .map(enrollment => Array.isArray(enrollment.course_sections) ? enrollment.course_sections[0] : enrollment.course_sections)
        .filter((section): section is CourseSectionRow => Boolean(section))
    } else {
      let query = supabase
        .from('course_sections')
        .select('id, name, code, year_level, section, source, instructor_id, archived_at, management_revision, enrollments(id)')
        .order('created_at', { ascending: true })

      if (user.role === 'instructor') query = query.eq('instructor_id', user.id)

      const { data, error } = await query
      if (error) throw error
      rows = (data ?? []) as unknown as CourseSectionRow[]
    }

    const profilesById = await getProfiles(rows.map(course => course.instructor_id))
    if (version !== loadVersion.current) return

    setCourses(rows.map((course, index) => ({
      id: course.id,
      code: course.code,
      name: course.name,
      yearLevel: course.year_level,
      section: course.section,
      instructorName: profileName(profilesById.get(course.instructor_id), 'Not assigned'),
      instructorAvatarUrl: profilesById.get(course.instructor_id)?.avatar_url ?? null,
      enrollmentCount: Array.isArray(course.enrollments) ? course.enrollments.length : 0,
      source: course.source,
      color: colorCycle[index % colorCycle.length],
      instructorId: course.instructor_id,
      archivedAt: course.archived_at ?? null,
      revision: course.management_revision ?? 0,
    })))
    setLoading(false)
  }, [user])

  useEffect(() => {
    let cancelled = false

    queueMicrotask(() => {
      void loadCourses().then(() => {
        if (cancelled) return
      }).catch(() => { if (!cancelled) { setLoading(false); toast.error('Courses could not be refreshed. Reconnect and try again.') } })
    })
    return () => { cancelled = true }
  }, [loadCourses])
  useRealtimeRefresh({ channelName: user ? `course-list:${user.id}` : null, subscriptions: courseListSubscriptions, enabled: isOnline, onRefresh: loadCourses })

  function acceptManagement(id: string, result: CourseManagementResult) {
    ++loadVersion.current
    setCourses(current => result.deleted ? current.filter(row => row.id !== id) : current.map(row => {
      const updated = result.course
      return row.id === id && updated && (updated.management_revision ?? 0) >= row.revision
        ? { ...row, name: updated.name, yearLevel: updated.year_level, section: updated.section, archivedAt: updated.archived_at ?? null, revision: updated.management_revision ?? 0 } : row
    }))
    if (result.course) {
      setSearch(current => { const next = new URLSearchParams(current); if (result.course?.archived_at) next.set('view', 'archived'); else next.delete('view'); return next })
      requestAnimationFrame(() => document.getElementById(`course-${id}`)?.scrollIntoView({ block: 'nearest', behavior: 'auto' }))
    }
  }

  async function joinCourse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isOnline) {
      toast.error('Requires an internet connection to join a course.')
      return
    }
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
    if (!isOnline) { toast.error('Requires an internet connection to create a course workspace.'); return }
    if (!user || user.role !== 'instructor') return
    if (!workspaceForm.name.trim() || !workspaceForm.section) { toast.error('Add a course name and section block.'); return }
    const context = creationNavigation.begin(JSON.stringify(['course_sections', workspaceForm]))
    const id = context.ids[0]
    setCreatingWorkspace(true)
    try {
      await insertCreatedRecord('course_sections', { id, name: workspaceForm.name.trim(), year_level: workspaceForm.yearLevel.trim() || null, section: workspaceForm.section, instructor_id: user.id, created_by: user.id, source: 'instructor' })

      toast.success('Course workspace created')
      setWorkspaceForm(emptyWorkspaceForm)
      creationNavigation.reveal(context, { id, href: `/courses/${id}`, elementId: `course-${id}`, label: 'Course' })
    } catch (error) {
      toast.error('Course workspace was not created', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally { setCreatingWorkspace(false) }
  }

  const activeCourses = courses.filter(course => !course.archivedAt)
  const visibleCourses = courses.filter(course => Boolean(course.archivedAt) === archivedView)
  const totalEnrollments = activeCourses.reduce((sum, course) => sum + course.enrollmentCount, 0)
  const averageClassSize = activeCourses.length > 0 ? Math.round(totalEnrollments / activeCourses.length) : 0

  return (
    <div className="d-flex flex-column gap-4" data-tour-target="course-list">
      <header className="d-flex align-items-end justify-content-between gap-3">
        <div>
          <h2 className="fs-4 fw-bold mb-0" style={{ color: 'var(--color-deep-50)', fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)' }}>My Courses</h2>
          <p className="mt-1 mb-0" style={{ fontSize: 'var(--text-sm)', color: 'var(--color-deep-300)' }}>
            {loading
              ? 'Loading course sections...'
              : user?.role === 'student'
                ? `${activeCourses.length} active enrolled course section${activeCourses.length === 1 ? '' : 's'}`
                : `${activeCourses.length} active course section${activeCourses.length === 1 ? '' : 's'} · ${totalEnrollments} enrolled student${totalEnrollments === 1 ? '' : 's'}`}
          </p>
        </div>
      </header>
      <div className="d-flex flex-wrap gap-2" aria-label="Course lists">
        <Button color={archivedView ? 'secondary' : 'primary'} onClick={() => setSearch(current => { const next = new URLSearchParams(current); next.delete('view'); return next })}>Active Courses ({activeCourses.length})</Button>
        <Button color={archivedView ? 'primary' : 'secondary'} onClick={() => setSearch(current => { const next = new URLSearchParams(current); next.set('view', 'archived'); return next })}>Archived Courses ({courses.length - activeCourses.length})</Button>
      </div>

      {!isOnline && <p className="mb-0 small text-secondary" role="status">Course enrollment and workspace creation require an internet connection.</p>}

      {!loading && courses.length > 0 && user?.role !== 'student' && (
        <div className="row row-cols-2 row-cols-sm-3 g-3">
          <div className="col">
            <Card>
              <div className="d-flex align-items-center justify-content-center rounded-3" style={{ width: 36, height: 36, backgroundColor: 'color-mix(in srgb, var(--color-accent) 12%, transparent)' }}>
                <BookOpen size={18} style={{ color: 'var(--color-accent)' }} />
              </div>
              <div className="mt-3 fw-bold" style={{ fontSize: '1.5rem', color: 'var(--color-deep-50)' }}>{activeCourses.length}</div>
              <div style={{ fontSize: '11px', color: 'var(--color-deep-300)' }}>Course Sections</div>
            </Card>
          </div>
          <div className="col">
            <Card>
              <div className="d-flex align-items-center justify-content-center rounded-3" style={{ width: 36, height: 36, backgroundColor: 'color-mix(in srgb, var(--color-purple) 12%, transparent)' }}>
                <Users size={18} className="text-purple" />
              </div>
              <div className="mt-3 fw-bold" style={{ fontSize: '1.5rem', color: 'var(--color-deep-50)' }}>{totalEnrollments}</div>
              <div style={{ fontSize: '11px', color: 'var(--color-deep-300)' }}>Enrolled Students</div>
            </Card>
          </div>
          <div className="col">
            <Card>
              <div className="d-flex align-items-center justify-content-center rounded-3" style={{ width: 36, height: 36, backgroundColor: 'color-mix(in srgb, var(--color-gold) 12%, transparent)' }}>
                <GraduationCap size={18} className="text-gold" />
              </div>
              <div className="mt-3 fw-bold" style={{ fontSize: '1.5rem', color: 'var(--color-deep-50)' }}>{averageClassSize}</div>
              <div style={{ fontSize: '11px', color: 'var(--color-deep-300)' }}>Avg. Class Size</div>
            </Card>
          </div>
        </div>
      )}

      {user?.role === 'student' && (
        <Card>
          <form onSubmit={joinCourse} className="d-flex flex-column gap-1">
            <Label htmlFor="join-course-code">Join Course</Label>
            <div className="d-flex flex-column flex-sm-row align-items-sm-stretch gap-3">
              <Input
                id="join-course-code"
                aria-describedby="join-course-hint"
                placeholder="Class code"
                value={classCode}
                onChange={e => setClassCode(e.target.value.toUpperCase())}
                inputClassName="text-uppercase"
                style={{ letterSpacing: '0.05em' }}
              />
              <Button type="submit" color="primary" iconLeading={UserPlus} className="flex-shrink-0 text-nowrap" isDisabled={!isOnline || joining || !classCode.trim()} isLoading={joining} title={!isOnline ? 'Requires an internet connection to join a course.' : undefined}>
                {joining ? 'Joining...' : 'Join Course'}
              </Button>
            </div>
            <HintText id="join-course-hint">Enter the class code shared by your instructor or administrator.</HintText>
          </form>
        </Card>
      )}

      {user?.role === 'instructor' && (
        <Card>
          <form onSubmit={createWorkspace} className="d-flex flex-column gap-3">
            <div>
              <h2 className="fw-bold mb-0" style={{ fontSize: '14px', color: 'var(--color-deep-50)' }}>Create Course Workspace</h2>
              <p className="mt-1 mb-0" style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>Create a handled classroom. DevSched generates the course code and class code automatically.</p>
            </div>
            <div className="row g-3">
              <div className="col-12 col-lg-6">
                <Input
                  placeholder="Course name"
                  value={workspaceForm.name}
                  onChange={e => setWorkspaceForm(form => ({ ...form, name: e.target.value }))}
                />
              </div>
              <div className="col-12 col-lg-3">
                <Input
                  placeholder="Year level"
                  value={workspaceForm.yearLevel}
                  onChange={e => setWorkspaceForm(form => ({ ...form, yearLevel: e.target.value }))}
                />
              </div>
              <div className="col-12 col-lg-3">
                <Select
                  aria-label="Section"
                  value={workspaceForm.section}
                  onChange={e => setWorkspaceForm(form => ({ ...form, section: e.target.value }))}
                >
                  <option value="">Select section</option>
                  {SECTION_OPTIONS.map(section => <SelectItem key={section} id={section} label={section} />)}
                </Select>
              </div>
            </div>
            <Button
              type="submit"
              color="primary"
              className="w-100 justify-content-center"
              iconLeading={Plus}
              isDisabled={!isOnline || creatingWorkspace || !workspaceForm.name.trim() || !workspaceForm.section}
              title={!isOnline ? 'Requires an internet connection to create a course workspace.' : undefined}
              isLoading={creatingWorkspace}
            >
              {creatingWorkspace ? 'Creating...' : 'Create Course Workspace'}
            </Button>
          </form>
        </Card>
      )}

      {loading ? (
        <div className="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div className="col" key={i}><CardSkeleton /></div>
          ))}
        </div>
      ) : visibleCourses.length === 0 ? (
        <Card className="border-2 border-dashed text-center py-4" style={{ borderColor: 'var(--color-border-warm)' }}>
          <p className="fw-medium mb-0" style={{ fontSize: '14px', color: 'var(--color-deep-200)' }}>{archivedView ? 'No archived courses' : 'No active courses yet'}</p>
          <p className="mt-1 mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-400)' }}>
            {user?.role === 'student'
              ? 'Your enrolled course sections will appear here after you join a course or an administrator adds you.'
              : 'Your enrolled or handled course sections will appear here after joining, admin assignment, or instructor setup.'}
          </p>
        </Card>
      ) : (
        <div className="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4">
          {visibleCourses.map(course => (
            <div className="col d-flex" key={course.id} id={`course-${course.id}`}>
              <Card variant={course.color} className="d-flex h-100 w-100 flex-column">
                <div className="d-flex align-items-center justify-content-between gap-2">
                  <Pill color={course.color} size="sm">{course.code || 'COURSE'}</Pill>
                  <Pill color="neutral" size="sm">{course.enrollmentCount} enrolled</Pill>
                </div>

                <h3 className="mt-3 fw-bold mb-0" style={{ fontSize: '16px', lineHeight: 1.3, color: 'var(--color-deep-50)' }}>{course.name}</h3>

                <div className="mt-3 d-flex align-items-center gap-2">
                  <Avatar size="xs" src={course.instructorAvatarUrl ?? undefined} alt="" initials={initialsFromName(course.instructorName || 'NA', 'IN')} />
                  <span className="text-truncate" style={{ fontSize: '12px', color: 'var(--color-deep-300)' }}>{course.instructorName || 'Instructor not assigned'}</span>
                </div>

                <div className="mt-3 d-flex flex-grow-1 flex-wrap align-items-start gap-2">
                  <Pill color="neutral" size="sm">{course.yearLevel || 'No year level'}</Pill>
                  <Pill color="neutral" size="sm">{course.section || 'No section'}</Pill>
                  {course.source === 'instructor' && <Pill color={course.color} size="sm">Instructor-created</Pill>}
                </div>

                <Button
                  href={`/courses/${course.id}${archivedView ? '?view=archived' : ''}`}
                  color="primary"
                  size="sm"
                  className="mt-4 w-100"
                >
                  Open Workspace
                </Button>
                {(user?.role === 'admin' || (user?.role === 'instructor' && course.instructorId === user.id)) && <div className="mt-3"><CourseManagement
                  course={{ id: course.id, name: course.name, year_level: course.yearLevel, section: course.section, archived_at: course.archivedAt, management_revision: course.revision }}
                  online={isOnline} onChanged={result => acceptManagement(course.id, result)}
                /></div>}
              </Card>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
