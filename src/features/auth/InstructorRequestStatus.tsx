import { useState } from 'react'
import { Button } from '../../components/base/buttons/button'
import { requestError, withdrawInstructorRequest, type InstructorRequestSummary } from './accountAdmission'

export default function InstructorRequestStatus({ request, refresh, busy = false }: { request: InstructorRequestSummary; refresh: () => Promise<void>; busy?: boolean }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  return <section aria-label="Instructor request status" className="tw:flex tw:flex-col tw:gap-4">
    <h2 className="tw:text-lg tw:font-semibold tw:mb-0">Instructor request: {request.status}</h2>
    <p className="tw:text-sm tw:mb-0">Submitted {new Date(request.submittedAt).toLocaleString()}. {request.status === 'pending' ? 'An administrator will review your institutional account. You can leave and check again later.' : 'Your account and personal work are retained.'}</p>
    {request.reason && <p className="tw:border tw:rounded-lg tw:p-4 tw:mb-0" style={{ overflowWrap: 'anywhere' }}><strong>Review reason: </strong>{request.reason}</p>}
    {error && <p role="alert">{error}</p>}
    <div className="tw:flex tw:flex-wrap tw:gap-2">
      <Button isDisabled={saving || busy} onClick={() => void refresh()}>Check status</Button>
      {request.status === 'pending' && <Button color="secondary" isDisabled={saving || busy} onClick={() => setConfirm(true)}>Withdraw request</Button>}
    </div>
    {confirm && <div className="tw:border tw:rounded-lg tw:p-4" role="group" aria-label="Confirm withdrawal">
      <p>Withdraw this request? Changing to a student account afterward still requires administrator help.</p>
      <div className="tw:flex tw:flex-wrap tw:gap-2">
        <Button isLoading={saving} isDisabled={saving || busy} onClick={async () => {
          setSaving(true); setError('')
          try { await withdrawInstructorRequest(request.id, request.version); await refresh(); setConfirm(false) }
          catch (failure) { setError(requestError(failure)) }
          finally { setSaving(false) }
        }}>Confirm withdrawal</Button>
        <Button color="secondary" isDisabled={saving} onClick={() => setConfirm(false)}>Keep request</Button>
      </div>
    </div>}
  </section>
}
