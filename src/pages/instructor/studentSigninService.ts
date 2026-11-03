import { supabase } from '../../lib/supabase'

export async function loadStudentSignins(studentIds: string[]): Promise<Map<string, string | null>> {
  const ids = [...new Set(studentIds)]
  const result = new Map<string, string | null>()
  for (let start = 0; start < ids.length; start += 100) {
    const batch = ids.slice(start, start + 100)
    const { data, error } = await supabase.rpc('get_student_last_signins', { p_student_ids: batch })
    if (error) throw error
    if (!Array.isArray(data)) throw new Error('Sign-in history is unavailable.')
    for (const row of data) {
      if (!batch.includes(row.student_id) || (row.last_sign_in_at !== null && (typeof row.last_sign_in_at !== 'string' || !Number.isFinite(Date.parse(row.last_sign_in_at))))) {
        throw new Error('Sign-in history is invalid. Please retry.')
      }
      result.set(row.student_id, row.last_sign_in_at)
    }
    if (batch.some(id => !result.has(id))) throw new Error('Sign-in history is incomplete. Please retry.')
  }
  return result
}
