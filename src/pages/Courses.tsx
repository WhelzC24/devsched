import '../features/courses/course-presentation.css'
import { insertCreatedRecord } from '../lib/createRecord'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh'
import { CourseManagement, type CourseManagementResult } from '../features/courses/CourseManagement'
import { joinApprovedCourse } from '../features/courses/courseRosterService'
import { BookOpen, GraduationCap, KeyRound, Plus, UserPlus, Users } from 'lucide-react'
import useAuth from '../hooks/useAuth'
import { useCreationNavigation } from '../hooks/useCreationNavigation'
import useOnlineStatus from '../hooks/useOnlineStatus'
import { useOfflineResource } from '../hooks/useOfflineResource'
import { offlineStore } from '../lib/offline/offlineStore'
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
const emptyWorkspaceForm: WorkspaceForm = { name: '', yearLevel: '3rd Year', section: '' }
const courseListSubscriptions = [{ table: 'course_sections' }, { table: 'enrollments' }]

function applyManagement(courses: Course[], changes: Record<string, CourseManagementResult>): Course[] {
  return courses.filter(course => !changes[course.id]?.deleted).map(course => {
    const updated = changes[course.id]?.course
    return updated && (updated.management_revision ?? 0) >= course.revision
      ? { ...course, name: updated.name, yearLevel: updated.year_level, section: updated.section, archivedAt: updated.archived_at ?? null, revision: updated.management_revision ?? 0 }
      : course
  })
}

