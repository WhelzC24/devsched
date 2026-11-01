import '@/styles/role-pages.css'
import { Textarea as UiTextarea } from '@/components/ui/textarea'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import useAuth from '../../hooks/useAuth'
import { Button } from '../../components/base/buttons/button'
import { decideInstructorRequest, listInstructorRequests, resolveInstructorAccountType, requestError, type InstructorRequestRow } from '../auth/accountAdmission'

export default function InstructorRequestsPanel() {
  const { user, admission } = useAuth()
  const [rows, setRows] = useState<InstructorRequestRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [decision, setDecision] = useState<{ request: InstructorRequestRow; decision: 'approved' | 'rejected' | 'student_setup' } | null>(null)
  const [reason, setReason] = useState('')
  const generation = useRef(0)
  const adminId = user?.role === 'admin' && admission?.state === 'active' ? user.id : null
  const load = useCallback(async () => {
    const version = ++generation.current
    if (!adminId) return
    setLoading(true); setError('')
    try {
      const result = await listInstructorRequests()
      if (version === generation.current) {
        setRows(result)
        setDecision(previous => previous && result.some(row => row.id === previous.request.id && row.version === previous.request.version) ? previous : null)
        window.dispatchEvent(new Event('devsched-admin-users-updated'))
      }
    }
    catch { if (version === generation.current) setError('Instructor requests could not be loaded. Refresh to try again.') }
    finally { if (version === generation.current) setLoading(false) }
  }, [adminId])
  const invalidate = useCallback(() => { generation.current++ }, [])
  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => { if (active) void load() })
    return () => { active = false; invalidate() }
  }, [load, admission, invalidate])
  if (!adminId) return null
  async function confirm(event: FormEvent) {
    event.preventDefault()
    if (busy || !decision) return
    if (decision.decision !== 'approved' && reason.trim().length < 3) { setError('Enter a reason (at least 3 characters).'); return }
    setBusy(true); setError('')
    const version = generation.current
    try {
      if (decision.decision === 'student_setup') await resolveInstructorAccountType(decision.request.id, decision.request.version, reason.trim())
      else await decideInstructorRequest({ requestId: decision.request.id, expectedVersion: decision.request.version, decision: decision.decision, reason: reason.trim() })
      if (version !== generation.current) return
      setDecision(null); setReason(''); await load()
      window.dispatchEvent(new Event('devsched-admin-users-updated'))
    } catch (failure) { if (version === generation.current) setError(requestError(failure)) }
    finally { setBusy(false) }
  }
  return <section data-ds-ui="" aria-label="Instructor requests" className="tw:border tw:rounded-lg tw:p-4 tw:sm:p-6 tw:flex tw:flex-col tw:gap-4" style={{ background: 'var(--card)', color: 'var(--foreground)', overflowWrap: 'anywhere' }}>
    <div className="tw:flex tw:flex-wrap tw:gap-4 tw:justify-between tw:items-center"><h2 className="tw:text-lg tw:font-semibold tw:mb-0">Instructor requests</h2><Button color="secondary" isDisabled={busy || loading} onClick={() => void load()}>Refresh requests</Button></div>
    <p className="tw:text-sm tw:mb-0">Review the confirmed institutional address and school records before approving. Course assignment remains a separate administrator action.</p>
    {loading && <p role="status">Loading requests...</p>}
    {error && <p role="alert" className="tw:mb-0">{error}</p>}
    {!loading && !error && rows.length === 0 && <p>No instructor requests.</p>}
    {rows.map(row => <article className="tw:border tw:rounded-md tw:p-4 tw:flex tw:flex-col tw:gap-2" key={row.id}>
      <h3 className="tw:text-base tw:font-semibold tw:mb-0">{row.fullName || 'Applicant'} <span className="tw:text-sm tw:font-normal">— {row.status}</span></h3>
      <p className="tw:text-sm tw:mb-0">{row.email} · {row.department || 'Department unavailable'}</p>
      <p className="tw:text-sm tw:mb-0">Submitted {new Date(row.submittedAt).toLocaleString()} · Evidence: confirmed institutional email. This verifies email ownership, not employment.</p>
      {row.reason && <p className="tw:text-sm tw:mb-0">Reason: {row.reason}</p>}
      {row.conflicts.length > 0 && <div><strong className="tw:text-sm">Resolve before approval:</strong><ul className="tw:text-sm tw:mb-0">{row.conflicts.map(conflict => <li key={conflict}>{conflict}</li>)}</ul></div>}
      {row.history.length > 0 && <details><summary className="tw:text-sm">Decision history</summary><ul className="tw:text-sm">{row.history.map((item, index) => <li key={index}>{item.decision} · {new Date(item.decidedAt).toLocaleString()}{item.reason ? ` · ${item.reason}` : ''}</li>)}</ul></details>}
      {row.status === 'pending' && <div className="tw:flex tw:flex-wrap tw:gap-2">
        <Button aria-label={`Approve ${row.fullName || 'applicant'}`} isDisabled={busy || row.conflicts.length > 0} onClick={() => { setDecision({ request: row, decision: 'approved' }); setReason(''); setError('') }}>Approve</Button>
        <Button color="secondary" aria-label={`Reject ${row.fullName || 'applicant'}`} isDisabled={busy} onClick={() => { setDecision({ request: row, decision: 'rejected' }); setReason(''); setError('') }}>Reject</Button>
      </div>}
      {['rejected', 'withdrawn'].includes(row.status) && !row.history.some(item => item.decision === 'student_setup_allowed') && <Button color="secondary" isDisabled={busy} onClick={() => { setDecision({ request: row, decision: 'student_setup' }); setReason(''); setError('') }}>Allow student setup</Button>}
      {decision?.request.id === row.id && <form onSubmit={confirm} aria-label="Confirm instructor decision" className="tw:border-t tw:pt-4 tw:flex tw:flex-col tw:gap-4">
        <p className="tw:text-sm tw:mb-0">{decision.decision === 'approved' ? 'Approve instructor access for this account? Personal work will be retained; existing student memberships must be resolved first.' : decision.decision === 'student_setup' ? 'Allow this applicant to complete student setup instead? Instructor access will remain unavailable and decision history will be retained.' : 'Reject this request? The applicant will see your reason privately.'}</p>
        {decision.decision !== 'approved' && <><label htmlFor={`reject-${row.id}`} className="tw:text-sm tw:font-semibold">{decision.decision === 'student_setup' ? 'Resolution reason' : 'Rejection reason'}</label><UiTextarea id={`reject-${row.id}`} className="" required minLength={3} maxLength={1000} value={reason} disabled={busy} onChange={e => setReason(e.target.value)} /></>}
        <div className="tw:flex tw:flex-wrap tw:gap-2"><Button type="submit" isLoading={busy} isDisabled={busy}>{decision.decision === 'approved' ? 'Confirm approval' : decision.decision === 'student_setup' ? 'Confirm student setup' : 'Confirm rejection'}</Button><Button color="secondary" isDisabled={busy} onClick={() => setDecision(null)}>Cancel</Button></div>
      </form>}
    </article>)}
  </section>
}
