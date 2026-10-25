import { useState } from 'react'
import { Button } from '@/components/base/buttons/button'
import { supabase } from '../../lib/supabase'
import type { CourseTask } from './courseWorkspaceTypes'

export default function AssignmentPointsEditor({ assignment, online, locked, onSaved }: { assignment: CourseTask; online: boolean; locked: boolean; onSaved: () => Promise<void> }) {
  const [value, setValue] = useState(assignment.max_points?.toString() ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return <form className="d-flex flex-wrap align-items-end gap-2 mt-2" onSubmit={async event => {
    event.preventDefault()
    if (!online || busy || locked) return
    setBusy(true); setError('')
    try {
      const result = await supabase.rpc('set_assignment_max_points', { p_id: assignment.id, p_expected_updated_at: assignment.updated_at, p_max_points: Number(value) })
      if (result.error) throw new Error(result.error.message)
      await onSaved()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Maximum points were not saved.') }
    finally { setBusy(false) }
  }}>
    <div><label className="small" htmlFor={`points-${assignment.id}`}>Maximum points</label><input id={`points-${assignment.id}`} className="form-control" type="number" step="0.01" min="0.01" max="999.99" value={value} onChange={e => setValue(e.target.value)} disabled={locked || busy} required /></div>
    <Button size="sm" color="secondary" type="submit" isDisabled={!online || busy || locked || !value} isLoading={busy}>Save maximum</Button>
    {locked && <small>Locked after grading.</small>}{error && <p role="alert" className="w-100">{error}</p>}
  </form>
}
