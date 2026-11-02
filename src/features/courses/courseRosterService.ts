import { supabase } from '../../lib/supabase'

export type CourseRosterEntry = { id: string; section_id: string; email: string; full_name: string; student_id: string | null; created_at: string }
export type CourseJoinEligibility = { eligible: boolean; reason: 'approved' | 'not-listed' | 'setup-required' }
export type CourseRosterImportResult = { added: number; skipped: number }
export type RosterSourceCourse = { id: string; name: string }

async function command<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw Object.assign(new Error(error.message), { code: error.code })
  if (data === null || data === undefined) throw new Error('Confirmation is unavailable. Reload before retrying.')
  return data as T
}
export function listCourseRoster(courseId: string) {
  return command<CourseRosterEntry[]>('list_course_roster', { p_course_id: courseId })
}
export function listRosterSourceCourses() {
  return command<RosterSourceCourse[]>('list_roster_source_courses', {})
}
export function saveCourseRosterEntry(courseId: string, entry: { email: string; fullName: string; studentId?: string }) {
  return command<CourseRosterEntry>('save_course_roster_entry', { p_course_id: courseId, p_email: entry.email.trim().toLowerCase(), p_full_name: entry.fullName.trim(), p_student_id: entry.studentId?.trim() || null })
}
export async function removeCourseRosterEntry(courseId: string, entryId: string) {
  const { error } = await supabase.rpc('remove_course_roster_entry', { p_course_id: courseId, p_entry_id: entryId })
  if (error) throw new Error(error.message)
}
export function importCourseRoster(input: { sourceCourseId: string; destinationCourseId: string; rosterEntryIds: string[]; operationId: string }) {
  return command<CourseRosterImportResult>('import_course_roster', { p_source_course_id: input.sourceCourseId, p_destination_course_id: input.destinationCourseId, p_entry_ids: input.rosterEntryIds, p_operation_id: input.operationId })
}
export function checkCourseJoinEligibility(courseId: string) {
  return command<CourseJoinEligibility>('check_course_join_eligibility', { p_course_id: courseId })
}
export function joinApprovedCourse(code: string, expectedCourseId?: string) {
  return command<string>('join_approved_course', { p_class_code: code.trim(), ...(expectedCourseId ? { p_expected_course_id: expectedCourseId } : {}) })
}
export async function requestCourseActivation(courseId: string, entryId: string, operationId: string): Promise<{ status: 'sent' | 'existing-account' | 'pending' }> {
  const { data, error } = await supabase.functions.invoke('course-activation', { body: { courseId, entryId, operationId } })
  if (error) throw new Error('The activation email could not be confirmed. Check your connection and try again later.')
  if (!data || !['sent', 'existing-account', 'pending'].includes(data.status)) throw new Error('Activation confirmation is unavailable. Please check again.')
  return data
}
