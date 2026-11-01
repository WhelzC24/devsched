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
import { authPageStyles } from '../features/auth/authStyles'

const authCardStyle: React.CSSProperties = {
  borderColor: 'var(--border)',
  backgroundColor: 'var(--card)',
  padding: '2rem',
}

const fieldLabelStyle: React.CSSProperties = { fontSize: '0.6875rem', letterSpacing: '0.05em', color: 'var(--muted-foreground)' }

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
      <style>{authPageStyles}</style>

    <main data-ds-ui="" className="auth-page tw:flex tw:items-stretch" style={{ minHeight: '100vh' }}>
      <div className="tw:flex tw:w-full" style={{ minHeight: '100vh' }}>

        {/* Left: Hero section */}
        <div className="auth-signin-hero">
          <div className="tw:relative" style={{ zIndex: 10 }}>
            {/* Logo */}
            <div className="tw:flex tw:items-center tw:gap-4 tw:mb-12">
              <DevSchedIcon size={48} variant="primary" />
              <div>
                <div className="tw:text-2xl tw:font-semibold" style={{ color: 'var(--foreground)', letterSpacing: '-0.025em', fontFamily: 'var(--tw-font-sans)' }}>
                  DevSched
                </div>
                <Pill color="coral" size="sm" uppercase className="tw:mt-1">BISU Calape Campus</Pill>
              </div>
            </div>

            {/* Headline */}
            <h1 className="tw:mb-12" style={{ fontFamily: 'var(--tw-font-sans)', fontSize: '3.25rem', fontWeight: 700, lineHeight: 1.1, color: 'var(--foreground)' }}>
              Plan smarter.<br />Deliver on time.
            </h1>

            <p className="tw:mb-0" style={{ color: 'var(--muted-foreground)', maxWidth: '28rem', lineHeight: 1.625 }}>
              Scheduling, task tracking, and project collaboration in one place.
            </p>
          </div>
        </div>

        {/* Right: Forgot password form */}
        <div className="auth-form-area">
          <div className="auth-form-card tw:relative tw:w-full" style={{ maxWidth: '448px', zIndex: 10 }}>
            {/* Mobile logo */}
            <div className="tw:flex tw:lg:hidden tw:items-center tw:justify-center tw:gap-4 tw:mb-6">
              <DevSchedIcon size={40} variant="primary" />
              <div className="tw:text-xl tw:font-semibold" style={{ color: 'var(--foreground)', letterSpacing: '-0.025em', fontFamily: 'var(--tw-font-sans)' }}>
                DevSched
              </div>
            </div>

            <div className="tw:rounded-xl tw:border tw:shadow-sm" style={authCardStyle}>
              {!sent && (
                <Button
                  type="button"
                  color="ghost"
                  size="sm"
                  className="tw:mb-6"
                  style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}
                  iconLeading={<ArrowRight size={14} style={{ transform: 'rotate(180deg)' }} />}
                  onClick={() => navigate('/auth?view=signin')}
                >
                  Back to Sign In
                </Button>
              )}

              {!sent && (
                <>
                  {/* Header */}
                  <div className="tw:mb-6 tw:text-center tw:lg:text-left">
                    <h2 className="tw:text-2xl tw:font-semibold tw:mb-2" style={{ color: 'var(--foreground)', fontFamily: 'var(--tw-font-sans)' }}>Reset password</h2>
                    <p className="tw:text-sm tw:mb-0" style={{ color: 'var(--muted-foreground)' }}>We'll send you a reset link</p>
                  </div>

                  <form onSubmit={handleResetPassword} className="tw:flex tw:flex-col tw:gap-6">
                    <div>
                      <label htmlFor="forgot-password-email-input" className="tw:block tw:uppercase tw:font-semibold tw:mb-2" style={fieldLabelStyle}>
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
                      <div role="alert" className="tw:rounded-xl tw:border tw:border-destructive tw:bg-destructive/10 tw:px-4 tw:py-2 tw:text-destructive" style={{ fontSize: '0.75rem' }}>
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
                      className="tw:w-full"
                    >
                      {loading ? 'Sending...' : 'Send Reset Link'}
                    </Button>
                  </form>
                </>
              )}

              {/* Reset sent confirmation */}
              {sent && (
                <div className="tw:text-center tw:py-6">
                  <div className="tw:flex tw:items-center tw:justify-center tw:rounded-xl tw:bg-success tw:mx-auto tw:mb-6" style={{ width: '4rem', height: '4rem' }}>
                    <Mail size={32} className="tw:text-success-foreground" />
                  </div>
                  <h3 className="tw:font-semibold tw:mb-2" style={{ color: 'var(--foreground)', fontFamily: 'var(--tw-font-sans)' }}>Check your inbox</h3>
                  <p className="tw:mb-6" style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', lineHeight: 1.625 }}>
                    We sent a password reset link to<br />
                    <span className="tw:font-medium" style={{ color: 'var(--foreground)' }}>{email}</span>
                  </p>
                  <Button
                    type="button"
                    color="ghost"
                    size="sm"
                    style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}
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
    </main>

    {loading && <AuthLoading />}
    </>
  )
}
