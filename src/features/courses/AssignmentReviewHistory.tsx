import './course-presentation.css'
import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Button } from '@/components/base/buttons/button'
import { formatAcademicDateTime } from '../academic/sharedDateFormat'
type Review = { id: string; status: string; grade: number | null; feedback: string | null; reviewed_at: string; max_points: number | null }
export default function AssignmentReviewHistory({ submissionId, online }: { submissionId: string; online: boolean }) {
  const [rows, setRows] = useState<Review[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <div data-ds-ui="" className="tw:mt-2">
    <Button color="secondary" size="sm" isDisabled={!online || busy} isLoading={busy} onClick={async () => {
      setBusy(true); setError('')
      try {
        const { data, error: failure } = await supabase.from('assignment_review_history').select('id,status,grade,feedback,reviewed_at,max_points').eq('submission_id', submissionId).order('reviewed_at', { ascending: false })
        if (failure) throw new Error('Review history is unavailable. Please retry.')
        setRows(data as Review[])
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'Review history is unavailable.') }
      finally { setBusy(false) }
    }}>View review history</Button>
    {error && <p role="alert">{error}</p>}
    {rows && <div aria-live="polite">{!rows.length ? <p>No previous reviews.</p> : rows.map(row => <div key={row.id} className="tw:border-t tw:mt-2 tw:pt-2 tw:text-sm">
      <p className="tw:mb-1">{formatAcademicDateTime(row.reviewed_at)} · {row.status}{row.grade !== null ? ` · Score ${row.grade} / ${row.max_points ?? 'maximum not recorded'}` : ''}</p>
      <p className="tw:mb-0 tw:[overflow-wrap:anywhere]" style={{ whiteSpace: 'pre-wrap' }}>{row.feedback || 'No written feedback.'}</p>
    </div>)}</div>}
  </div>
}
