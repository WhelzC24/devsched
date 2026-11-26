import '@/styles/role-pages.css'
import { ClassCodeCopy, CourseManagement } from '../../features/courses/CourseManagement'
import useOnlineStatus from '../../hooks/useOnlineStatus'
import { useSearchParams } from 'react-router-dom'
import { insertCreatedRecord } from '../../lib/createRecord'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh'
import { BookOpen, CheckCircle2, ClipboardList, FileText, MessageSquare, Save, UserMinus, UserPlus, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Card } from '@/components/base/card/card'
import { Pill } from '@/components/base/badges/pill'
import { Button } from '@/components/base/buttons/button'
import { Input } from '@/components/base/input/input'
import { Select, SelectItem } from '@/components/base/select/select'
import { DashboardSkeleton } from '@/components/Skeleton'
import { supabase } from '../../lib/supabase'
import { getAdminProfiles } from '../../lib/profilePii'
import { useCreationNavigation } from '../../hooks/useCreationNavigation'

type ProfileRole = 'student' | 'instructor' | 'admin'

type CourseSection = {
  id: string
  code: string | null
  name: string
  instructor_id: string
  created_by: string | null
  source: string | null
  year_level: string | null
  section: string | null
  class_code: string | null
  archived_at?: string | null
  management_revision?: number
}

type Profile = {
  id: string
  full_name: string | null
  email: string | null
  role: ProfileRole | string | null
}

type Enrollment = {
  id: string
  section_id: string
  student_id: string
}

type CourseTask = {
  id: string
  section_id: string | null
  status: string | null
  due_date: string | null
}

type SectionForm = {
  name: string
  code: string
  year_level: string
  section: string
  instructor_id: string
}

type SectionRow = CourseSection & {
  instructor: Profile | null
  roster: Profile[]
  assignments: number
  pendingAssignments: number
  posts: number
  materials: number
  submissions: number
  gradedSubmissions: number
  nextDueDate: string | null
}

const SECTION_OPTIONS = ['Block A', 'Block B'] as const
const oversightSubscriptions = ['course_sections', 'enrollments', 'tasks', 'course_posts', 'course_materials', 'assignment_submissions'].map(table => ({ table }))

const emptyForm: SectionForm = {
  name: '',
  code: '',
  year_level: '3rd Year',
  section: '',
  instructor_id: '',
}

