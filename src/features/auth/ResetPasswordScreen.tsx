import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'
import { supabase } from '../../lib/supabase'
import { Button } from '@/components/base/buttons/button'
import { InputBase } from '@/components/base/input/input'
import { authErrorMessage } from './authErrors'
import { authPageStyles } from './authStyles'

function ResetPasswordForm({ accountId: recoveryAccountId }: { accountId: string | null }) {
  const navigate = useNavigate()
  const [stage, setStage] = useState<'checking' | 'ready' | 'invalid' | 'updated'>(recoveryAccountId ? 'checking' : 'invalid')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const requestInFlight = useRef(false)
  const currentAccount = useRef(recoveryAccountId)
  const passwordInput = useRef<HTMLInputElement>(null)
  const confirmInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let active = true
    currentAccount.current = recoveryAccountId
    if (recoveryAccountId) void supabase.auth.getUser().then(({ data, error: failure }) => {
      if (!active) return
      if (failure) setError(authErrorMessage(failure, navigator.onLine))
      setStage(!failure && data.user?.id === recoveryAccountId ? 'ready' : 'invalid')
    }).catch(failure => { if (active) { setStage('invalid'); setError(authErrorMessage(failure, navigator.onLine)) } })
    return () => { active = false; currentAccount.current = null }
  }, [recoveryAccountId])

  async function signOut(passwordUpdated = false) {
    const { error: failure } = await supabase.auth.signOut({ scope: 'local' })
    if (failure) throw failure
    navigate(passwordUpdated ? '/auth?view=signin&notice=password-updated' : '/auth?view=signin', { replace: true })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (requestInFlight.current || stage !== 'ready' || !recoveryAccountId) return
    setError('')
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      passwordInput.current?.focus()
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      confirmInput.current?.focus()
      return
    }
    const accountId = recoveryAccountId
    requestInFlight.current = true
    setBusy(true)
    try {
      const { data, error: identityError } = await supabase.auth.getUser()
      if (identityError || data.user?.id !== accountId || currentAccount.current !== accountId) {
        setStage('invalid')
        return
      }
      const { error: failure } = await supabase.auth.updateUser({ password })
      if (currentAccount.current !== accountId) return
      if (failure) throw failure
      setPassword('')
      setConfirm('')
      setStage('updated')
      if (currentAccount.current === accountId) {
        try { await signOut(true) } catch { setError('Your password was updated, but this device could not sign out. Retry sign out to finish.') }
      }
    } catch (failure) {
      if (currentAccount.current === accountId) setError(authErrorMessage(failure, navigator.onLine))
    } finally {
      requestInFlight.current = false
      setBusy(false)
    }
  }

  async function retrySignOut() {
    if (requestInFlight.current) return
    requestInFlight.current = true
    setBusy(true)
    try { await signOut(stage === 'updated') } catch { setError(stage === 'updated' ? 'Your password was updated. Sign out could not finish; please try again.' : 'Sign out could not finish. Check your connection and try again.') }
    finally { requestInFlight.current = false; setBusy(false) }
  }

  return <main data-ds-ui="" className="auth-page tw:flex tw:items-center tw:justify-center tw:p-4" style={{ minHeight: '100dvh' }}>
    <style>{authPageStyles}</style>
    <section className="auth-mode-card auth-recovery-card tw:bg-card tw:rounded-xl tw:border tw:p-6 tw:w-full" style={{ maxWidth: 420 }} aria-labelledby="reset-password-title">
      <h1 id="reset-password-title" className="tw:text-2xl">Choose a new password</h1>
      {stage === 'checking' && <p role="status">Checking your reset link...</p>}
      {stage === 'invalid' && <div><p role="alert">{error || 'This reset link is unavailable or has expired. Open the link in the browser where you requested it, or request a new link.'}</p><Link to="/auth/forgot-password">Request a new reset link</Link></div>}
      {stage === 'ready' && <form onSubmit={submit} className="tw:flex tw:flex-col tw:gap-4">
        <div><label htmlFor="reset-password">New password</label><InputBase ref={passwordInput} id="reset-password" name="new-password" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} required aria-describedby="reset-password-help" /></div>
        <p id="reset-password-help" className="tw:text-sm tw:mb-0">Use at least 6 characters. A longer, unique password is better.</p>
        <div><label htmlFor="reset-confirm-password">Confirm new password</label><InputBase ref={confirmInput} id="reset-confirm-password" name="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} required /></div>
        {error && <p role="alert">{error}</p>}
        <Button type="submit" isDisabled={busy} isLoading={busy}>Update password</Button>
      </form>}
      {stage === 'updated' && <div><p role="status">Your password was updated.</p>{error && <p role="alert">{error}</p>}<Button isDisabled={busy} onClick={() => void retrySignOut()}>Retry sign out</Button></div>}
      {recoveryAccountId ? <Button className="tw:mt-4" isDisabled={busy} onClick={() => void retrySignOut()}>Sign out and return</Button> : <Link className="tw:inline-block tw:mt-4" to="/auth?view=signin">Back to sign in</Link>}
    </section>
  </main>
}

export default function ResetPasswordScreen() {
  const { recoveryAccountId } = useAuth()
  return <ResetPasswordForm key={recoveryAccountId ?? 'unavailable'} accountId={recoveryAccountId} />
}
