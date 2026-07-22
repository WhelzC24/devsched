import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, CheckCircle2, ClipboardList, FileText, Loader2, MessageSquare, Save, Trash2, UserPlus, Users } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'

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

function sectionSelectValue(section: string) {
  return SECTION_OPTIONS.includes(section as (typeof SECTION_OPTIONS)[number]) ? section : ''
}

export default function CoursesOversightTab() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [sections, setSections] = useState<SectionRow[]>([])
  const [instructors, setInstructors] = useState<Profile[]>([])
  const [students, setStudents] = useState<Profile[]>([])
  const [createForm, setCreateForm] = useState<SectionForm>(emptyForm)
  const [editForms, setEditForms] = useState<Record<string, SectionForm>>({})
  const [studentBySection, setStudentBySection] = useState<Record<string, string>>({})

  const loadCourses = useCallback(async () => {
    setLoading(true)
    try {
      const [sectionsResult, profilesResult, enrollmentsResult, tasksResult, postsResult, materialsResult, submissionsResult] = await Promise.all([
        supabase.from('course_sections').select('id, code, name, instructor_id, created_by, source, year_level, section').order('name', { ascending: true }),
        supabase.from('profiles').select('id, full_name, email, role').in('role', ['student', 'instructor']),
        supabase.from('enrollments').select('id, section_id, student_id'),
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

      const profiles = (profilesResult.data ?? []) as Profile[]
      const profilesById = new Map(profiles.map(profile => [profile.id, profile]))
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

      setInstructors(profiles.filter(profile => profile.role === 'instructor'))
      setStudents(profiles.filter(profile => profile.role === 'student'))
      setSections(sectionRows)
      setEditForms(Object.fromEntries(sectionRows.map(section => [section.id, toForm(section)])))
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
    students: acc.students + section.roster.length,
    assignments: acc.assignments + section.assignments,
    submissions: acc.submissions + section.submissions,
  }), { courses: 0, students: 0, assignments: 0, submissions: 0 }), [sections])

  async function createSection(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!createForm.name.trim() || !createForm.section || !createForm.instructor_id) {
      toast.error('Add a course name, section, and assigned instructor.')
      return
    }

    setSaving(true)
    try {
      const { error } = await supabase.from('course_sections').insert({
        name: createForm.name.trim(),
        code: createForm.code.trim() || null,
        year_level: createForm.year_level.trim() || null,
        section: createForm.section.trim() || null,
        instructor_id: createForm.instructor_id,
      })
      if (error) throw error
      toast.success('Official course section added')
      setCreateForm(emptyForm)
      await loadCourses()
    } catch (error) {
      toast.error('Section was not added', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function updateSection(sectionId: string) {
    const form = editForms[sectionId]
    if (!form?.name.trim() || !form.section || !form.instructor_id) {
      toast.error('Course name, section, and assigned instructor are required.')
      return
    }

    setSaving(true)
    try {
      const { error } = await supabase
        .from('course_sections')
        .update({
          name: form.name.trim(),
          code: form.code.trim() || null,
          year_level: form.year_level.trim() || null,
          section: form.section.trim() || null,
          instructor_id: form.instructor_id,
        })
        .eq('id', sectionId)
      if (error) throw error
      toast.success('Course section updated')
      await loadCourses()
    } catch (error) {
      toast.error('Section was not updated', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function removeSection(section: SectionRow) {
    if (!window.confirm(`Remove ${section.name}? Empty official sections can be removed safely.`)) return

    setSaving(true)
    try {
      const { error } = await supabase.from('course_sections').delete().eq('id', section.id)
      if (error) throw error
      toast.success('Course section removed')
      await loadCourses()
    } catch (error) {
      toast.error('Section was not removed', { description: error instanceof Error ? error.message : 'Remove workspace posts, materials, assignments, and enrollments first.' })
    } finally {
      setSaving(false)
    }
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

  async function removeEnrollment(sectionId: string, studentId: string) {
    setSaving(true)
    try {
      const { error } = await supabase
        .from('enrollments')
        .delete()
        .eq('section_id', sectionId)
        .eq('student_id', studentId)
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
    return <div className="glass-card flex items-center gap-2 p-5 text-sm text-deep-300"><Loader2 className="h-4 w-4 animate-spin" /> Loading course oversight...</div>
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { icon: BookOpen, value: totals.courses, label: 'Courses', sub: 'Official/workspace sections', tone: 'text-accent bg-accent/10' },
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

      <form onSubmit={createSection} className="glass-card grid gap-3 p-5 lg:grid-cols-6">
        <div className="lg:col-span-6">
          <h3 className="text-sm font-bold text-deep-50">Add Official Course Section</h3>
          <p className="mt-1 text-xs text-deep-400">Admins manage official course records. Instructor-created workspaces also appear below for oversight.</p>
        </div>
        <input className="input-field lg:col-span-2" placeholder="Course name" value={createForm.name} onChange={event => setCreateForm(form => ({ ...form, name: event.target.value }))} />
        <input className="input-field" placeholder="Course code" value={createForm.code} onChange={event => setCreateForm(form => ({ ...form, code: event.target.value }))} />
        <input className="input-field" placeholder="Year level" value={createForm.year_level} onChange={event => setCreateForm(form => ({ ...form, year_level: event.target.value }))} />
        <select className="input-field" aria-label="Section" value={createForm.section} onChange={event => setCreateForm(form => ({ ...form, section: event.target.value }))}>
          <option value="">Select section</option>
          {SECTION_OPTIONS.map(section => <option key={section} value={section}>{section}</option>)}
        </select>
        <select className="input-field" aria-label="Assigned instructor" value={createForm.instructor_id} onChange={event => setCreateForm(form => ({ ...form, instructor_id: event.target.value }))}>
          <option value="">Assign instructor</option>
          {instructors.map(instructor => <option key={instructor.id} value={instructor.id}>{displayName(instructor)}</option>)}
        </select>
        <button type="submit" disabled={saving} className="btn btn-primary justify-center py-2 text-xs lg:col-span-6">
          <BookOpen className="h-3.5 w-3.5" /> Add Course Section
        </button>
      </form>

      <div className="glass-card p-5">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-deep-50">Course Oversight</h3>
          <p className="mt-1 text-xs text-deep-400">Official and instructor-created course workspace management plus visibility into resources, rosters, and submission flow.</p>
        </div>
        <div className="grid gap-3 xl:grid-cols-2">
          {sections.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-cream p-6 text-center text-xs text-deep-400 xl:col-span-2">No courses found. Add the first official course section above or let instructors create handled workspaces.</div>
          ) : sections.map(section => {
            const form = editForms[section.id] ?? toForm(section)
            const enrolledIds = new Set(section.roster.map(student => student.id))
            const availableStudents = students.filter(student => !enrolledIds.has(student.id))

            return (
              <article key={section.id} className="rounded-xl border border-border-cream bg-surface-warm/20 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-deep-50">{section.name}</div>
                    <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-deep-400">
                      <span className="rounded bg-surface px-2 py-1">Course: {section.code || section.name}</span>
                      <span className="rounded bg-surface px-2 py-1">Year: {section.year_level || 'No year'}</span>
                      <span className="rounded bg-surface px-2 py-1">Section: {section.section || 'No section'}</span>
                      <span className="rounded bg-surface px-2 py-1">Source: {section.source === 'instructor' ? 'Instructor-created' : 'Admin-created'}</span>
                      <span className="rounded bg-accent/10 px-2 py-1 font-semibold text-accent-dark">Class Code: {section.class_code || 'Generating...'}</span>
                      <span className="rounded bg-surface px-2 py-1">Instructor: {displayName(section.instructor)}</span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Link to={`/courses/${section.id}`} className="btn btn-ghost px-3 py-2 text-xs">Open Workspace</Link>
                    <button type="button" onClick={() => void removeSection(section)} disabled={saving} className="btn btn-ghost px-3 py-2 text-xs text-rose">
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <input className="input-field" aria-label="Course name" value={form.name} onChange={event => setEditForms(current => ({ ...current, [section.id]: { ...form, name: event.target.value } }))} />
                  <input className="input-field" aria-label="Course code" value={form.code} onChange={event => setEditForms(current => ({ ...current, [section.id]: { ...form, code: event.target.value } }))} />
                  <input className="input-field" aria-label="Year level" value={form.year_level} onChange={event => setEditForms(current => ({ ...current, [section.id]: { ...form, year_level: event.target.value } }))} />
                  <select className="input-field" aria-label="Section" value={sectionSelectValue(form.section)} onChange={event => setEditForms(current => ({ ...current, [section.id]: { ...form, section: event.target.value } }))}>
                    <option value="">Select section</option>
                    {SECTION_OPTIONS.map(sectionOption => <option key={sectionOption} value={sectionOption}>{sectionOption}</option>)}
                  </select>
                  <select className="input-field sm:col-span-2" aria-label="Handled by instructor" value={form.instructor_id} onChange={event => setEditForms(current => ({ ...current, [section.id]: { ...form, instructor_id: event.target.value } }))}>
                    {instructors.map(instructor => <option key={instructor.id} value={instructor.id}>{displayName(instructor)}</option>)}
                  </select>
                  <button type="button" onClick={() => void updateSection(section.id)} disabled={saving} className="btn btn-primary justify-center py-2 text-xs sm:col-span-2">
                    <Save className="h-3.5 w-3.5" /> Save Official Details
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                  <div className="rounded-lg bg-surface px-3 py-2"><Users className="mb-1 h-3.5 w-3.5 text-emerald" />{section.roster.length} students</div>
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

                <div className="mt-4 rounded-xl border border-border-cream bg-surface p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-deep-100">Roster</div>
                      <div className="text-[11px] text-deep-400">Enroll or remove students from this official section.</div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <select className="input-field flex-1" aria-label={`Enroll student in ${section.name}`} value={studentBySection[section.id] ?? ''} onChange={event => setStudentBySection(current => ({ ...current, [section.id]: event.target.value }))}>
                      <option value="">Choose student</option>
                      {availableStudents.map(student => <option key={student.id} value={student.id}>{displayName(student)}</option>)}
                    </select>
                    <button type="button" onClick={() => void enrollStudent(section.id)} disabled={saving} className="btn btn-ghost px-3 py-2 text-xs">
                      <UserPlus className="h-3.5 w-3.5" /> Enroll
                    </button>
                  </div>
                  <div className="mt-3 space-y-2">
                    {section.roster.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-border-warm px-3 py-3 text-center text-[11px] text-deep-400">No students enrolled yet.</div>
                    ) : section.roster.map(student => (
                      <div key={student.id} className="flex items-center justify-between gap-2 rounded-lg bg-surface-warm/40 px-3 py-2 text-[11px]">
                        <span className="truncate text-deep-200">{displayName(student)}</span>
                        <button type="button" onClick={() => void removeEnrollment(section.id, student.id)} disabled={saving} className="text-rose hover:text-rose-300">Remove</button>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </div>
  )
}
