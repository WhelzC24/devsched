import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AuthLoading from '../components/AuthLoading'
import DevSchedIcon from '../components/DevSchedIcon'
import { Loader2, Mail, ArrowRight } from 'lucide-react'

export default function ForgotPassword() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth`,
    })
    setLoading(false)

    if (resetError) {
      setError(resetError.message)
      return
    }
    setSent(true)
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

    <div className="auth-bg min-h-screen flex items-stretch">
      <div className="flex w-full min-h-screen">

        {/* Left: Hero section */}
        <div className="hidden lg:flex lg:w-[55%] flex-col justify-center px-16 relative">
          <div className="relative z-10">
            {/* Logo */}
            <div className="flex items-center gap-3 mb-10">
              <DevSchedIcon size={48} variant="primary" />
              <div>
                <div className="text-2xl font-bold text-deep-50 tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
                  Dev<span className="text-accent">Sched</span>
                </div>
                <span className="tag-pill text-[10px] bg-accent/8 text-accent-dark mt-1">BISU Calape Campus</span>
              </div>
            </div>

            {/* Headline */}
            <h1 className="text-[3.25rem] font-bold leading-[1.1] text-deep-50 mb-5" style={{ fontFamily: 'var(--font-display)' }}>
              Plan smarter.<br />Deliver on time.
            </h1>

            <p className="text-deep-300 text-base max-w-md leading-relaxed">
              Scheduling, task tracking, and project collaboration in one place.
            </p>
          </div>
        </div>

        {/* Right: Forgot password form */}
        <div className="flex w-full lg:w-[45%] items-center justify-center px-6 py-12 relative">
          <div className="auth-form-card w-full max-w-[400px] relative z-10">
            {/* Mobile logo */}
            <div className="flex items-center gap-3 mb-8 justify-center lg:hidden">
              <DevSchedIcon size={40} variant="primary" />
              <div className="text-xl font-bold text-deep-50 tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
                Dev<span className="text-accent">Sched</span>
              </div>
            </div>

            {!sent && (
              <button
                type="button"
                onClick={() => navigate('/auth')}
                className="mb-5 inline-flex items-center gap-1.5 text-xs text-deep-400 hover:text-deep-200 transition-colors font-medium"
              >
                <ArrowRight className="h-3.5 w-3.5 rotate-180" />
                Back to Sign In
              </button>
            )}

            {!sent && (
              <>
                {/* Header */}
                <div className="mb-7 text-center lg:text-left">
                  <h2 className="text-2xl font-bold text-deep-50 mb-1.5" style={{ fontFamily: 'var(--font-display)' }}>Reset password</h2>
                  <p className="text-sm text-deep-300">We'll send you a reset link</p>
                </div>

                <form onSubmit={handleResetPassword} className="space-y-4">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-deep-400 mb-1.5 block">
                      Email
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-deep-400" />
                      <input
                        className="input-field pl-10"
                        type="email"
                        placeholder="you@bisu.edu.ph"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="rounded-xl bg-rose/8 border border-rose/15 px-4 py-3 text-xs text-rose">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="btn btn-primary w-full py-3 text-sm flex items-center justify-center gap-2"
                  >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                    <span>{loading ? 'Sending...' : 'Send Reset Link'}</span>
                  </button>
                </form>
              </>
            )}

            {/* Reset sent confirmation */}
            {sent && (
              <div className="text-center py-8">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald/10 mx-auto mb-4">
                  <Mail className="h-8 w-8 text-emerald" />
                </div>
                <h3 className="text-deep-50 font-semibold mb-1.5" style={{ fontFamily: 'var(--font-display)' }}>Check your inbox</h3>
                <p className="text-xs text-deep-300 mb-5 leading-relaxed">
                  We sent a password reset link to<br />
                  <span className="text-deep-100 font-medium">{email}</span>
                </p>
                <button
                  onClick={() => navigate('/auth')}
                  className="btn btn-ghost text-xs px-6 py-2.5 inline-flex items-center gap-2"
                >
                  <ArrowRight className="h-3.5 w-3.5 rotate-180" />
                  Back to Sign In
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>

    {loading && <AuthLoading />}
    </>
  )
}
