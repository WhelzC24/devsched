import { useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import AuthLoading from '../../components/AuthLoading'
import DevSchedIcon from '../../components/DevSchedIcon'
import { Button } from '@/components/base/buttons/button'
import { InputBase } from '@/components/base/input/input'
import { Pill } from '@/components/base/badges/pill'
import { SegmentedControl } from '@/components/application/tabs/segmented-control'
import { GraduationCap, Shield, UserCheck, Mail, Lock, Eye, EyeOff, ArrowRight, CheckCircle2, BookOpen, Hash } from 'lucide-react'
import { GoogleLogo } from './authPresentation'
import { authCardFlipVariants, authCardStyle, authPageStyles, fieldLabelStyle, reducedMotionCardVariants } from './authStyles'
import { useAuthFlow } from './useAuthFlow'
import AuthIntro from './AuthIntro'


export default function Auth() {
  const navigate = useNavigate()
  const prefersReduced = useReducedMotion()
  const {
    email, error, flipDirection, fullName, handleCompleteOnboarding, handleGoogleSignIn,
    handleSignIn, handleSignUp, loading, mode, onboardingParam, password, returnToSignUp, setEmail,
    setError, setFlipDirection, setFullName, setMode, setPassword, setShowPassword,
    setStudentId, showPassword, signupStep, studentId, studentIdInputRef, switchMode,
  } = useAuthFlow()
  const showDemoCredentials = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_CREDENTIALS === 'true'
  const isSuccessMessage = error.includes('created') || error.includes('Check your email')
  const [showIntro, setShowIntro] = useState(() =>
    !onboardingParam && !error && new URLSearchParams(window.location.search).get('view') !== 'signin',
  )

  function openAuth(nextMode: 'signin' | 'signup') {
    setFlipDirection(nextMode === 'signin' ? -1 : 1)
    setMode(nextMode)
    setError('')
    setShowIntro(false)
  }

  return (
    <>
      <style>{authPageStyles}</style>
      <a className="skip-link" href="#auth-main-content">Skip to main content</a>

    {showIntro && signupStep === 'form' ? (
      <AuthIntro onSignIn={() => openAuth('signin')} onRegister={() => openAuth('signup')} />
    ) : (
    <main id="auth-main-content" tabIndex={-1} className="auth-bg d-flex align-items-stretch" style={{ minHeight: '100vh' }}>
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
            {signupStep === 'form' && !onboardingParam && (
              <button type="button" className="auth-intro-back" onClick={() => { navigate('/auth', { replace: true }); setShowIntro(true) }}>
                <ArrowRight size={15} aria-hidden="true" /> About DevSched
              </button>
            )}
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
                        returnToSignUp()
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
                      onChange={(id) => switchMode(id as 'signin' | 'signup')}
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
                          <button
                            type="button"
                            aria-label="Fill student demo account"
                            onClick={() => { setEmail('visual.student@bisu.edu.ph'); setPassword('VisualTest123!') }}
                            className="auth-demo-card card-surface rounded-3 border p-3 text-start w-100"
                            style={{ backgroundColor: 'color-mix(in srgb, var(--color-accent) 7%, var(--color-surface))', borderColor: 'color-mix(in srgb, var(--color-accent) 28%, transparent)' }}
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
                          </button>
                          <button
                            type="button"
                            aria-label="Fill instructor demo account"
                            onClick={() => { setEmail('visual.instructor@bisu.edu.ph'); setPassword('VisualTest123!') }}
                            className="auth-demo-card card-surface rounded-3 border p-3 text-start w-100"
                            style={{ backgroundColor: 'color-mix(in srgb, var(--color-gold) 10%, var(--color-surface))', borderColor: 'color-mix(in srgb, var(--color-gold) 30%, transparent)' }}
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
                          </button>

                          <button
                            type="button"
                            aria-label="Fill administrator demo account"
                            onClick={() => { setEmail('visual.admin@bisu.edu.ph'); setPassword('VisualTest123!') }}
                            className="auth-demo-card card-surface rounded-3 border p-3 text-start w-100 bg-success-subtle border-success-subtle"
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
                          </button>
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
    </main>
    )}

    {loading && <AuthLoading />}
    </>
  )
}
