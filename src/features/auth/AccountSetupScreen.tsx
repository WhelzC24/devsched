import { InputBase } from '@/components/base/input/input'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'
import { Button } from '../../components/base/buttons/button'
import { completeStudentSetup, submitInstructorRequest, requestError } from './accountAdmission'
import InstructorRequestStatus from './InstructorRequestStatus'
import { studentIdValidationError } from './onboarding'
import { readPendingSignup, savePendingSignup, readSetupIntent, saveSetupIntent } from './authView'
import { postAuthDestination } from './courseJoinIntent'

export default function AccountSetupScreen({ inline = false }: { inline?: boolean }) {
  const { user } = useAuth()
  return <AccountSetupContent key={user?.id || 'signed-out'} inline={inline} />
}

function AccountSetupContent({ inline }: { inline: boolean }) {
  const navigate = useNavigate()
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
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
  const [applying, setApplying] = useState(false)
  if (loading) return <p role="status" className="tw:p-6">Loading account...</p>
  if (!user) return <Navigate to="/auth?view=signin" replace />
  const request = admission?.request
  const isActive = admission?.state === 'active'
  const rolePending = request?.status === 'approved' && user.role !== 'instructor' && user.role !== 'admin'
  const canRequest = user.role === 'student' || !isActive
  const showForm = Boolean(admission && canRequest && (!isActive || applying || request) && request?.status !== 'pending' && request?.status !== 'approved')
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
      if (!alive.current) return
      savePendingSignup(null)
      saveSetupIntent(null)
      await refreshAdmission()
      if (!alive.current) return
      window.dispatchEvent(new Event('devsched-profile-updated'))
      if (kind === 'student' && !isActive && !request && postAuthDestination() !== '/') navigate(postAuthDestination(), { replace: true })
    } catch (failure) { setError(requestError(failure)) }
    finally { setBusy(false) }
  }
  const StatusHeading = inline ? 'h2' : 'h1'
  const content = <section data-ds-ui="" className="tw:border tw:rounded-xl tw:p-6 tw:flex tw:flex-col tw:gap-6" aria-label="Account setup and status" style={{ background: 'var(--card)', color: 'var(--foreground)', overflowWrap: 'anywhere' }}>
    <div><p className="tw:text-sm tw:uppercase tw:mb-2">DevSched account</p><StatusHeading className={inline ? "tw:text-base tw:font-semibold tw:mb-2" : "tw:text-2xl tw:font-semibold tw:mb-2"}>{isActive && !applying && !request ? 'Account status' : isActive ? 'Instructor access' : 'Set up your account'}</StatusHeading><p className="tw:text-sm tw:mb-0">{user.email}</p></div>
    {admissionLoading && <p role="status" className="tw:mb-0">Checking account status...</p>}
    {rolePending && <p role="status">Updating your approved instructor access. Check status again if this takes a moment.</p>}
    {(admissionError || !admission || (isActive && !user.role)) && !admissionLoading && <p role="alert">{admissionError || 'Account profile is unavailable. Check again online before entering a portal.'}</p>}
    {admissionOffline && <p role="status">Showing last-known account status. Requests and decisions require an internet connection.</p>}
    {request && <InstructorRequestStatus request={request} refresh={refreshAdmission} busy={admissionLoading || busy} />}
    {isActive && !canRequest && <p className="tw:mb-0">Your instructor or administrator account is active.</p>}
    {isActive && user.role === 'student' && !request && !applying && <Button color="secondary" onClick={() => { setKind('instructor'); setApplying(true) }}>Request instructor access</Button>}
    {showForm && <form className="tw:flex tw:flex-col tw:gap-4" onSubmit={submit}>
      {!isActive && !request && <fieldset><legend className="tw:text-sm tw:font-semibold">Account type</legend><div className="tw:flex tw:flex-wrap tw:gap-6">
        {(['student', 'instructor'] as const).map(type => <label key={type} className="tw:flex tw:items-center tw:gap-2"><input className="ds-native-check" type="radio" name="account-type" value={type} checked={kind === type} disabled={busy} onChange={() => setKind(type)} />{type === 'student' ? 'Student' : 'Instructor'}</label>)}
      </div></fieldset>}
      {kind === 'instructor' || isActive || request ? <>
        <p className="tw:text-sm tw:mb-0">A confirmed @bisu.edu.ph email and administrator approval are required. Choosing Instructor does not grant access. {isActive && 'Your student access stays available while the request is pending.'}</p>
        <label className="tw:text-sm tw:font-semibold" htmlFor="instructor-full-name">Full name</label><InputBase id="instructor-full-name" value={fullName} maxLength={150} minLength={2} required disabled={busy} onChange={e => setFullName(e.target.value)} />
        <label className="tw:text-sm tw:font-semibold" htmlFor="instructor-department">Department</label><InputBase id="instructor-department" value={department} maxLength={150} minLength={2} required disabled={busy} onChange={e => setDepartment(e.target.value)} />
      </> : <>
        <label htmlFor="setup-student-id" className="tw:text-sm tw:font-semibold">Student ID</label><InputBase id="setup-student-id" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required disabled={busy} value={studentId} onChange={e => setStudentId(e.target.value.replace(/\D/g, '').slice(0, 6))} />
        <p className="tw:text-sm tw:mb-0">Enter your official six-digit BISU student identification number.</p>
      </>}
      {error && <p role="alert" className="tw:mb-0">{error}</p>}
      <Button type="submit" isDisabled={busy || admissionLoading || admissionOffline} isLoading={busy}>{kind === 'instructor' || isActive || request ? 'Submit instructor request' : 'Complete student setup'}</Button>
    </form>}
    <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-4">
      {!request && <Button color="secondary" isDisabled={admissionLoading || busy} onClick={() => void refreshAdmission()}>Check status</Button>}
      {isActive && !rolePending && user.role && <Link to="/" style={{ color: 'var(--foreground)' }}>Back to portal</Link>}
      {!inline && <Button color="secondary" isDisabled={busy} onClick={() => void logout().catch(() => setError('Sign out failed. Try again.'))}>Sign out</Button>}
    </div>
    {!showForm && error && <p role="alert">{error}</p>}
  </section>
  return inline ? content : <main data-ds-ui="" className="tw:min-h-dvh tw:p-4 tw:sm:p-6 tw:flex tw:justify-center tw:items-start" style={{ background: 'var(--background)' }}><div style={{ width: '100%', maxWidth: '40rem' }}>{content}</div></main>
}
