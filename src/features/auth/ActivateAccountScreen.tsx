import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'
import useOnlineStatus from '../../hooks/useOnlineStatus'
import { supabase } from '../../lib/supabase'
import { Button } from '../../components/base/buttons/button'
import { Input } from '../../components/base/input/input'
import { authPageStyles } from './authStyles'

export default function ActivateAccountScreen() {
  const { user } = useAuth()
  return <ActivateAccountForm key={user?.id ?? 'signed-out'} />
}
function ActivateAccountForm() {
  const { user, loading, admission, admissionLoading, refreshAdmission, logout } = useAuth()
  const navigate = useNavigate(), location = useLocation()
  const requestedCourse = new URLSearchParams(location.search).get('course')
  const continuation = requestedCourse && /^[a-f0-9-]{36}$/i.test(requestedCourse) ? `?course=${requestedCourse}` : ''
  const online = useOnlineStatus()
  const [token, setToken] = useState(() => {
    const params = new URLSearchParams(location.hash.slice(1) || location.search)
    if (params.get('type') !== 'invite') return null
    const hash = params.get('token_hash')
    if (hash) return hash
    const access_token = params.get('access_token'), refresh_token = params.get('refresh_token')
    return access_token && refresh_token ? { access_token, refresh_token } : null
  })
  const [password, setPassword] = useState(''), [confirm, setConfirm] = useState('')
  const [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const [passwordSaved, setPasswordSaved] = useState(false)
  const inFlight = useRef(false), mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => { if (token) navigate(`/auth/activate${continuation}`, { replace: true }) }, [token, continuation, navigate])
  async function verify() {
    if (!token || !online || inFlight.current) return
    inFlight.current = true; setBusy(true); setError('')
    try {
      if (typeof token !== 'string') {
        const identity = await supabase.auth.getUser(token.access_token)
        if (identity.error || !identity.data.user) throw new Error('This activation session could not be verified. Use account recovery or ask your instructor for help.')
        if (!mounted.current) return
      }
      const { data, error: failure } = typeof token === 'string'
        ? await supabase.auth.verifyOtp({ token_hash: token, type: 'invite' })
        : await supabase.auth.setSession(token)
      if (failure || !data.session?.user) throw new Error('This activation link is expired or unavailable. Ask your instructor for help, or use account recovery.')
      if (mounted.current) { setToken(null); await refreshAdmission() }
    } catch (failure) { if (mounted.current) setError(failure instanceof Error ? failure.message : 'Activation failed.') }
    finally { inFlight.current = false; if (mounted.current) setBusy(false) }
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!user || !online || inFlight.current) return
    setError('')
    if (!passwordSaved && password.length < 6) { setError('Use at least 6 characters.'); return }
    if (!passwordSaved && password !== confirm) { setError('Passwords do not match.'); return }
    inFlight.current = true; setBusy(true)
    const id = user.id
    try {
      const { data, error: failure } = await supabase.auth.getUser()
      if (!mounted.current) return
      if (failure || data.user?.id !== id) throw new Error('Your account changed. Open your activation link again.')
      if (!passwordSaved) {
        const started = await supabase.rpc('begin_course_password_setup')
        if (started.error) throw new Error('Password setup is unavailable. Check your connection and try again.')
        if (!mounted.current) return
        if (started.data === true) {
          const result = await supabase.auth.updateUser({ password })
          if (result.error) throw new Error('Your password could not be saved. Check your connection and try again.')
          if (!mounted.current) return
          setPasswordSaved(true); setPassword(''); setConfirm('')
        }
      }
      const finished = await supabase.rpc('complete_course_password_setup')
      if (finished.error) throw new Error('Activation confirmation failed. If your password was saved, use Finish activation to retry.')
      if (!mounted.current) return
      await refreshAdmission()
      if (mounted.current) { window.dispatchEvent(new Event('devsched-profile-updated')); navigate(continuation ? `/auth/join-course${continuation}` : '/account-status', { replace: true }) }
    } catch (failure) { if (mounted.current) setError(failure instanceof Error ? failure.message : 'Activation failed.') }
    finally { inFlight.current = false; if (mounted.current) setBusy(false) }
  }
  if (!token && !loading && user && !admissionLoading && admission && !admission.requiresPassword) return <Navigate to={continuation ? `/auth/join-course${continuation}` : '/account-status'} replace />
  return <main data-ds-ui="" className="auth-page tw:min-h-dvh tw:flex tw:items-center tw:justify-center tw:p-4">
    <style>{authPageStyles}</style>
    <section className="auth-mode-card tw:w-full tw:max-w-md tw:rounded-xl tw:border tw:bg-card tw:p-6 tw:space-y-4" aria-labelledby="activate-title">
      <h1 id="activate-title" className="tw:text-2xl tw:font-semibold">Activate your DevSched account</h1>
      <p>Your instructor approved your BISU email. Choose your own password before continuing.</p>
      {(loading || (user && admissionLoading)) && <p role="status">Checking your activation...</p>}
      {token ? <Button isDisabled={!online || busy || loading} isLoading={busy} onClick={() => void verify()}>Verify activation link</Button>
        : user && !loading && admission?.requiresPassword ? <form onSubmit={event => void submit(event)} className="tw:space-y-4">
          {!passwordSaved && <><Input label="New password" aria-label="New password" type="password" autoComplete="new-password" required minLength={6} value={password} disabled={!online || busy} onChange={e => setPassword(e.target.value)} />
          <Input label="Confirm password" aria-label="Confirm password" type="password" autoComplete="new-password" required value={confirm} disabled={!online || busy} onChange={e => setConfirm(e.target.value)} />
          <p className="tw:text-sm tw:text-muted-foreground">Use at least 6 characters. A long, unique password is better.</p></>}
          {passwordSaved && <p>Your password was saved. Finish activation to continue.</p>}
          <Button type="submit" color="primary" isDisabled={!online || busy || admissionLoading} isLoading={busy}>{passwordSaved ? 'Finish activation' : 'Activate account'}</Button>
        </form> : !loading && !user ? <p>Open the activation link sent to your BISU inbox. If you already have an account, sign in normally.</p> : null}
      {!online && <p role="status">Connect to activate your account.</p>}
      {error && <p role="alert">{error}</p>}
      <Link className="tw:block" to="/auth?view=signin">Back to sign in</Link>
      <Link className="tw:block" to="/auth/forgot-password">Account recovery</Link>
      {user && <Button color="secondary" isDisabled={busy} onClick={() => void logout().catch(() => setError('Sign out failed. Please try again.'))}>Sign out</Button>}
    </section>
  </main>
}
