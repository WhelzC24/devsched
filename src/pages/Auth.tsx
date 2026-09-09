import { motion, AnimatePresence, useReducedMotion, type Variants } from 'framer-motion'
import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AuthLoading from '../components/AuthLoading'
import { consumeOAuthRedirectError } from '../lib/oauthRedirectError'
import DevSchedIcon from '../components/DevSchedIcon'
import { Button } from '@/components/base/buttons/button'
import { InputBase } from '@/components/base/input/input'
import { Card } from '@/components/base/card/card'
import { Pill } from '@/components/base/badges/pill'
import { SegmentedControl } from '@/components/application/tabs/segmented-control'
import { GraduationCap, Shield, UserCheck, Mail, Lock, Eye, EyeOff, ArrowRight, CheckCircle2, BookOpen, Hash } from 'lucide-react'

/** Inline multi-color Google "G" mark — kept as a raw SVG so the official brand colors render exactly, unlike a single-tone icon font glyph. */
function GoogleLogo() {
  return (
    <svg style={{ width: '1rem', height: '1rem' }} viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  )
}

/** Shared card shell for the onboarding step and the flip-animated sign-in/sign-up card. */
const authCardStyle: React.CSSProperties = {
  borderColor: 'var(--color-border-cream)',
  backgroundColor: 'var(--color-surface)',
  padding: '2rem',
}

const authCardFlipVariants: Variants = {
  enter: (direction: 1 | -1) => ({ opacity: 0, rotateY: direction * 90 }),
  active: { opacity: 1, rotateY: 0 },
  exit: (direction: 1 | -1) => ({ opacity: 0, rotateY: direction * -90 }),
}

const reducedMotionCardVariants: Variants = {
  enter: { opacity: 0 },
  active: { opacity: 1 },
  exit: { opacity: 0 },
}

const fieldLabelStyle: React.CSSProperties = { fontSize: '0.6875rem', letterSpacing: '0.05em', color: 'var(--color-deep-400)' }

