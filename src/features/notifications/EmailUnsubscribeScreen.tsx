import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'

/** Public confirmation; GET and email scanners must never change preferences. */
export default function EmailUnsubscribeScreen() {
  const location = useLocation()
  const navigate = useNavigate()
  const [token] = useState(() => new URLSearchParams(location.hash.slice(1)).get('token') ?? '')
  const valid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState(valid ? '' : 'This unsubscribe link is unavailable. Open the link from your notification email again.')
  const inFlight = useRef(false)

  useEffect(() => { navigate('/email-unsubscribe', { replace: true }) }, [navigate])

  async function unsubscribe() {
    if (!valid || inFlight.current || done) return
    inFlight.current = true
    setBusy(true)
    setError('')
    try {
      const result = await supabase.rpc('unsubscribe_notification_email', { p_token: token })
      if (result.error) throw result.error
      setDone(true)
    } catch { setError('Unable to save. Check your connection and try again.') }
    finally { inFlight.current = false; setBusy(false) }
  }

  return <main className="d-flex align-items-center justify-content-center p-3" style={{ minHeight: '100dvh', background: 'var(--color-canvas)', color: 'var(--color-deep-100)' }}>
    <section className="rounded-4 border p-4 w-100" style={{ maxWidth: 460, background: 'var(--color-surface)' }} aria-labelledby="email-unsubscribe-title">
      <h1 id="email-unsubscribe-title" className="fs-4">DevSched notification email</h1>
      {done ? <p role="status">Request received. If this link is active, notification email is now disabled.</p> : <>
        <p>Unsubscribe from notification email? In-app alerts, push notifications and account security email will continue.</p>
        {error && <p role="alert">{error}</p>}
        {valid && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void unsubscribe()}>{busy ? 'Saving...' : 'Unsubscribe'}</button>}
      </>}
      <Link className="d-block mt-3" to="/preferences">Manage preferences in DevSched</Link>
    </section>
  </main>
}
