import { supabase } from '../../lib/supabase'
import { calendarDateKey } from '../academic-calendar/calendarDateModel'

export function currentMonthRange(now = new Date()) {
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  return { from: calendarDateKey(now.getFullYear(), now.getMonth(), 1), to: calendarDateKey(next.getFullYear(), next.getMonth(), 1) }
}

type QueryResult<T> = { data: T[] | null; error: { message: string } | null }

async function allRows<T>(query: (from: number, to: number) => PromiseLike<QueryResult<T>>) {
  const rows: T[] = []
  for (let from = 0; ; from += 1000) {
    const result = await query(from, from + 999)
    if (result.error) throw new Error(result.error.message)
    const page = result.data ?? []
    rows.push(...page)
    if (page.length < 1000) return rows
  }
}

export async function loadInstitutionalMonthCount(now = new Date()) {
  const { from, to } = currentMonthRange(now)
  const result = await supabase.from('institutional_events').select('id', { count: 'exact' })
    .gte('event_date', from).lt('event_date', to).limit(1)
  if (result.error) throw new Error(result.error.message)
  if (result.count === null) throw new Error('Event count unavailable')
  return result.count
}

export async function loadInstructorMetrics(instructorId: string) {
  const [sections, events] = await Promise.all([
    allRows<{ id: string }>((from, to) => supabase.from('course_sections').select('id')
      .eq('instructor_id', instructorId).order('id').range(from, to)),
    loadInstitutionalMonthCount(),
  ])
  const sectionIds = sections.map(section => section.id)
  if (!sectionIds.length) return { students: 0, sections: 0, tasks: 0, events }
  const [enrollments, projects, assignments] = await Promise.all([
    allRows<{ student_id: string }>((from, to) => supabase.from('enrollments').select('id,student_id')
      .in('section_id', sectionIds).order('id').range(from, to)),
    allRows<{ id: string }>((from, to) => supabase.from('projects').select('id')
      .in('section_id', sectionIds).is('archived_at', null).order('id').range(from, to)),
    allRows<{ id: string }>((from, to) => supabase.from('tasks').select('id')
      .in('section_id', sectionIds).is('project_id', null)
      .in('status', ['todo', 'in_progress', 'under_review']).order('id').range(from, to)),
  ])
  const projectIds = projects.map(project => project.id)
  const projectTasks = projectIds.length ? await allRows<{ id: string }>((from, to) => supabase.from('tasks')
    .select('id').in('project_id', projectIds).in('status', ['todo', 'in_progress', 'under_review'])
    .order('id').range(from, to)) : []
  return { students: new Set(enrollments.map(row => row.student_id)).size, sections: sections.length,
    tasks: new Set([...assignments, ...projectTasks].map(task => task.id)).size, events }
}

export async function loadAdminMetrics() {
  async function count(table: string, role?: string) {
    const query = supabase.from(table).select('id', { count: 'exact' })
    const result = await (role ? query.eq('role', role) : table === 'notifications' ? query.eq('read', false) : query).limit(1)
    if (result.error) throw new Error(result.error.message)
    if (result.count === null) throw new Error('Count unavailable')
    return result.count
  }
  const [students, instructors, admins, events, tasks, unread, enrollments] = await Promise.all([
    count('profiles', 'student'), count('profiles', 'instructor'), count('profiles', 'admin'),
    count('institutional_events'), count('tasks'), count('notifications'),
    allRows<{ student_id: string }>((from, to) => supabase.from('enrollments').select('id,student_id').order('id').range(from, to)),
  ])
  return { students, instructors, admins, events, tasks, unread, enrolledStudents: new Set(enrollments.map(row => row.student_id)).size }
}
