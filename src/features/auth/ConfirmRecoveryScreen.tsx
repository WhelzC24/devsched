import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import useAuth from '../../hooks/useAuth'
import { Button } from '@/components/base/buttons/button'
import { authPageStyles } from './authStyles'

/** Consume the single-use email credential without the requester's PKCE state. */
export default function ConfirmRecoveryScreen() {
  const location = useLocation()
  const navigate = useNavigate()
  const { loading } = useAuth()
  const [token] = useState(() => {
    const params = new URLSearchParams(location.hash.slice(1))
    return params.get('type') === 'recovery' ? params.get('token_hash') : null
  })
  const [error, setError] = useState(token ? '' : 'This reset link is unavailable. Request a new link.')
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)

  useEffect(() => {
    // Keep the credential out of subsequent route history and referrers.
    navigate('/auth/confirm-recovery', { replace: true })
  }, [navigate])

  async function confirm() {
    if (!token || inFlight.current || loading) return
    inFlight.current = true
    setBusy(true)
    setError('')
    try {
      const { data, error: failure } = await supabase.auth.verifyOtp({ token_hash: token, type: 'recovery' })
      if (failure || !data.session?.user) throw failure ?? new Error('No recovery session')
      navigate('/auth/reset-password', { replace: true })
    } catch {
      setError('This reset link could not be verified. It may have expired or already been used. Check your connection or request a new link.')
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return <main className="auth-bg d-flex align-items-center justify-content-center p-3" style={{ minHeight: '100dvh' }}>
    <style>{authPageStyles}</style>
    <section className="auth-mode-card auth-recovery-card card-surface rounded-4 border p-4 w-100" style={{ maxWidth: 420 }} aria-labelledby="confirm-recovery-title">
      <h1 id="confirm-recovery-title" className="fs-4">Reset your password</h1>
      <p>Continue to verify your email link and choose a new password.</p>
      {error && <p role="alert">{error}</p>}
      {token && <Button isDisabled={busy || loading} isLoading={busy} onClick={() => void confirm()}>Continue to reset password</Button>}
      <Link className="d-block mt-3" to="/auth/forgot-password">Request a new reset link</Link>
    </section>
  </main>
}
