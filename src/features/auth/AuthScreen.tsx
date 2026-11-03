import { useCallback, useRef } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import AuthLoading from '../../components/AuthLoading'
import DevSchedIcon from '../../components/DevSchedIcon'
import { Button } from '@/components/base/buttons/button'
import { InputBase } from '@/components/base/input/input'
import { Pill } from '@/components/base/badges/pill'
import { SegmentedControl } from '@/components/application/tabs/segmented-control'
import { GraduationCap, Shield, UserCheck, Mail, Lock, Eye, EyeOff, ArrowRight, BookOpen, Hash } from 'lucide-react'
import { GoogleLogo } from './authPresentation'
import { authCardFlipVariants, authCardStyle, authPageStyles, fieldLabelStyle, reducedMotionCardVariants } from './authStyles'
import { useAuthFlow } from './useAuthFlow'
import AuthIntro from './AuthIntro'
import EmailConfirmationPanel from './EmailConfirmationPanel'
import { authErrorMessage } from './authErrors'


export default function Auth() {
  const navigate = useNavigate()
  const prefersReduced = useReducedMotion()
  const {
    accountType, setAccountType,
    email, error, notice, flipDirection, fullName, handleCompleteOnboarding, handleGoogleSignIn,
    handleSignIn, handleSignUp, handleResend, loading, mode, view, showIntro, onboardingParam, password, setEmail,
    setError, setFullName, setPassword, setShowPassword, changeView,
    setStudentId, showPassword, signupStep, studentId, studentIdInputRef, passwordInputRef, fullNameInputRef,
    resendSeconds, setupSaved, canCompleteOnboarding,
  } = useAuthFlow()
  const showDemoCredentials = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_CREDENTIALS === 'true'
  const focusNextHeading = useRef(false)
  const focusHeading = useCallback((node: HTMLHeadingElement | null) => {
    if (node && focusNextHeading.current) {
      node.focus({ preventScroll: true })
      focusNextHeading.current = false
    }
  }, [])

  function openAuth(nextMode: 'signin' | 'signup') {
    focusNextHeading.current = true
    changeView(nextMode)
  }

  async function leaveSetup() {
    try {
      const { error: failure } = await supabase.auth.signOut({ scope: 'local' })
      if (failure) throw failure
      navigate('/auth?view=signin', { replace: true })
    } catch (failure) { setError(authErrorMessage(failure, navigator.onLine)) }
  }

  return (
    <>
      <style>{authPageStyles}</style>
      <a className="skip-link" href="#auth-main-content">Skip to main content</a>

    {showIntro && signupStep === 'form' ? (
      <AuthIntro titleRef={focusHeading} onSignIn={() => openAuth('signin')} onRegister={() => openAuth('signup')} onJoinCourse={() => navigate('/auth/join-course')} />
    ) : (
    <main data-ds-ui="" id="auth-main-content" tabIndex={-1} className="auth-page tw:flex tw:items-stretch" style={{ minHeight: '100vh' }}>
      <div className="auth-layout tw:flex tw:w-full">

        {/* Left: Hero section */}
        <div className="auth-signin-hero">
          <div className="tw:relative" style={{ zIndex: 10 }}>
            {/* Logo */}
            <div className="tw:flex tw:items-center tw:gap-4 tw:mb-12">
              <DevSchedIcon size={48} variant="primary" />
              <div>
                {/* One tone. The wordmark used to split "Dev" from "Sched" in two
                    colours here and in the mobile block below, while the top bar and
                    offcanvas set it solid — three surfaces, two treatments. Identity
                    is one colour now, so the split has nothing left to encode. */}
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

        {/* Right: Auth form */}
        <div className="auth-form-area">
          <div className="auth-form-card tw:relative tw:w-full" style={{ maxWidth: '448px', zIndex: 10 }}>
            {signupStep === 'form' && !onboardingParam && (
              <button type="button" className="auth-intro-back" onClick={() => { focusNextHeading.current = true; changeView('intro') }}>
                <ArrowRight size={15} aria-hidden="true" /> About DevSched
              </button>
            )}
            {/* Mobile logo */}
            <div className="tw:flex tw:lg:hidden tw:items-center tw:justify-center tw:gap-4 tw:mb-6">
              <DevSchedIcon size={40} variant="primary" />
              <div className="tw:text-xl tw:font-semibold" style={{ color: 'var(--foreground)', letterSpacing: '-0.025em', fontFamily: 'var(--tw-font-sans)' }}>
                DevSched
              </div>
            </div>

            {/* ── Onboarding: Student ID ── */}
            {signupStep === 'student-id' && (
              <div className="tw:rounded-xl tw:border tw:shadow-sm" style={authCardStyle}>
                <div className="tw:mb-6 tw:text-center tw:lg:text-left">
                  <div className="tw:flex tw:items-center tw:gap-2 tw:mb-4 tw:justify-center tw:lg:justify-start">
                    <span className="tw:flex tw:items-center tw:justify-center tw:rounded-full tw:bg-secondary tw:text-primary tw:font-semibold" style={{ width: '1.5rem', height: '1.5rem', fontSize: '0.625rem' }}>1</span>
                    <span className="tw:uppercase tw:font-semibold" style={fieldLabelStyle}>Student account setup</span>
                  </div>
                  <h2 ref={focusHeading} tabIndex={-1} className="tw:text-2xl tw:font-semibold tw:mb-2" style={{ color: 'var(--foreground)', fontFamily: 'var(--tw-font-sans)' }}>Student ID</h2>
                  <p className="tw:text-sm tw:mb-0" style={{ color: 'var(--muted-foreground)' }}>Students enter their Student ID. Instructors request administrator approval instead.</p>
                  <Button color="secondary" onClick={() => navigate('/account-status')}>Choose account type or check instructor request</Button>
                </div>

                <div className="tw:flex tw:flex-col tw:gap-6">
                  <div>
                    <label htmlFor="student-id-input" className="tw:block tw:uppercase tw:font-semibold tw:mb-2" style={fieldLabelStyle}>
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
                    <p className="tw:mt-2 tw:mb-0" style={{ fontSize: '0.625rem', color: 'var(--muted-foreground)' }}>Your official 6-digit BISU student identification number</p>
                  </div>

                  {error && (
                    <div role="alert" className="tw:rounded-xl tw:border tw:border-destructive tw:bg-destructive/10 tw:px-4 tw:py-2 tw:text-destructive" style={{ fontSize: '0.75rem' }}>
                      {error}
                    </div>
                  )}

                  <Button
                    type="button"
                    color="primary"
                    size="lg"
                    isLoading={loading}
                    isDisabled={loading || !canCompleteOnboarding}
                    iconTrailing={ArrowRight}
                    onClick={handleCompleteOnboarding}
                    className="tw:w-full"
                  >
                    {loading ? 'Setting up...' : 'Complete Setup'}
                  </Button>

                  <Button
                    type="button"
                    color="ghost"
                    size="sm"
                    className="tw:w-full"
                    style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}
                    iconLeading={<ArrowRight size={14} style={{ transform: 'rotate(180deg)' }} />}
                    onClick={() => {
                      if (onboardingParam) {
                        void leaveSetup()
                      } else {
                        openAuth('signup')
                      }
                    }}
                  >
                    {onboardingParam ? 'Sign out' : 'Back to sign up'}
                  </Button>
                </div>
              </div>
            )}

            {setupSaved && <p role="status">Student ID saved. Finishing account setup...</p>}
            {view === 'confirm-email' && !onboardingParam && <EmailConfirmationPanel titleRef={focusHeading} email={email} seconds={resendSeconds} busy={loading} error={error} notice={notice} onResend={() => void handleResend()} onEdit={() => openAuth('signup')} onSignIn={() => openAuth('signin')} />}

            {/* Standard auth forms retain the existing card flip. */}
            {signupStep === 'form' && view !== 'confirm-email' && (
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
                    className="auth-mode-card tw:rounded-xl tw:border tw:shadow-sm"
                    role="region"
                    aria-label={mode === 'signin' ? 'Sign in options' : 'Registration options'}
                    tabIndex={0}
                    style={{ ...authCardStyle, transformStyle: 'preserve-3d', backfaceVisibility: 'hidden' }}
                  >
                    {/* Header */}
                    <div className="tw:mb-6 tw:text-center tw:lg:text-left">
                      {mode === 'signin' ? (
                        <>
                          <h2 ref={focusHeading} tabIndex={-1} className="tw:text-2xl tw:font-semibold tw:mb-2" style={{ color: 'var(--foreground)', fontFamily: 'var(--tw-font-sans)' }}>Welcome back</h2>
                          <p className="tw:text-sm tw:mb-0" style={{ color: 'var(--muted-foreground)' }}>Sign in to continue to your dashboard</p>
                        </>
                      ) : (
                        <>
                          <h2 ref={focusHeading} tabIndex={-1} className="tw:text-2xl tw:font-semibold tw:mb-2" style={{ color: 'var(--foreground)', fontFamily: 'var(--tw-font-sans)' }}>Create an account</h2>
                          <p className="tw:text-sm tw:mb-0" style={{ color: 'var(--muted-foreground)' }}>Register as a student or request instructor access. Instructor access requires approval.</p>
                        </>
                      )}
                    </div>

                    {/* Mode switch stays inside the animated surface so the shell and controls move together. */}
                    <SegmentedControl
                      options={[{ id: 'signin', label: 'Sign In' }, { id: 'signup', label: 'Register' }]}
                      value={mode}
                      onChange={(id) => openAuth(id as 'signin' | 'signup')}
                      className="tw:mb-6 tw:w-full"
                    />

                    {/* Demo credentials and form */}
                    <div>
                      <Button
                        type="button"
                        color="secondary"
                        size="lg"
                        isDisabled={loading}
                        onClick={handleGoogleSignIn}
                        iconLeading={<GoogleLogo />}
                        className="tw:w-full"
                      >
                        Continue with Google
                      </Button>
                      <p className="tw:text-center tw:mt-2 tw:mb-0" style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>
                        Use your <span className="tw:font-semibold" style={{ color: 'var(--foreground)' }}>@bisu.edu.ph</span> account.
                      </p>

                      <div className="tw:relative tw:my-6">
                        <div className="tw:absolute tw:flex tw:items-center" style={{ inset: 0 }}>
                          <div className="tw:w-full tw:border-t" style={{ borderColor: 'var(--border)' }} />
                        </div>
                        <div className="tw:relative tw:flex tw:justify-center" style={{ fontSize: '0.75rem' }}>
                          <span className="tw:px-6 tw:font-medium" style={{ backgroundColor: 'var(--card)', color: 'var(--muted-foreground)' }}>
                            {mode === 'signin' ? 'or sign in with email' : 'or register with email'}
                          </span>
                        </div>
                      </div>

                      {/* Demo credentials */}
                      {mode === 'signin' && showDemoCredentials && (
                        <div className="tw:mb-6 tw:flex tw:flex-col tw:gap-2">
                          <button
                            type="button"
                            aria-label="Fill student demo account"
                            onClick={() => { setEmail('visual.student@bisu.edu.ph'); setPassword('VisualTest123!') }}
                            className="auth-demo-card tw:bg-card tw:rounded-lg tw:border tw:p-4 tw:text-left tw:w-full"
                            style={{ backgroundColor: 'color-mix(in srgb, var(--primary) 7%, var(--card))', borderColor: 'color-mix(in srgb, var(--primary) 28%, transparent)' }}
                          >
                            <div className="tw:flex tw:items-center tw:gap-2 tw:mb-1">
                              <BookOpen size={14} className="tw:text-primary" />
                              <Pill color="coral" size="sm" uppercase>Student demo</Pill>
                              <span className="tw:ml-auto auth-demo-hint tw:font-medium" style={{ fontSize: '0.5625rem', color: 'var(--muted-foreground)' }}>Click to autofill</span>
                            </div>
                            <p className="tw:mb-0" style={{ fontSize: '0.6875rem', color: 'var(--muted-foreground)' }}>
                              <span className="tw:font-mono" style={{ color: 'var(--foreground)' }}>visual.student@bisu.edu.ph</span>
                              {' / '}
                              <span className="tw:font-mono" style={{ color: 'var(--foreground)' }}>VisualTest123!</span>
                            </p>
                          </button>
                          <button
                            type="button"
                            aria-label="Fill instructor demo account"
                            onClick={() => { setEmail('visual.instructor@bisu.edu.ph'); setPassword('VisualTest123!') }}
                            className="auth-demo-card tw:bg-card tw:rounded-lg tw:border tw:p-4 tw:text-left tw:w-full"
                            style={{ backgroundColor: 'color-mix(in srgb, var(--primary) 10%, var(--card))', borderColor: 'color-mix(in srgb, var(--primary) 30%, transparent)' }}
                          >
                            <div className="tw:flex tw:items-center tw:gap-2 tw:mb-1">
                              <GraduationCap size={14} className="tw:text-primary" />
                              <Pill color="gold" size="sm" uppercase>Instructor demo</Pill>
                              <span className="tw:ml-auto auth-demo-hint tw:font-medium" style={{ fontSize: '0.5625rem', color: 'var(--muted-foreground)' }}>Click to autofill</span>
                            </div>
                            <p className="tw:mb-0" style={{ fontSize: '0.6875rem', color: 'var(--muted-foreground)' }}>
                              <span className="tw:font-mono" style={{ color: 'var(--foreground)' }}>visual.instructor@bisu.edu.ph</span>
                              {' / '}
                              <span className="tw:font-mono" style={{ color: 'var(--foreground)' }}>VisualTest123!</span>
                            </p>
                          </button>

                          <button
                            type="button"
                            aria-label="Fill administrator demo account"
                            onClick={() => { setEmail('visual.admin@bisu.edu.ph'); setPassword('VisualTest123!') }}
                            className="auth-demo-card tw:bg-card tw:rounded-lg tw:border tw:p-4 tw:text-left tw:w-full tw:bg-success tw:border-border"
                          >
                            <div className="tw:flex tw:items-center tw:gap-2 tw:mb-1">
                              <Shield size={14} className="tw:text-success-foreground" />
                              <Pill color="success" size="sm" uppercase>Admin demo</Pill>
                              <span className="tw:ml-auto auth-demo-hint tw:font-medium" style={{ fontSize: '0.5625rem', color: 'var(--muted-foreground)' }}>Click to autofill</span>
                            </div>
                            <p className="tw:mb-0" style={{ fontSize: '0.6875rem', color: 'var(--muted-foreground)' }}>
                              <span className="tw:font-mono" style={{ color: 'var(--foreground)' }}>visual.admin@bisu.edu.ph</span>
                              {' / '}
                              <span className="tw:font-mono" style={{ color: 'var(--foreground)' }}>VisualTest123!</span>
                            </p>
                          </button>
                        </div>
                      )}

                      {/* Sign In / Sign Up form */}
                      {notice && <p role="status" className="tw:rounded-lg tw:p-3 tw:bg-success tw:text-success-foreground">{notice}</p>}
                      <form onSubmit={mode === 'signin' ? handleSignIn : event => { focusNextHeading.current = true; void handleSignUp(event) }} className="tw:flex tw:flex-col tw:gap-6">
                        {mode === 'signup' && <fieldset><legend className="tw:text-sm tw:font-semibold">Register as</legend><div className="tw:flex tw:gap-6">
                          {(['student', 'instructor'] as const).map(type => <label key={type} className="tw:flex tw:items-center tw:gap-2 tw:text-sm"><input className="ds-native-check" type="radio" name="registration-account-type" checked={accountType === type} onChange={() => setAccountType(type)} disabled={loading} />{type === 'student' ? 'Student' : 'Instructor'}</label>)}
                        </div></fieldset>}
                        {mode === 'signup' && (
                          <div>
                            <label htmlFor="signup-full-name-input" className="tw:block tw:uppercase tw:font-semibold tw:mb-2" style={fieldLabelStyle}>
                              Full Name
                            </label>
                            <InputBase
                              id="signup-full-name-input"
                              ref={fullNameInputRef}
                              name="full-name"
                              autoComplete="name"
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
                          <label htmlFor="auth-email-input" className="tw:block tw:uppercase tw:font-semibold tw:mb-2" style={fieldLabelStyle}>
                            Email
                          </label>
                          <InputBase
                            id="auth-email-input"
                            name="email"
                            autoComplete="username"
                            spellCheck={false}
                            icon={Mail}
                            type="email"
                            placeholder="you@bisu.edu.ph"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                          />
                        </div>

                        <div>
                          <label htmlFor="auth-password-input" className="tw:block tw:uppercase tw:font-semibold tw:mb-2" style={fieldLabelStyle}>
                            Password
                          </label>
                          <div className="tw:relative">
                            <InputBase
                              id="auth-password-input"
                              ref={passwordInputRef}
                              name="password"
                              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                              aria-describedby={mode === 'signup' ? 'auth-password-help' : undefined}
                              icon={Lock}
                              style={{ paddingRight: '3rem' }}
                              type={showPassword ? 'text' : 'password'}
                              placeholder="Enter your password"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="auth-eye-toggle tw:absolute tw:flex tw:items-center tw:justify-center tw:rounded-md tw:p-1"
                              style={{ right: '0.125rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--muted-foreground)', minWidth: 44, minHeight: 44 }}
                              aria-label={showPassword ? 'Hide password' : 'Show password'}
                              aria-pressed={showPassword}
                            >
                              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                          </div>
                        </div>

                        {mode === 'signup' && <p id="auth-password-help" className="tw:text-sm tw:mt-2 tw:mb-0">Use at least 6 characters. A longer, unique password is better.</p>}
                        {mode === 'signin' && (
                          <div className="tw:flex tw:justify-end">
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
                            role="alert"
                            className="tw:flex tw:items-start tw:gap-2 tw:rounded-xl tw:px-4 tw:py-2 tw:border tw:bg-destructive/10 tw:border-destructive tw:text-destructive"
                            style={{ fontSize: '0.75rem', transition: 'background-color .2s ease, border-color .2s ease, color .2s ease' }}
                          >
                            <span>{error}</span>
                          </div>
                        )}

                        <Button
                          type="submit"
                          color="primary"
                          size="md"
                          isLoading={loading}
                          isDisabled={loading}
                          iconTrailing={ArrowRight}
                          className="tw:w-full"
                        >
                          {mode === 'signin' ? 'Sign In' : 'Create Account'}
                        </Button>
                      </form>

                      {/* Footer */}
                      <div className="tw:mt-6 tw:pt-6 tw:border-t" style={{ borderColor: 'var(--border)' }}>
                        <p className="tw:text-center tw:mb-0" style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>
                          {mode === 'signin' ? (
                            <>New to DevSched?{' '}
                              <Button
                                type="button"
                                color="link-color"
                                size="sm"
                                style={{ fontSize: '0.75rem', fontWeight: 600 }}
                                onClick={() => openAuth('signup')}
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
                                onClick={() => openAuth('signin')}
                              >
                                Sign in
                              </Button>
                            </>
                          )}
                        </p>
                        <p className="tw:text-center tw:mb-0 tw:mt-4" style={{ fontSize: '0.625rem', color: 'var(--muted-foreground)' }}>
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
