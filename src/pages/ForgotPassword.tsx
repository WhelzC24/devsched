import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AuthLoading from '../components/AuthLoading'
import DevSchedIcon from '../components/DevSchedIcon'
import { Button } from '@/components/base/buttons/button'
import { InputBase } from '@/components/base/input/input'
import { Pill } from '@/components/base/badges/pill'
import { Mail, ArrowRight } from 'lucide-react'
import { authErrorMessage } from '../features/auth/authErrors'

const authCardStyle: React.CSSProperties = {
  borderColor: 'var(--color-border-cream)',
  backgroundColor: 'var(--color-surface)',
  padding: '2rem',
}

const fieldLabelStyle: React.CSSProperties = { fontSize: '0.6875rem', letterSpacing: '0.05em', color: 'var(--color-deep-400)' }

export default function ForgotPassword() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const requestInFlight = useRef(false)

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault()
    if (requestInFlight.current) return
    setError('')
    setLoading(true)
    requestInFlight.current = true
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth`,
      })
      if (resetError) throw resetError
      setSent(true)
    } catch (failure) {
      setError(authErrorMessage(failure, navigator.onLine))
    } finally {
      requestInFlight.current = false
      setLoading(false)
    }
  }

  return (
    <>
      <style>{`
        @keyframes authFadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .auth-form-card {
          animation: authFadeIn 0.4s cubic-bezier(0.2, 0, 0, 1) forwards;
          opacity: 0;
        }
      `}</style>

    <div className="auth-bg d-flex align-items-stretch" style={{ minHeight: '100vh' }}>
      <div className="d-flex w-100" style={{ minHeight: '100vh' }}>

        {/* Left: Hero section */}
        <div className="d-none d-lg-flex flex-column justify-content-center position-relative" style={{ width: '55%', paddingLeft: '4rem', paddingRight: '4rem' }}>
          <div className="position-relative" style={{ zIndex: 10 }}>
            {/* Logo */}
            <div className="d-flex align-items-center gap-3 mb-5">
              <DevSchedIcon size={48} variant="primary" />
              <div>
                <div className="fs-4 fw-bold" style={{ color: 'var(--color-deep-50)', letterSpacing: 'var(--tracking-display)', fontFamily: 'var(--font-display)' }}>
                  DevSched
                </div>
                <Pill color="coral" size="sm" uppercase className="mt-1">BISU Calape Campus</Pill>
              </div>
            </div>

            {/* Headline */}
            <h1 className="mb-5" style={{ fontFamily: 'var(--font-display)', fontSize: '3.25rem', fontWeight: 700, lineHeight: 1.1, color: 'var(--color-deep-50)' }}>
              Plan smarter.<br />Deliver on time.
            </h1>

            <p className="mb-0" style={{ color: 'var(--color-deep-300)', maxWidth: '28rem', lineHeight: 1.625 }}>
              Scheduling, task tracking, and project collaboration in one place.
            </p>
          </div>
        </div>

        {/* Right: Forgot password form */}
        <div className="d-flex align-items-center justify-content-center position-relative flex-grow-1 px-4" style={{ paddingTop: '3rem', paddingBottom: '3rem' }}>
          <div className="auth-form-card position-relative w-100" style={{ maxWidth: '400px', zIndex: 10 }}>
            {/* Mobile logo */}
            <div className="d-flex d-lg-none align-items-center justify-content-center gap-3 mb-4">
              <DevSchedIcon size={40} variant="primary" />
              <div className="fs-5 fw-bold" style={{ color: 'var(--color-deep-50)', letterSpacing: 'var(--tracking-display)', fontFamily: 'var(--font-display)' }}>
                DevSched
              </div>
            </div>

            <div className="rounded-4 border shadow-lg" style={authCardStyle}>
              {!sent && (
                <Button
                  type="button"
                  color="ghost"
                  size="sm"
                  className="mb-4"
                  style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}
                  iconLeading={<ArrowRight size={14} style={{ transform: 'rotate(180deg)' }} />}
                  onClick={() => navigate('/auth?view=signin')}
                >
                  Back to Sign In
                </Button>
              )}

              {!sent && (
                <>
                  {/* Header */}
                  <div className="mb-4 text-center text-lg-start">
                    <h2 className="fs-4 fw-bold mb-2" style={{ color: 'var(--color-deep-50)', fontFamily: 'var(--font-display)' }}>Reset password</h2>
                    <p className="small mb-0" style={{ color: 'var(--color-deep-300)' }}>We'll send you a reset link</p>
                  </div>

                  <form onSubmit={handleResetPassword} className="d-flex flex-column gap-4">
                    <div>
                      <label htmlFor="forgot-password-email-input" className="d-block text-uppercase fw-semibold mb-2" style={fieldLabelStyle}>
                        Email
                      </label>
                      <InputBase
                        id="forgot-password-email-input"
                        icon={Mail}
                        type="email"
                        name="email"
                        autoComplete="username"
                        spellCheck={false}
                        placeholder="you@bisu.edu.ph"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>

                    {error && (
                      <div role="alert" className="rounded-4 border border-danger-subtle bg-danger-subtle px-3 py-2 text-danger" style={{ fontSize: '0.75rem' }}>
                        {error}
                      </div>
                    )}

                    <Button
                      type="submit"
                      color="primary"
                      size="lg"
                      isLoading={loading}
                      isDisabled={loading}
                      iconLeading={Mail}
                      className="w-100"
                    >
                      {loading ? 'Sending...' : 'Send Reset Link'}
                    </Button>
                  </form>
                </>
              )}

              {/* Reset sent confirmation */}
              {sent && (
                <div className="text-center py-4">
                  <div className="d-flex align-items-center justify-content-center rounded-4 bg-success-subtle mx-auto mb-4" style={{ width: '4rem', height: '4rem' }}>
                    <Mail size={32} className="text-success" />
                  </div>
                  <h3 className="fw-semibold mb-2" style={{ color: 'var(--color-deep-50)', fontFamily: 'var(--font-display)' }}>Check your inbox</h3>
                  <p className="mb-4" style={{ fontSize: '0.75rem', color: 'var(--color-deep-300)', lineHeight: 1.625 }}>
                    We sent a password reset link to<br />
                    <span className="fw-medium" style={{ color: 'var(--color-deep-100)' }}>{email}</span>
                  </p>
                  <Button
                    type="button"
                    color="ghost"
                    size="sm"
                    style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}
                    iconLeading={<ArrowRight size={14} style={{ transform: 'rotate(180deg)' }} />}
                    onClick={() => navigate('/auth?view=signin')}
                  >
                    Back to Sign In
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>

    {loading && <AuthLoading />}
    </>
  )
}
