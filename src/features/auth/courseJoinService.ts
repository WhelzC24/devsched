import { supabase } from '../../lib/supabase'
import type { CourseJoinTarget } from './courseJoinIntent'

function target(data: unknown, code?: string): CourseJoinTarget {
  const row = data as Partial<CourseJoinTarget> | null
  if (!row || typeof row.courseId !== 'string' || !/^[a-f0-9-]{36}$/i.test(row.courseId)
    || typeof row.name !== 'string' || typeof row.instructorName !== 'string' || typeof (code ?? row.code) !== 'string') {
    throw new Error('Course confirmation is unavailable. Check the code or contact your instructor.')
  }
  return { courseId: row.courseId, name: row.name, instructorName: row.instructorName, code: (code ?? row.code)!.trim().toUpperCase() }
}
export async function lookupCourseForJoining(code: string) {
  const normalized = code.trim().toUpperCase()
  const { data, error } = await supabase.functions.invoke('course-lookup', { body: { code: normalized } })
  if (error) {
    let message = 'Course lookup failed. Check the code and your connection, or try again later.'
    try {
      const response = await error.context?.clone().json()
      if (typeof response?.error === 'string') message = response.error.slice(0, 250)
    } catch { /* Gateway errors need not contain JSON. */ }
    throw new Error(message)
  }
  return target(data, normalized)
}
export async function getCourseJoinContext(courseId: string) {
  const { data, error } = await supabase.rpc('get_course_join_context', { p_course_id: courseId })
  if (error) throw new Error('The course could not be confirmed. Check your connection and try again.')
  return target(data)
}
