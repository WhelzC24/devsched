import { supabase } from './supabase'
type CreationTable = 'course_sections' | 'projects' | 'tasks' | 'course_posts' | 'course_materials' | 'course_calendar_events' | 'institutional_events' | 'project_announcements' | 'project_comments' | 'notifications'
type CreationRecord = Record<string, unknown> & { id: string }
export async function insertCreatedRecord(table: CreationTable, records: CreationRecord | CreationRecord[]) {
  let failure: unknown
  try {
    const { error } = await supabase.from(table).insert(records)
    if (!error) return
    failure = error
  } catch (error) {
    failure = error
  }
  const detail = failure as { code?: string; message?: string } | null
  const ambiguous = !detail?.code && /fetch|network|abort|timeout|timed out/i.test(detail?.message ?? '')
  if (detail?.code !== '23505' && !ambiguous) throw failure
  const ids = [...new Set((Array.isArray(records) ? records : [records]).map(record => record.id))]
  try {
    for (let offset = 0; offset < ids.length; offset += 200) {
      const chunk = ids.slice(offset, offset + 200)
      const { data, error } = await supabase.from(table).select('id').in('id', chunk)
      if (error || !data || chunk.some(id => !data.some(row => row.id === id))) throw failure
    }
  } catch {
    throw failure
  }
}