export default function Auth() {
  const navigate = useNavigate()
  const prefersReduced = useReducedMotion()
  const [flipDirection, setFlipDirection] = useState<1 | -1>(1)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  // Seeded lazily so a failed Google redirect surfaces on the very first paint
  // rather than flashing an empty form and then an error.
  const [error, setError] = useState(() => consumeOAuthRedirectError() ?? '')
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [showPassword, setShowPassword] = useState(false)
  const [fullName, setFullName] = useState('')
  const showDemoCredentials = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_CREDENTIALS === 'true'

  // Post-signup onboarding flow
  const [signupStep, setSignupStep] = useState<'form' | 'student-id'>('form')
  const [studentId, setStudentId] = useState('')
  const [pendingUserId, setPendingUserId] = useState<string | null>(null)
  const studentIdInputRef = useRef<HTMLInputElement>(null)

  // Detect OAuth onboarding redirect
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('onboarding') === 'true') {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user) {
          setPendingUserId(session.user.id)
          setSignupStep('student-id')
        }
      })
    }
  }, [])

  // Focus the Student ID field when this onboarding step first renders —
  // equivalent to autoFocus but triggered post-mount (jsx-a11y/no-autofocus).
  useEffect(() => {
    if (signupStep === 'student-id') {
      studentIdInputRef.current?.focus()
    }
  }, [signupStep])

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)

    if (signInError) {
      if (signInError.message.includes('Invalid login credentials')) {
        setError('Invalid email or password. Please try again.')
      } else {
        setError(signInError.message)
      }
      return
    }
    navigate('/', { replace: true })
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!fullName.trim()) { setError('Please enter your full name.'); return }
    setLoading(true)
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName.trim() } },
    })
    setLoading(false)

    if (signUpError) {
      setError(signUpError.message)
      return
    }

    // Public registration creates student accounts only; admin/instructor accounts are provisioned separately.
    if (signUpData.session?.user) {
      setPendingUserId(signUpData.session.user.id)
      setSignupStep('student-id')
      setError('')
    } else {
      // Email confirmation required — store pending data and show confirmation
      localStorage.setItem('devsched-pending-onboarding', JSON.stringify({ email }))
      setMode('signin')
      setError('')
      setFullName('')
      setError('Account created! Check your email to confirm, then sign in to complete setup.')
    }
  }

  async function handleCompleteOnboarding() {
    if (!pendingUserId) return
    setLoading(true)
    setError('')

    const updates: Record<string, unknown> = { onboarding_completed: true }

    const normalizedStudentId = studentId.trim()

    if (!normalizedStudentId) {
      setLoading(false)
      setError('Please enter your student ID.')
      return
    }

    if (!/^\d{6}$/.test(normalizedStudentId)) {
      setLoading(false)
      setError('Student ID must be exactly 6 digits, e.g. 717224.')
      return
    }

    updates.student_id = normalizedStudentId

    const { error: updateError } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', pendingUserId)

    setLoading(false)

    if (updateError) {
      setError('Failed to save profile: ' + updateError.message)
      return
    }

    localStorage.removeItem('devsched-pending-onboarding')

    navigate('/', { replace: true })
  }

  async function handleGoogleSignIn() {
    setError('')
    setLoading(true)
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
        queryParams: { hd: 'bisu.edu.ph' },
      },
    })
    setLoading(false)
    if (oauthError) setError(oauthError.message)
  }

  const onboardingParam = new URLSearchParams(window.location.search).get('onboarding') === 'true'
  const isSuccessMessage = error.includes('created') || error.includes('Check your email')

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
        .auth-layout {
          height: 100vh;
          height: 100dvh;
        }
        .auth-mode-card {
          height: clamp(28rem, calc(100vh - 6rem), 44rem);
          height: clamp(28rem, calc(100dvh - 6rem), 44rem);
          overflow-x: hidden;
          overflow-y: auto;
          overscroll-behavior: contain;
          scrollbar-gutter: stable;
          scrollbar-width: thin;
          scrollbar-color: color-mix(in srgb, var(--color-deep-400) 44%, transparent) transparent;
        }
        .auth-mode-card:hover,
        .auth-mode-card:focus-visible {
          scrollbar-color: color-mix(in srgb, var(--color-deep-400) 72%, transparent) transparent;
        }
        .auth-mode-card::-webkit-scrollbar {
          width: 7px;
        }
        .auth-mode-card::-webkit-scrollbar-track,
        .auth-mode-card::-webkit-scrollbar-corner {
          background: transparent;
        }
        .auth-mode-card::-webkit-scrollbar-thumb {
          min-height: 2.5rem;
          border: 1px solid transparent;
          border-radius: 9999px;
          background: color-mix(in srgb, var(--color-deep-400) 44%, transparent);
          background-clip: content-box;
          transition: background-color .15s ease;
        }
        .auth-mode-card:hover::-webkit-scrollbar-thumb,
        .auth-mode-card:focus-visible::-webkit-scrollbar-thumb {
          background-color: color-mix(in srgb, var(--color-deep-400) 72%, transparent);
        }
        .auth-mode-card::-webkit-scrollbar-button {
          display: none;
        }
        .auth-mode-card:focus-visible {
          outline: 2px solid var(--color-accent);
          outline-offset: 3px;
        }
        @media (max-width: 991.98px) {
          .auth-mode-card {
            height: clamp(24rem, calc(100vh - 10rem), 44rem);
            height: clamp(24rem, calc(100dvh - 10rem), 44rem);
          }
        }
        /* Card's inline variant tint sets border-color, so the hover accent needs !important to
           land. The hint's resting opacity lives here too — as an inline style it beat this rule,
           which is why the reveal never fired. It also shows on keyboard focus (cards are buttons). */
        .auth-demo-card { transition: border-color .15s ease; }
        .auth-demo-hint { opacity: 0; transition: opacity .15s ease; }
        .auth-demo-card:hover .auth-demo-hint,
        .auth-demo-card:focus-visible .auth-demo-hint { opacity: 1; }
        @media (hover: hover) and (pointer: fine) {
          .auth-demo-card:hover { border-color: var(--color-accent) !important; }
        }
        .auth-demo-card:focus-visible { border-color: var(--color-accent) !important; }
        .auth-eye-toggle:hover { color: var(--color-deep-200); }
      `}</style>

    <div className="auth-bg d-flex align-items-stretch" style={{ minHeight: '100vh' }}>
      <div className="auth-layout d-flex w-100">

        {/* Left: Hero section */}
        <div className="d-none d-lg-flex flex-column justify-content-center position-relative" style={{ width: '55%', paddingLeft: '4rem', paddingRight: '4rem' }}>
          <div className="position-relative" style={{ zIndex: 10 }}>
            {/* Logo */}
            <div className="d-flex align-items-center gap-3 mb-5">
              <DevSchedIcon size={48} variant="primary" />
              <div>
                {/* One tone. The wordmark used to split "Dev" from "Sched" in two
                    colours here and in the mobile block below, while the top bar and
                    offcanvas set it solid — three surfaces, two treatments. Identity
                    is one colour now, so the split has nothing left to encode. */}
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

        {/* Right: Auth form */}
        <div className="d-flex align-items-center justify-content-center position-relative flex-grow-1 px-4" style={{ paddingTop: '3rem', paddingBottom: '3rem' }}>
          <div className="auth-form-card position-relative w-100" style={{ maxWidth: '400px', zIndex: 10 }}>
            {/* Mobile logo */}
            <div className="d-flex d-lg-none align-items-center justify-content-center gap-3 mb-4">
              <DevSchedIcon size={40} variant="primary" />
              <div className="fs-5 fw-bold" style={{ color: 'var(--color-deep-50)', letterSpacing: 'var(--tracking-display)', fontFamily: 'var(--font-display)' }}>
                DevSched
              </div>
            </div>

            {/* ── Onboarding: Student ID ── */}
            {signupStep === 'student-id' && (
              <div className="rounded-4 border shadow-lg" style={authCardStyle}>
                <div className="mb-4 text-center text-lg-start">
                  <div className="d-flex align-items-center gap-2 mb-3 justify-content-center justify-content-lg-start">
                    <span className="d-flex align-items-center justify-content-center rounded-circle bg-primary-subtle text-primary fw-bold" style={{ width: '1.5rem', height: '1.5rem', fontSize: '0.625rem' }}>1</span>
                    <span className="text-uppercase fw-semibold" style={fieldLabelStyle}>Student account setup</span>
                  </div>
                  <h2 className="fs-4 fw-bold mb-2" style={{ color: 'var(--color-deep-50)', fontFamily: 'var(--font-display)' }}>Student ID</h2>
                  <p className="small mb-0" style={{ color: 'var(--color-deep-300)' }}>Public registration is for student accounts only.</p>
                </div>

                <div className="d-flex flex-column gap-4">
                  <div>
                    <label htmlFor="student-id-input" className="d-block text-uppercase fw-semibold mb-2" style={fieldLabelStyle}>
                      Student ID Number
                    </label>
                    <InputBase
                      ref={studentIdInputRef}
                      id="student-id-input"
                      icon={Hash}
                      type="text"
                      inputMode="numeric"
                      pattern="\d{6}"
                      placeholder="e.g., 717224"
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    />
                    <p className="mt-2 mb-0" style={{ fontSize: '0.625rem', color: 'var(--color-deep-400)' }}>Your official 6-digit BISU student identification number</p>
                  </div>

                  {error && (
                    <div role="alert" className="rounded-4 border border-danger-subtle bg-danger-subtle px-3 py-2 text-danger" style={{ fontSize: '0.75rem' }}>
                      {error}
                    </div>
                  )}

                  <Button
                    type="button"
                    color="primary"
                    size="lg"
                    isLoading={loading}
                    isDisabled={loading}
                    iconTrailing={ArrowRight}
                    onClick={handleCompleteOnboarding}
                    className="w-100"
                  >
                    {loading ? 'Setting up...' : 'Complete Setup'}
                  </Button>

                  <Button
                    type="button"
                    color="ghost"
                    size="sm"
                    className="w-100"
                    style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}
                    iconLeading={<ArrowRight size={14} style={{ transform: 'rotate(180deg)' }} />}
                    onClick={() => {
                      if (onboardingParam) {
                        supabase.auth.signOut().then(() => { window.location.href = '/auth' })
                      } else {
                        setSignupStep('form'); setMode('signup'); setStudentId(''); setError('')
                      }
                    }}
                  >
                    {onboardingParam ? 'Sign out' : 'Back to sign up'}
                  </Button>
                </div>
              </div>
            )}

            {/* ── Standard auth forms (hidden during onboarding) — the complete card flips between modes as one surface ── */}
            {signupStep === 'form' && (
              <div style={{ perspective: 1200 }}>
                <AnimatePresence mode="wait" initial={false} custom={flipDirection}>
                  <motion.div
                    key={mode}
                    custom={flipDirection}
                    variants={prefersReduced ? reducedMotionCardVariants : authCardFlipVariants}
                    initial="enter"
                    animate="active"
                    exit="exit"
                    transition={prefersReduced ? { duration: 0.15 } : { duration: 0.2, ease: [0.2, 0, 0, 1] }}
                    className="auth-mode-card rounded-4 border shadow-lg"
                    role="region"
                    aria-label={mode === 'signin' ? 'Sign in options' : 'Registration options'}
                    tabIndex={0}
                    style={{ ...authCardStyle, transformStyle: 'preserve-3d', backfaceVisibility: 'hidden' }}
                  >
                    {/* Header */}
                    <div className="mb-4 text-center text-lg-start">
                      {mode === 'signin' ? (
                        <>
                          <h2 className="fs-4 fw-bold mb-2" style={{ color: 'var(--color-deep-50)', fontFamily: 'var(--font-display)' }}>Welcome back</h2>
                          <p className="small mb-0" style={{ color: 'var(--color-deep-300)' }}>Sign in to continue to your dashboard</p>
                        </>
                      ) : (
                        <>
                          <h2 className="fs-4 fw-bold mb-2" style={{ color: 'var(--color-deep-50)', fontFamily: 'var(--font-display)' }}>Create an account</h2>
                          <p className="small mb-0" style={{ color: 'var(--color-deep-300)' }}>Create a student account. Admin and instructor accounts are provisioned by the school.</p>
                        </>
                      )}
                    </div>

                    {/* Mode switch stays inside the animated surface so the shell and controls move together. */}
                    <SegmentedControl
                      options={[{ id: 'signin', label: 'Sign In' }, { id: 'signup', label: 'Register' }]}
                      value={mode}
                      onChange={(id) => {
                        const next = id as 'signin' | 'signup'
                        if (next === mode) return
                        setFlipDirection(next === 'signup' ? 1 : -1)
                        setMode(next)
                        setError('')
                      }}
                      className="mb-4 w-100"
                    />

                    {/* Demo credentials and form */}
                    <div>
                      {/*
                        Google is the primary path, so it sits above the fold and above the
                        form. BISU issues every student an @bisu.edu.ph Google account, so
                        this is one tap with no new password to invent or forget — and the
                        full name and profile picture arrive with it, which the email path
                        cannot supply.

                        It keeps the white `secondary` treatment rather than the orange
                        `primary` fill: the multi-colour G is a brand mark and painting it
                        onto a saturated button muddies it. Primacy comes from position and
                        size instead, with the email submit stepped down to match.
                      */}
                      <Button
                        type="button"
                        color="secondary"
                        size="lg"
                        isDisabled={loading}
                        onClick={handleGoogleSignIn}
                        iconLeading={<GoogleLogo />}
                        className="w-100"
                      >
                        Continue with Google
                      </Button>
                      <p className="text-center mt-2 mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}>
                        Use your <span className="fw-semibold" style={{ color: 'var(--color-deep-200)' }}>@bisu.edu.ph</span> account.
                      </p>

                      <div className="position-relative my-4">
                        <div className="position-absolute d-flex align-items-center" style={{ inset: 0 }}>
                          <div className="w-100 border-top" style={{ borderColor: 'var(--color-border-warm)' }} />
                        </div>
                        <div className="position-relative d-flex justify-content-center" style={{ fontSize: '0.75rem' }}>
                          <span className="px-4 fw-medium" style={{ backgroundColor: 'var(--color-surface)', color: 'var(--color-deep-400)' }}>
                            {mode === 'signin' ? 'or sign in with email' : 'or register with email'}
                          </span>
                        </div>
                      </div>

                      {/* Demo credentials */}
                      {mode === 'signin' && showDemoCredentials && (
                        <div className="mb-4 d-flex flex-column gap-2">
                          <Card
                            variant="coral"
                            interactive
                            onClick={() => { setEmail('visual.student@bisu.edu.ph'); setPassword('VisualTest123!') }}
                            className="auth-demo-card p-3"
                          >
                            <div className="d-flex align-items-center gap-2 mb-1">
                              <BookOpen size={14} className="text-primary-emphasis" />
                              <Pill color="coral" size="sm" uppercase>Student demo</Pill>
                              <span className="ms-auto auth-demo-hint fw-medium" style={{ fontSize: '0.5625rem', color: 'var(--color-deep-400)' }}>Click to autofill</span>
                            </div>
                            <p className="mb-0" style={{ fontSize: '0.6875rem', color: 'var(--color-deep-300)' }}>
                              <span className="font-monospace" style={{ color: 'var(--color-deep-200)' }}>visual.student@bisu.edu.ph</span>
                              {' / '}
                              <span className="font-monospace" style={{ color: 'var(--color-deep-200)' }}>VisualTest123!</span>
                            </p>
                          </Card>

                          <Card
                            variant="gold"
                            interactive
                            onClick={() => { setEmail('visual.instructor@bisu.edu.ph'); setPassword('VisualTest123!') }}
                            className="auth-demo-card p-3"
                          >
                            <div className="d-flex align-items-center gap-2 mb-1">
                              <GraduationCap size={14} className="text-gold" />
                              <Pill color="gold" size="sm" uppercase>Instructor demo</Pill>
                              <span className="ms-auto auth-demo-hint fw-medium" style={{ fontSize: '0.5625rem', color: 'var(--color-deep-400)' }}>Click to autofill</span>
                            </div>
                            <p className="mb-0" style={{ fontSize: '0.6875rem', color: 'var(--color-deep-300)' }}>
                              <span className="font-monospace" style={{ color: 'var(--color-deep-200)' }}>visual.instructor@bisu.edu.ph</span>
                              {' / '}
                              <span className="font-monospace" style={{ color: 'var(--color-deep-200)' }}>VisualTest123!</span>
                            </p>
                          </Card>

                          <Card
                            interactive
                            onClick={() => { setEmail('visual.admin@bisu.edu.ph'); setPassword('VisualTest123!') }}
                            className="auth-demo-card bg-success-subtle border-success-subtle p-3"
                          >
                            <div className="d-flex align-items-center gap-2 mb-1">
                              <Shield size={14} className="text-success-emphasis" />
                              <Pill color="success" size="sm" uppercase>Admin demo</Pill>
                              <span className="ms-auto auth-demo-hint fw-medium" style={{ fontSize: '0.5625rem', color: 'var(--color-deep-400)' }}>Click to autofill</span>
                            </div>
                            <p className="mb-0" style={{ fontSize: '0.6875rem', color: 'var(--color-deep-300)' }}>
                              <span className="font-monospace" style={{ color: 'var(--color-deep-200)' }}>visual.admin@bisu.edu.ph</span>
                              {' / '}
                              <span className="font-monospace" style={{ color: 'var(--color-deep-200)' }}>VisualTest123!</span>
                            </p>
                          </Card>
                        </div>
                      )}

                      {/* Sign In / Sign Up form */}
                      <form onSubmit={mode === 'signin' ? handleSignIn : handleSignUp} className="d-flex flex-column gap-4">
                        {mode === 'signup' && (
                          <div>
                            <label htmlFor="signup-full-name-input" className="d-block text-uppercase fw-semibold mb-2" style={fieldLabelStyle}>
                              Full Name
                            </label>
                            <InputBase
                              id="signup-full-name-input"
                              icon={UserCheck}
                              type="text"
                              placeholder="e.g., Juan Dela Cruz"
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              required={mode === 'signup'}
                            />
                          </div>
                        )}

                        <div>
                          <label htmlFor="auth-email-input" className="d-block text-uppercase fw-semibold mb-2" style={fieldLabelStyle}>
                            Email
                          </label>
                          <InputBase
                            id="auth-email-input"
                            icon={Mail}
                            type="email"
                            placeholder="you@bisu.edu.ph"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                          />
                        </div>

                        <div>
                          <label htmlFor="auth-password-input" className="d-block text-uppercase fw-semibold mb-2" style={fieldLabelStyle}>
                            Password
                          </label>
                          <div className="position-relative">
                            <InputBase
                              id="auth-password-input"
                              icon={Lock}
                              style={{ paddingRight: '2.5rem' }}
                              type={showPassword ? 'text' : 'password'}
                              placeholder="Enter your password"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="btn auth-eye-toggle position-absolute d-flex align-items-center justify-content-center p-1"
                              style={{ right: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-deep-400)', minWidth: 40, minHeight: 40 }}
                              aria-label={showPassword ? 'Hide password' : 'Show password'}
                              aria-pressed={showPassword}
                            >
                              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                          </div>
                        </div>

                        {mode === 'signin' && (
                          <div className="d-flex justify-content-end">
                            <Button
                              type="button"
                              color="link-color"
                              size="sm"
                              style={{ fontSize: '0.75rem' }}
                              onClick={() => navigate('/auth/forgot-password')}
                            >
                              Forgot password?
                            </Button>
                          </div>
                        )}

                        {error && (
                          <div
                            role={isSuccessMessage ? 'status' : 'alert'}
                            className={`d-flex align-items-start gap-2 rounded-4 px-3 py-2 border ${isSuccessMessage ? 'bg-success-subtle border-success-subtle text-success-emphasis' : 'bg-danger-subtle border-danger-subtle text-danger-emphasis'}`}
                            style={{ fontSize: '0.75rem', transition: 'background-color .2s ease, border-color .2s ease, color .2s ease' }}
                          >
                            {isSuccessMessage ? <CheckCircle2 size={16} className="mt-1 flex-shrink-0" /> : null}
                            <span>{error}</span>
                          </div>
                        )}

                        <Button
                          type="submit"
                          color="secondary"
                          size="md"
                          isLoading={loading}
                          isDisabled={loading}
                          iconTrailing={ArrowRight}
                          className="w-100"
                        >
                          {mode === 'signin' ? 'Sign In' : 'Create Account'}
                        </Button>
                      </form>

                      {/* Footer */}
                      <div className="mt-4 pt-4 border-top" style={{ borderColor: 'var(--color-border-cream)' }}>
                        <p className="text-center mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}>
                          {mode === 'signin' ? (
                            <>New to DevSched?{' '}
                              <Button
                                type="button"
                                color="link-color"
                                size="sm"
                                style={{ fontSize: '0.75rem', fontWeight: 600 }}
                                onClick={() => { setFlipDirection(1); setMode('signup'); setError('') }}
                              >
                                Create an account
                              </Button>
                            </>
                          ) : (
                            <>Already have an account?{' '}
                              <Button
                                type="button"
                                color="link-color"
                                size="sm"
                                style={{ fontSize: '0.75rem', fontWeight: 600 }}
                                onClick={() => { setFlipDirection(-1); setMode('signin'); setError('') }}
                              >
                                Sign in
                              </Button>
                            </>
                          )}
                        </p>
                        <p className="text-center mb-0 mt-3" style={{ fontSize: '0.625rem', color: 'var(--color-deep-400)', opacity: 0.6 }}>
                          DevSched v1.0 — BISU Calape Campus
                        </p>
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>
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
