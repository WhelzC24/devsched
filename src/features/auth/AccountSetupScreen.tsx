import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'
import { Button } from '../../components/base/buttons/button'
import { completeStudentSetup, submitInstructorRequest, requestError } from './accountAdmission'
import InstructorRequestStatus from './InstructorRequestStatus'
import { studentIdValidationError } from './onboarding'
import { readPendingSignup, savePendingSignup, readSetupIntent, saveSetupIntent } from './authView'

export default function AccountSetupScreen({ inline = false }: { inline?: boolean }) {
  const { user } = useAuth()
  return <AccountSetupContent key={user?.id || 'signed-out'} inline={inline} />
}

function AccountSetupContent({ inline }: { inline: boolean }) {
  const { user, loading, admission, admissionLoading, admissionError, admissionOffline, refreshAdmission, logout } = useAuth()
  const [kind, setKind] = useState<'student' | 'instructor'>(() => {
    const pending = readPendingSignup()
    return (pending?.email === user?.email && pending?.accountType === 'instructor') || readSetupIntent() === 'instructor' ? 'instructor' : 'student'
  })
  const [fullName, setFullName] = useState(user?.full_name || '')
  const [department, setDepartment] = useState('')
  const [studentId, setStudentId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (loading) return <p role="status" className="p-4">Loading account...</p>
  if (!user) return <Navigate to="/auth?view=signin" replace />
  const request = admission?.request
  const isActive = admission?.state === 'active'
  const rolePending = request?.status === 'approved' && user.role !== 'instructor' && user.role !== 'admin'
  const canRequest = user.role === 'student' || !isActive
  const showForm = Boolean(admission && canRequest && request?.status !== 'pending' && request?.status !== 'approved')
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setError('')
    if (kind === 'student' && !isActive && !request) {
      const validation = studentIdValidationError(studentId)
      if (validation) { setError(validation); return }
    }
    setBusy(true)
    try {
      if (kind === 'instructor' || isActive || request) await submitInstructorRequest(fullName, department)
      else await completeStudentSetup(studentId)
      savePendingSignup(null)
      saveSetupIntent(null)
      await refreshAdmission()
      window.dispatchEvent(new Event('devsched-profile-updated'))
    } catch (failure) { setError(requestError(failure)) }
    finally { setBusy(false) }
  }
  const content = <section className="border rounded-4 p-4 d-flex flex-column gap-4" aria-label="Account setup and status" style={{ background: 'var(--color-surface)', color: 'var(--color-deep-100)', overflowWrap: 'anywhere' }}>
    <div><p className="small text-uppercase mb-2">DevSched account</p><h1 className="h4 mb-2">{isActive ? 'Instructor access' : 'Set up your account'}</h1><p className="small mb-0">{user.email}</p></div>
    {admissionLoading && <p role="status" className="mb-0">Checking account status...</p>}
    {rolePending && <p role="status">Updating your approved instructor access. Check status again if this takes a moment.</p>}
    {(admissionError || !admission || (isActive && !user.role)) && !admissionLoading && <p role="alert">{admissionError || 'Account profile is unavailable. Check again online before entering a portal.'}</p>}
    {admissionOffline && <p role="status">Showing last-known account status. Requests and decisions require an internet connection.</p>}
    {request && <InstructorRequestStatus request={request} refresh={refreshAdmission} busy={admissionLoading || busy} />}
    {isActive && !canRequest && <p className="mb-0">Your instructor or administrator account is active.</p>}
    {showForm && <form className="d-flex flex-column gap-3" onSubmit={submit}>
      {!isActive && !request && <fieldset><legend className="small fw-semibold">Account type</legend><div className="d-flex flex-wrap gap-4">
        {(['student', 'instructor'] as const).map(type => <label key={type} className="d-flex align-items-center gap-2"><input type="radio" name="account-type" value={type} checked={kind === type} disabled={busy} onChange={() => setKind(type)} />{type === 'student' ? 'Student' : 'Instructor'}</label>)}
      </div></fieldset>}
      {kind === 'instructor' || isActive || request ? <>
        <p className="small mb-0">A confirmed @bisu.edu.ph email and administrator approval are required. Choosing Instructor does not grant access. {isActive && 'Your student access stays available while the request is pending.'}</p>
        <label className="small fw-semibold" htmlFor="instructor-full-name">Full name</label><input className="form-control" id="instructor-full-name" value={fullName} maxLength={150} minLength={2} required disabled={busy} onChange={e => setFullName(e.target.value)} />
        <label className="small fw-semibold" htmlFor="instructor-department">Department</label><input className="form-control" id="instructor-department" value={department} maxLength={150} minLength={2} required disabled={busy} onChange={e => setDepartment(e.target.value)} />
      </> : <>
        <label htmlFor="setup-student-id" className="small fw-semibold">Student ID</label><input id="setup-student-id" className="form-control" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required disabled={busy} value={studentId} onChange={e => setStudentId(e.target.value.replace(/\D/g, '').slice(0, 6))} />
        <p className="small mb-0">Enter your official six-digit BISU student identification number.</p>
      </>}
      {error && <p role="alert" className="mb-0">{error}</p>}
      <Button type="submit" isDisabled={busy || admissionLoading || admissionOffline} isLoading={busy}>{kind === 'instructor' || isActive || request ? 'Submit instructor request' : 'Complete student setup'}</Button>
    </form>}
    <div className="d-flex flex-wrap align-items-center gap-3">
      {!request && <Button color="secondary" isDisabled={admissionLoading || busy} onClick={() => void refreshAdmission()}>Check status</Button>}
      {isActive && !rolePending && user.role && <Link to="/" style={{ color: 'var(--color-deep-100)' }}>Back to portal</Link>}
      {!inline && <Button color="secondary" isDisabled={busy} onClick={() => void logout().catch(() => setError('Sign out failed. Try again.'))}>Sign out</Button>}
    </div>
    {!showForm && error && <p role="alert">{error}</p>}
  </section>
  return inline ? content : <main className="min-vh-100 p-3 p-sm-4 d-flex justify-content-center align-items-start" style={{ background: 'var(--color-canvas)' }}><div style={{ width: '100%', maxWidth: '40rem' }}>{content}</div></main>
}