export default function Courses() {
  const { user } = useAuth()
  const [search, setSearch] = useSearchParams()
  const archivedView = search.get('view') === 'archived'
  const listHeading = useRef<HTMLHeadingElement>(null)
  const creationNavigation = useCreationNavigation({ accountId: user?.id, scopeKey: `courses:${user?.role}` })
  const isOnline = useOnlineStatus()
  const scope = `${user?.id}:${user?.role}`
  const resourceKey = `course-overviews:${user?.role}`
  const [management, setManagement] = useState<{ scope: string; changes: Record<string, CourseManagementResult> }>({ scope, changes: {} })
  const [classCode, setClassCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [workspaceForm, setWorkspaceForm] = useState<WorkspaceForm>(emptyWorkspaceForm)
  const [creatingWorkspace, setCreatingWorkspace] = useState(false)
  const [importRosterAfterCreate, setImportRosterAfterCreate] = useState(false)

  const loadCourses = useCallback(async (): Promise<Course[]> => {
    if (!user) throw new Error('Sign in to load courses.')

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
    return rows.map((course, index) => ({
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
    }))
  }, [user])

  const resource = useOfflineResource({
    accountId: user?.id,
    resourceKey,
    load: loadCourses,
    canLoadFresh: () => isOnline,
    mergeFresh: fresh => applyManagement(fresh, management.scope === scope ? management.changes : {}),
  })
  const courses = applyManagement(resource.data ?? [], management.scope === scope ? management.changes : {})
  const hasCourses = resource.data !== undefined
  const loading = resource.loading && !hasCourses
  const unavailable = !loading && !hasCourses
  const showingSaved = hasCourses && (!isOnline || Boolean(resource.error) || resource.loading)
  const { refresh } = resource
  useEffect(() => {
    const reconnect = () => { void refresh() }
    window.addEventListener('online', reconnect)
    return () => window.removeEventListener('online', reconnect)
  }, [refresh])
  useRealtimeRefresh({ channelName: user ? `course-list:${user.id}` : null, subscriptions: courseListSubscriptions, enabled: isOnline, onRefresh: async () => { await refresh() } })

  function acceptManagement(id: string, result: CourseManagementResult) {
    setManagement(current => ({ scope, changes: { ...(current.scope === scope ? current.changes : {}), [id]: result } }))
    if (user && hasCourses) void offlineStore.saveResource(user.id, resourceKey, applyManagement(courses, { [id]: result })).catch(() => undefined)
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
    const context = creationNavigation.begin(JSON.stringify(['join-course', classCode.trim()]))
    try {
      const id = await joinApprovedCourse(classCode)
      if (!creationNavigation.isCurrent(context)) return
      toast.success('Course joined')
      setClassCode('')
      creationNavigation.reveal(context, { id, href: `/courses/${id}`, elementId: `course-${id}`, label: 'Course' })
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
    if (!workspaceForm.name.trim() || !workspaceForm.section.trim()) { toast.error('Add a course name and section block.'); return }
    const context = creationNavigation.begin(JSON.stringify(['course_sections', workspaceForm]))
    const id = context.ids[0]
    setCreatingWorkspace(true)
    try {
      await insertCreatedRecord('course_sections', { id, name: workspaceForm.name.trim(), year_level: workspaceForm.yearLevel.trim() || null, section: workspaceForm.section.trim(), instructor_id: user.id, created_by: user.id, source: 'instructor' })

      toast.success('Course workspace created')
      setWorkspaceForm(emptyWorkspaceForm)
      creationNavigation.reveal(context, { id, href: `/courses/${id}${importRosterAfterCreate ? '?section=people' : ''}`, elementId: `course-${id}`, label: 'Course' })
    } catch (error) {
      toast.error('Course workspace was not created', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally { setCreatingWorkspace(false) }
  }

  const activeCourses = courses.filter(course => !course.archivedAt)
  const visibleCourses = courses.filter(course => Boolean(course.archivedAt) === archivedView)
  const totalEnrollments = activeCourses.reduce((sum, course) => sum + course.enrollmentCount, 0)
  const averageClassSize = activeCourses.length > 0 ? Math.round(totalEnrollments / activeCourses.length) : 0

  return (
    <div data-ds-ui="" className="ds-course-page tw:flex tw:flex-col tw:gap-6" data-tour-target="course-list">
      <header className="tw:flex tw:flex-wrap tw:items-end tw:justify-between tw:gap-4">
        <div>
          <h1 ref={listHeading} tabIndex={-1} className="tw:text-2xl tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)', fontFamily: 'var(--tw-font-sans)', letterSpacing: 'var(--tracking-tight)' }}>My Courses</h1>
          <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '1rem', color: 'var(--muted-foreground)' }}>
            {loading
              ? 'Loading course sections...'
              : unavailable ? 'Course sections unavailable'
              : user?.role === 'student'
                ? `${activeCourses.length} active enrolled course section${activeCourses.length === 1 ? '' : 's'}`
                : `${activeCourses.length} active course section${activeCourses.length === 1 ? '' : 's'} · ${totalEnrollments} enrolled student${totalEnrollments === 1 ? '' : 's'}`}
          </p>
        </div>
        <div role="group" className="tw:flex tw:flex-wrap tw:gap-2" aria-label="Course lists">
          <Button aria-pressed={!archivedView} color={archivedView ? 'secondary' : 'primary'} onClick={() => setSearch(current => { const next = new URLSearchParams(current); next.delete('view'); return next })}>Active Courses{hasCourses ? ` (${activeCourses.length})` : ''}</Button>
          <Button aria-pressed={archivedView} color={archivedView ? 'primary' : 'secondary'} onClick={() => setSearch(current => { const next = new URLSearchParams(current); next.set('view', 'archived'); return next })}>Archived Courses{hasCourses ? ` (${courses.length - activeCourses.length})` : ''}</Button>
        </div>
      </header>

      {(unavailable || resource.error || showingSaved) && <div role={unavailable || resource.error ? 'alert' : 'status'} className="tw:flex tw:flex-wrap tw:items-center tw:gap-3 tw:rounded-lg tw:bg-warning tw:p-4 tw:text-warning-foreground">
        <span className="tw:min-w-0 tw:flex-1">{hasCourses ? 'Showing last saved courses. Counts and course details may be out of date.' : 'Course list unavailable. Reconnect and try again.'}</span>
        <Button color="secondary" isDisabled={resource.loading} onClick={() => void refresh()}>{resource.loading ? 'Refreshing...' : 'Retry'}</Button>
      </div>}

      {!isOnline && <p className="tw:mb-0 tw:text-sm tw:text-muted-foreground" role="status">Course enrollment and workspace creation require an internet connection.</p>}

      {!loading && courses.length > 0 && user?.role !== 'student' && (
        <div className="ds-course-grid ds-course-cols-2 ds-course-sm-3 ds-course-gap-3">
          <div className="ds-course-cell">
            <Card>
              <div className="tw:flex tw:items-center tw:justify-center tw:rounded-lg" style={{ width: 36, height: 36, backgroundColor: 'color-mix(in srgb, var(--primary) 12%, transparent)' }}>
                <BookOpen size={18} style={{ color: 'var(--primary)' }} />
              </div>
              <div className="tw:mt-4 tw:font-semibold" style={{ fontSize: '1.625rem', color: 'var(--foreground)' }}>{activeCourses.length}</div>
              <div style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>Course Sections</div>
            </Card>
          </div>
          <div className="ds-course-cell">
            <Card>
              <div className="tw:flex tw:items-center tw:justify-center tw:rounded-lg" style={{ width: 36, height: 36, backgroundColor: 'color-mix(in srgb, var(--info-foreground) 12%, transparent)' }}>
                <Users size={18} className="tw:text-info-foreground" />
              </div>
              <div className="tw:mt-4 tw:font-semibold" style={{ fontSize: '1.625rem', color: 'var(--foreground)' }}>{totalEnrollments}</div>
              <div style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>Enrolled Students</div>
            </Card>
          </div>
          <div className="ds-course-cell">
            <Card>
              <div className="tw:flex tw:items-center tw:justify-center tw:rounded-lg" style={{ width: 36, height: 36, backgroundColor: 'color-mix(in srgb, var(--primary) 12%, transparent)' }}>
                <GraduationCap size={18} className="tw:text-warning-foreground" />
              </div>
              <div className="tw:mt-4 tw:font-semibold" style={{ fontSize: '1.625rem', color: 'var(--foreground)' }}>{averageClassSize}</div>
              <div style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>Avg. Class Size</div>
            </Card>
          </div>
        </div>
      )}

      {user?.role === 'student' && (
        <Card>
          <section aria-labelledby="join-course-heading" className="tw:space-y-4">
            <div className="tw:flex tw:items-start tw:gap-3">
              <div className="tw:flex tw:size-10 tw:shrink-0 tw:items-center tw:justify-center tw:rounded-lg tw:bg-accent tw:text-accent-foreground">
                <BookOpen size={20} aria-hidden="true" />
              </div>
              <div>
                <h2 id="join-course-heading" className="tw:mb-1 tw:text-base tw:font-semibold">Join a course</h2>
                <HintText id="join-course-hint">Use the class code shared by your instructor or administrator.</HintText>
              </div>
            </div>
            <form onSubmit={joinCourse} className="tw:space-y-2">
              <Label htmlFor="join-course-code">Class code</Label>
              <div className="tw:flex tw:min-w-0 tw:flex-col tw:gap-3 tw:sm:flex-row tw:sm:items-center">
                <Input
                  id="join-course-code"
                  aria-describedby="join-course-hint"
                  icon={KeyRound}
                  placeholder="Enter class code"
                  value={classCode}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  onChange={e => setClassCode(e.target.value.toUpperCase())}
                  inputClassName="tw:tracking-wider"
                />
                <Button type="submit" color="primary" iconLeading={UserPlus} className="tw:w-full tw:shrink-0 tw:sm:w-auto" isDisabled={!isOnline || joining || !classCode.trim()} isLoading={joining} title={!isOnline ? 'Requires an internet connection to join a course.' : undefined}>
                  {joining ? 'Joining...' : 'Join Course'}
                </Button>
              </div>
            </form>
          </section>
        </Card>
      )}

      {user?.role === 'instructor' && (
        <Card>
          <form onSubmit={createWorkspace} className="tw:flex tw:flex-col tw:gap-4">
            <div>
              <h2 className="tw:font-semibold tw:mb-0" style={{ fontSize: '1rem', color: 'var(--foreground)' }}>Create Course Workspace</h2>
              <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>Create a handled classroom. DevSched generates the course code and class code automatically.</p>
            </div>
            <div className="ds-course-grid ds-course-gap-3">
              <div className="ds-course-full ds-course-lg-half">
                <Input
                  label="Course name"
                  placeholder="Course name"
                  value={workspaceForm.name}
                  onChange={e => setWorkspaceForm(form => ({ ...form, name: e.target.value }))}
                />
              </div>
              <div className="ds-course-full ds-course-lg-quarter">
                <Input
                  label="Year level"
                  placeholder="Year level"
                  value={workspaceForm.yearLevel}
                  onChange={e => setWorkspaceForm(form => ({ ...form, yearLevel: e.target.value }))}
                />
              </div>
              <div className="ds-course-full ds-course-lg-quarter">
                <Input
                  label="Section"
                  placeholder="Section / Block (e.g. Block C)"
                  maxLength={80}
                  value={workspaceForm.section}
                  onChange={e => setWorkspaceForm(form => ({ ...form, section: e.target.value }))}
                />
              </div>
            </div>
            <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-4">
              <label className="tw:flex tw:items-start tw:gap-2 tw:text-sm"><input className="ds-native-check tw:mt-1" type="checkbox" checked={importRosterAfterCreate} disabled={creatingWorkspace} onChange={e => setImportRosterAfterCreate(e.target.checked)} />Import a roster after creating this course</label>
              <Button
                type="submit"
                color="primary"
                className="tw:min-h-11 tw:justify-center tw:sm:ml-auto"
                iconLeading={Plus}
                isDisabled={!isOnline || creatingWorkspace || !workspaceForm.name.trim() || !workspaceForm.section.trim()}
                title={!isOnline ? 'Requires an internet connection to create a course workspace.' : undefined}
                isLoading={creatingWorkspace}
              >
                {creatingWorkspace ? 'Creating...' : 'Create Course Workspace'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <div className="ds-course-grid ds-course-cols-1 ds-course-md-2 ds-course-lg-3 ds-course-gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div className="ds-course-cell" key={i}><CardSkeleton /></div>
          ))}
        </div>
      ) : unavailable ? null : visibleCourses.length === 0 ? (
        <Card className="tw:border-2 tw:border-dashed tw:text-center tw:py-6" style={{ borderColor: 'var(--border)' }}>
          <p className="tw:font-medium tw:mb-0" style={{ fontSize: '1rem', color: 'var(--foreground)' }}>{archivedView ? 'No archived courses' : 'No active courses yet'}</p>
          <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '1rem', color: 'var(--muted-foreground)' }}>
            {user?.role === 'student'
              ? 'Your enrolled course sections will appear here after you join a course or an administrator adds you.'
              : 'Your enrolled or handled course sections will appear here after joining, admin assignment, or instructor setup.'}
          </p>
        </Card>
      ) : (
        <div className="ds-course-grid ds-course-cols-1 ds-course-md-2 ds-course-lg-3 ds-course-gap-4">
          {visibleCourses.map(course => (
            <div className="ds-course-cell tw:flex" key={course.id} id={`course-${course.id}`}>
              <Card variant={course.color} className="tw:flex tw:h-full tw:w-full tw:flex-col">
                <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
                  <Pill color={course.color} size="sm">{course.code || 'COURSE'}</Pill>
                  <Pill color="neutral" size="sm">{course.enrollmentCount} enrolled</Pill>
                </div>

                <h3 className="tw:mt-4 tw:font-semibold tw:mb-0" style={{ fontSize: '1.125rem', lineHeight: 1.3, color: 'var(--foreground)' }}>{course.name}</h3>

                <div className="tw:mt-4 tw:flex tw:items-center tw:gap-2">
                  <Avatar size="xs" src={course.instructorAvatarUrl ?? undefined} alt="" initials={initialsFromName(course.instructorName || 'NA', 'IN')} />
                  <span className="tw:truncate" style={{ fontSize: '1rem', color: 'var(--muted-foreground)' }}>{course.instructorName || 'Instructor not assigned'}</span>
                </div>

                <div className="tw:mt-4 tw:flex tw:grow tw:flex-wrap tw:items-start tw:gap-2">
                  <Pill color="neutral" size="sm">{course.yearLevel || 'No year level'}</Pill>
                  <Pill color="neutral" size="sm">{course.section || 'No section'}</Pill>
                  {course.source === 'instructor' && <Pill color={course.color} size="sm">Instructor-created</Pill>}
                </div>

                <Button
                  href={`/courses/${course.id}${archivedView ? '?view=archived' : ''}`}
                  color="primary"
                  size="sm"
                  className="tw:mt-6 tw:w-full"
                >
                  Open Workspace
                </Button>
                {(user?.role === 'admin' || (user?.role === 'instructor' && course.instructorId === user.id)) && <div className="tw:mt-4"><CourseManagement
                  course={{ id: course.id, name: course.name, year_level: course.yearLevel, section: course.section, archived_at: course.archivedAt, management_revision: course.revision }}
                  online={isOnline} focusFallbackRef={listHeading} onChanged={result => acceptManagement(course.id, result)}
                /></div>}
              </Card>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