function formatDate(value: string | null) {
  if (!value) return 'No due date'
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function displayName(profile: Profile | null) {
  return profile?.full_name || profile?.email || 'Unassigned'
}

function toForm(section: CourseSection): SectionForm {
  return {
    name: section.name,
    code: section.code ?? '',
    year_level: section.year_level ?? '',
    section: section.section ?? '',
    instructor_id: section.instructor_id,
  }
}

export default function CoursesOversightTab({ accountId }: { accountId?: string }) {
  const online = useOnlineStatus()
  const [search, setSearch] = useSearchParams()
  const archivedView = search.get('view') === 'archived'
  const creationNavigation = useCreationNavigation({ accountId, scopeKey: 'admin-courses' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [sections, setSections] = useState<SectionRow[]>([])
  const [instructors, setInstructors] = useState<Profile[]>([])
  const [students, setStudents] = useState<Profile[]>([])
  const [createForm, setCreateForm] = useState<SectionForm>(emptyForm)
  const [editForms, setEditForms] = useState<Record<string, SectionForm>>({})
  const [studentBySection, setStudentBySection] = useState<Record<string, string>>({})
  const loadVersion = useRef(0)

  const loadCourses = useCallback(async (background = false) => {
    const version = ++loadVersion.current
    if (!background) setLoading(true)
    try {
      const [sectionsResult, enrollmentsResult, tasksResult, postsResult, materialsResult, submissionsResult, profiles] = await Promise.all([
        supabase.from('course_sections').select('id, code, name, instructor_id, created_by, source, year_level, section, archived_at, management_revision').order('name', { ascending: true }),
        supabase.from('enrollments').select('id, section_id, student_id'),
        supabase.from('tasks').select('id, section_id, status, due_date').not('section_id', 'is', null),
        supabase.from('course_posts').select('id, section_id'),
        supabase.from('course_materials').select('id, section_id'),
        supabase.from('assignment_submissions').select('id, task_id, status'),
        getAdminProfiles(),
      ])

      if (sectionsResult.error) throw sectionsResult.error
      if (enrollmentsResult.error) throw enrollmentsResult.error
      if (tasksResult.error) throw tasksResult.error
      if (postsResult.error) throw postsResult.error
      if (materialsResult.error) throw materialsResult.error
      if (submissionsResult.error) throw submissionsResult.error

      const directory = profiles.filter(profile => profile.role === 'student' || profile.role === 'instructor') as Profile[]
      const profilesById = new Map(directory.map(profile => [profile.id, profile]))
      const enrollments = (enrollmentsResult.data ?? []) as Enrollment[]
      const tasks = (tasksResult.data ?? []) as CourseTask[]
      const taskSectionById = new Map(tasks.map(task => [task.id, task.section_id]))
      const sectionClassCodes = await Promise.all(((sectionsResult.data ?? []) as Omit<CourseSection, 'class_code'>[]).map(async section => {
        const { data } = await supabase.rpc('get_course_class_code', { p_section_id: section.id })
        return [section.id, data] as const
      }))
      const classCodeBySection = new Map(sectionClassCodes)
      const sectionRows = ((sectionsResult.data ?? []) as Omit<CourseSection, 'class_code'>[]).map(section => {
        const sectionTasks = tasks.filter(task => task.section_id === section.id)
        const submissions = (submissionsResult.data ?? []).filter(submission => taskSectionById.get(submission.task_id) === section.id)
        const nextDueDate = sectionTasks
          .map(task => task.due_date)
          .filter((date): date is string => Boolean(date))
          .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0] ?? null

        return {
          ...section,
          class_code: classCodeBySection.get(section.id) ?? null,
          instructor: profilesById.get(section.instructor_id) ?? null,
          roster: enrollments
            .filter(enrollment => enrollment.section_id === section.id)
            .map(enrollment => profilesById.get(enrollment.student_id))
            .filter((profile): profile is Profile => Boolean(profile)),
          assignments: sectionTasks.length,
          pendingAssignments: sectionTasks.filter(task => task.status !== 'completed').length,
          posts: (postsResult.data ?? []).filter(post => post.section_id === section.id).length,
          materials: (materialsResult.data ?? []).filter(material => material.section_id === section.id).length,
          submissions: submissions.length,
          gradedSubmissions: submissions.filter(submission => submission.status === 'graded').length,
          nextDueDate,
        }
      })

      if (version !== loadVersion.current) return
      setInstructors(directory.filter(profile => profile.role === 'instructor'))
      setStudents(directory.filter(profile => profile.role === 'student'))
      setSections(sectionRows)
      setEditForms(Object.fromEntries(sectionRows.map(section => [section.id, toForm(section)])))
    } catch (error) {
      if (version === loadVersion.current) toast.error('Course oversight failed to load', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      if (version === loadVersion.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    queueMicrotask(() => { void loadCourses() })
  }, [loadCourses])
  useRealtimeRefresh({ channelName: accountId ? `admin-courses:${accountId}` : null, subscriptions: oversightSubscriptions, onRefresh: () => loadCourses(true), enabled: online })

  const totals = useMemo(() => sections.filter(section => !section.archived_at).reduce((acc, section) => ({
    courses: acc.courses + 1,
    students: acc.students + section.roster.length,
    assignments: acc.assignments + section.assignments,
    submissions: acc.submissions + section.submissions,
  }), { courses: 0, students: 0, assignments: 0, submissions: 0 }), [sections])

  async function createSection(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!createForm.name.trim() || !createForm.section || !createForm.instructor_id) { toast.error('Add a course name, section, and assigned instructor.'); return }
    const context = creationNavigation.begin(JSON.stringify(['course_sections', createForm]))
    const id = context.ids[0]
    setSaving(true)
    try {
      await insertCreatedRecord('course_sections', { id, name: createForm.name.trim(), code: createForm.code.trim() || null, year_level: createForm.year_level.trim() || null, section: createForm.section.trim() || null, instructor_id: createForm.instructor_id })

      toast.success('Official course section added')
      setCreateForm(emptyForm)
      creationNavigation.reveal(context, { id, href: `/courses/${id}`, elementId: `course-${id}`, label: 'Course' })
    } catch (error) {
      toast.error('Section was not added', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally { setSaving(false) }
  }

  async function updateSection(sectionId: string) {
    const form = editForms[sectionId]
    if (!form?.instructor_id) return
    setSaving(true)
    try {
      const { error } = await supabase.from('course_sections').update({ instructor_id: form.instructor_id }).eq('id', sectionId)
      if (error) throw error
      toast.success('Assigned instructor updated')
      await loadCourses()
    } catch (error) {
      toast.error('Instructor assignment was not updated', { description: error instanceof Error ? error.message : 'Please retry.' })
    } finally { setSaving(false) }
  }

  async function enrollStudent(sectionId: string) {
    const studentId = studentBySection[sectionId]
    if (!studentId) {
      toast.error('Choose a student to enroll.')
      return
    }

    setSaving(true)
    try {
      const { error } = await supabase
        .from('enrollments')
        .upsert({ section_id: sectionId, student_id: studentId }, { onConflict: 'student_id,section_id' })
      if (error) throw error
      toast.success('Student enrolled')
      setStudentBySection(current => ({ ...current, [sectionId]: '' }))
      await loadCourses()
    } catch (error) {
      toast.error('Student was not enrolled', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function removeEnrollment(section: SectionRow, student: Profile) {
    if (!window.confirm(`Remove ${displayName(student)} from ${section.name}? Their enrollment in this course will be deleted.`)) return

    setSaving(true)
    try {
      const { error } = await supabase
        .from('enrollments')
        .delete()
        .eq('section_id', section.id)
        .eq('student_id', student.id)
      if (error) throw error
      toast.success('Student removed from section')
      await loadCourses()
    } catch (error) {
      toast.error('Student was not removed', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <DashboardSkeleton />
  }

  const statCards = [
    { icon: BookOpen, value: totals.courses, label: 'Courses', sub: 'Official/workspace sections', tone: 'tw:text-primary tw:bg-secondary' },
    { icon: Users, value: totals.students, label: 'Enrollments', sub: 'Student seats', tone: 'tw:text-success-foreground tw:bg-success' },
    { icon: ClipboardList, value: totals.assignments, label: 'Assignments', sub: 'Course tasks', tone: 'tw:text-warning-foreground tw:bg-warning' },
    { icon: CheckCircle2, value: totals.submissions, label: 'Submissions', sub: 'Student work', tone: 'tw:text-info-foreground tw:bg-info' },
  ]

  return (
    <div data-ds-ui="" className="tw:flex tw:flex-col tw:gap-6">
      <div className="tw:grid tw:grid-cols-2 tw:gap-3 tw:md:grid-cols-4">
        {statCards.map(stat => (
          <div key={stat.label} className="tw:min-w-0">
            <Card noPadding className="tw:h-full tw:p-4">
              <div className={`tw:flex tw:items-center tw:justify-center tw:rounded-lg ${stat.tone}`} style={{ width: 36, height: 36 }}>
                <stat.icon size={18} />
              </div>
              <div className="tw:mt-2 tw:text-3xl tw:font-semibold" style={{ color: 'var(--foreground)' }}>{stat.value}</div>
              <div style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>{stat.label}</div>
              <div className="tw:mt-1" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{stat.sub}</div>
            </Card>
          </div>
        ))}
      </div>

      <Card>
        <form onSubmit={createSection} className="ds-role-grid ds-role-gap-3">
          <div className="ds-role-full">
            <h3 className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>Add Official Course Section</h3>
            <p className="tw:mt-1 tw:text-sm tw:mb-0" style={{ color: 'var(--muted-foreground)' }}>Admins manage official course records. Instructor-created workspaces also appear below for oversight.</p>
          </div>
          <div className="ds-role-lg-third">
            <Input label="Course name" placeholder="Course name" value={createForm.name} onChange={e => setCreateForm(form => ({ ...form, name: e.target.value }))} />
          </div>
          <div className="ds-role-lg-sixth">
            <Input label="Course code" placeholder="Course code" value={createForm.code} onChange={e => setCreateForm(form => ({ ...form, code: e.target.value }))} />
          </div>
          <div className="ds-role-lg-sixth">
            <Input label="Year level" placeholder="Year level" value={createForm.year_level} onChange={e => setCreateForm(form => ({ ...form, year_level: e.target.value }))} />
          </div>
          <div className="ds-role-lg-sixth">
            <Select label="Section" value={createForm.section} onChange={e => setCreateForm(form => ({ ...form, section: e.target.value }))}>
              <option value="">Select section</option>
              {SECTION_OPTIONS.map(section => <SelectItem key={section} id={section} label={section} />)}
            </Select>
          </div>
          <div className="ds-role-lg-sixth">
            <Select label="Assigned instructor" value={createForm.instructor_id} onChange={e => setCreateForm(form => ({ ...form, instructor_id: e.target.value }))}>
              <option value="">Assign instructor</option>
              {instructors.map(instructor => <SelectItem key={instructor.id} id={instructor.id} label={displayName(instructor)} />)}
            </Select>
          </div>
          <div className="ds-role-full tw:flex tw:sm:justify-end">
            <Button type="submit" color="primary" size="sm" iconLeading={BookOpen} isDisabled={saving || !online} className="tw:min-h-11 tw:justify-center">
              Add Course Section
            </Button>
          </div>
        </form>
      </Card>
      <Card>
        <div className="tw:mb-5 tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-4">
          <div>
            <h3 className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)' }}>Course Sections</h3>
            <p className="tw:mt-1 tw:text-sm tw:mb-0" style={{ color: 'var(--muted-foreground)' }}>Official and instructor-created course workspace management plus visibility into resources, rosters, and submission flow.</p>
          </div>
          <div role="group" className="tw:flex tw:flex-wrap tw:gap-2" aria-label="Course lists">
            <Button size="sm" aria-pressed={!archivedView} color={archivedView ? 'secondary' : 'primary'} onClick={() => setSearch(current => { const next = new URLSearchParams(current); next.delete('view'); return next })}>Active Courses ({sections.filter(row => !row.archived_at).length})</Button>
            <Button size="sm" aria-pressed={archivedView} color={archivedView ? 'primary' : 'secondary'} onClick={() => setSearch(current => { const next = new URLSearchParams(current); next.set('view', 'archived'); return next })}>Archived Courses ({sections.filter(row => row.archived_at).length})</Button>
          </div>
        </div>
        <div className="ds-role-grid ds-role-gap-3">
          {sections.filter(section => Boolean(section.archived_at) === archivedView).length === 0 ? (
            <div className="ds-role-full">
              <div className="tw:border tw:border-dashed tw:rounded-lg tw:p-6 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
                <BookOpen size={24} className="tw:block tw:mx-auto tw:mb-2" style={{ color: 'var(--muted-foreground)', opacity: 0.5 }} aria-hidden="true" />
                <p className="tw:mb-0" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>{archivedView ? 'No archived courses.' : 'No active courses. Add an official section with the form above.'}</p>
              </div>
            </div>
          ) : sections.filter(section => Boolean(section.archived_at) === archivedView).map(section => {
            const form = editForms[section.id] ?? toForm(section)
            const enrolledIds = new Set(section.roster.map(student => student.id))
            const availableStudents = students.filter(student => !enrolledIds.has(student.id))

            return (
              <div data-ds-ui="" key={section.id} id={`course-${section.id}`} className="ds-role-xl-half">
              <Card style={{ backgroundColor: 'color-mix(in srgb, var(--muted) 20%, transparent)' }}>
                <div className="tw:flex tw:flex-wrap tw:items-start tw:justify-between tw:gap-4">
                  <div>
                    <div className="tw:text-sm tw:font-semibold" style={{ color: 'var(--foreground)' }}>{section.name}</div>
                    <div className="tw:mt-2 tw:flex tw:flex-wrap tw:gap-2">
                      <Pill color="neutral" size="sm">{section.code || section.name}</Pill>
                      <Pill color="neutral" size="sm">{section.year_level || 'No year'}</Pill>
                      <Pill color="neutral" size="sm">{section.section || 'No section'}</Pill>
                      <Pill color="neutral" size="sm">{section.source === 'instructor' ? 'Instructor-created' : 'Admin-created'}</Pill>
                      <ClassCodeCopy code={section.class_code} />
                      <Pill color="neutral" size="sm">Instructor: {displayName(section.instructor)}</Pill>
                    </div>
                  </div>
                  <div className="tw:flex tw:gap-2">
                    <Button href={`/courses/${section.id}`} color="primary" size="sm">
                      Open Workspace
                    </Button>

                  </div>
                </div>

                <div className="tw:mt-4"><CourseManagement course={section} online={online} onChanged={result => {
                  ++loadVersion.current
                  setSections(current => result.deleted ? current.filter(row => row.id !== section.id) : current.map(row => row.id === section.id && result.course && (result.course.management_revision ?? 0) >= (row.management_revision ?? 0) ? { ...row, ...result.course } : row))
                  if (result.course) setSearch(current => { const next = new URLSearchParams(current); if (result.course?.archived_at) next.set('view', 'archived'); else next.delete('view'); return next })
                  requestAnimationFrame(() => document.getElementById(`course-${section.id}`)?.scrollIntoView({ block: 'nearest', behavior: 'auto' }))
                }} /></div>
                <div className="tw:mt-6 ds-role-grid ds-role-gap-2">
                  <div className="ds-role-full">
                    <Select label="Handled by instructor" value={form.instructor_id} onChange={e => setEditForms(current => ({ ...current, [section.id]: { ...form, instructor_id: e.target.value } }))}>
                      {instructors.map(instructor => <SelectItem key={instructor.id} id={instructor.id} label={displayName(instructor)} />)}
                    </Select>
                  </div>
                  <div className="ds-role-full">
                    <Button color="primary" size="sm" iconLeading={Save} onClick={() => void updateSection(section.id)} isDisabled={saving || !online} className="tw:w-full tw:justify-center">
                      Save Instructor Assignment
                    </Button>
                  </div>
                </div>

                <div className="tw:mt-6 ds-role-grid ds-role-cols-2 ds-role-sm-4 ds-role-gap-2" style={{ fontSize: '.9375rem' }}>
                  <div className="ds-role-cell">
                    <div className="tw:rounded-lg tw:px-4 tw:py-2" style={{ backgroundColor: 'var(--card)' }}>
                      <Users size={14} className="tw:mb-1 tw:text-success-foreground" />
                      <div>{section.roster.length} students</div>
                    </div>
                  </div>
                  <div className="ds-role-cell">
                    <div className="tw:rounded-lg tw:px-4 tw:py-2" style={{ backgroundColor: 'var(--card)' }}>
                      <ClipboardList size={14} className="tw:mb-1 tw:text-warning-foreground" />
                      <div>{section.assignments} assignments</div>
                    </div>
                  </div>
                  <div className="ds-role-cell">
                    <div className="tw:rounded-lg tw:px-4 tw:py-2" style={{ backgroundColor: 'var(--card)' }}>
                      <MessageSquare size={14} className="tw:mb-1 tw:text-primary" />
                      <div>{section.posts} posts</div>
                    </div>
                  </div>
                  <div className="ds-role-cell">
                    <div className="tw:rounded-lg tw:px-4 tw:py-2" style={{ backgroundColor: 'var(--card)' }}>
                      <FileText size={14} className="tw:mb-1 tw:text-destructive" />
                      <div>{section.materials} materials</div>
                    </div>
                  </div>
                </div>
                <div className="tw:mt-4 tw:flex tw:flex-wrap tw:items-center tw:gap-2" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>
                  <span>{section.pendingAssignments} open assignments</span>
                  <span>·</span>
                  <span>{section.gradedSubmissions}/{section.submissions} graded</span>
                  <span>·</span>
                  <span>Next due: {formatDate(section.nextDueDate)}</span>
                </div>

                <div className="tw:mt-6 tw:rounded-lg tw:border tw:p-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
                  <div className="tw:mb-2">
                    <div className="tw:text-sm tw:font-semibold" style={{ color: 'var(--foreground)' }}>Roster</div>
                    <div style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>Enroll or remove students from this official section.</div>
                  </div>
                  <div className="tw:flex tw:gap-2">
                    <div className="tw:grow">
                      <Select
                        aria-label={`Enroll student in ${section.name}`}
                        value={studentBySection[section.id] || ''}
                        onChange={e => setStudentBySection(current => ({ ...current, [section.id]: e.target.value }))}
                      >
                        <option value="">Choose student</option>
                        {availableStudents.map(student => <SelectItem key={student.id} id={student.id} label={displayName(student)} />)}
                      </Select>
                    </div>
                    <Button color="tertiary" size="sm" iconLeading={UserPlus} onClick={() => void enrollStudent(section.id)} isDisabled={saving || !online || Boolean(section.archived_at)}>
                      Enroll
                    </Button>
                  </div>
                  <div className="tw:mt-4 tw:flex tw:flex-col tw:gap-2">
                    {section.roster.length === 0 ? (
                      <div className="tw:border tw:border-dashed tw:rounded-lg tw:p-6 tw:text-center" style={{ borderColor: 'var(--border)', fontSize: '.875rem', color: 'var(--muted-foreground)' }}>No students enrolled yet. Use the picker above to add one.</div>
                    ) : section.roster.map(student => (
                      <div key={student.id} className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:rounded-lg tw:px-4 tw:py-2" style={{ backgroundColor: 'color-mix(in srgb, var(--muted) 40%, transparent)', fontSize: '.9375rem' }}>
                        <span className="tw:min-w-0 tw:flex-[1_1_7rem] tw:wrap-anywhere tw:text-foreground">{displayName(student)}</span>
                        <Button
                          color="secondary-destructive"
                          size="sm"
                          className="tw:ml-auto"
                          iconLeading={UserMinus}
                          aria-label={`Remove ${displayName(student)} from ${section.name}`}
                          onClick={() => void removeEnrollment(section, student)}
                          isDisabled={saving || !online || Boolean(section.archived_at)}
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}
