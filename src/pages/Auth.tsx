import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AuthLoading from '../components/AuthLoading'
import DevSchedIcon from '../components/DevSchedIcon'
import { Loader2, GraduationCap, Shield, UserCheck, Mail, Lock, Eye, EyeOff, ArrowRight, CheckCircle2, BookOpen, Hash, ChevronRight, CircleCheck } from 'lucide-react'

export default function Auth() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin')
  const [showPassword, setShowPassword] = useState(false)
  const [fullName, setFullName] = useState('')
  const [resetSent, setResetSent] = useState(false)
  const showDemoCredentials = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_CREDENTIALS === 'true'

  // Post-signup onboarding flow
  const [signupStep, setSignupStep] = useState<'form' | 'role' | 'student-id'>('form')
  const [selectedRole, setSelectedRole] = useState<'student' | 'instructor' | null>(null)
  const [studentId, setStudentId] = useState('')
  const [pendingUserId, setPendingUserId] = useState<string | null>(null)

  // Detect OAuth onboarding redirect
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('onboarding') === 'true') {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user) {
          setPendingUserId(session.user.id)
          setSignupStep('role')
        }
      })
    }
  }, [])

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

    // If session exists (auto-confirm enabled), go to role picker
    if (signUpData.session?.user) {
      setPendingUserId(signUpData.session.user.id)
      setSignupStep('role')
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
    if (!selectedRole || !pendingUserId) return
    setLoading(true)
    setError('')

    const updates: Record<string, unknown> = { role: selectedRole, onboarding_completed: true }

    if (selectedRole === 'student') {
      if (!studentId.trim()) {
        setLoading(false)
        setError('Please enter your student ID.')
        return
      }
      updates.student_id = studentId.trim()
    }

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

    if (selectedRole === 'instructor') {
      navigate('/instructor-dashboard', { replace: true })
    } else {
      navigate('/', { replace: true })
    }
  }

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
    setResetSent(true)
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

  async function handleBisuSso() {
    window.open('https://bisu.edu.ph', '_blank')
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
              Scheduling, task tracking, and project collaboration — built for BISU Calape.
            </p>
          </div>
        </div>

        {/* Right: Auth form */}
        <div className="flex w-full lg:w-[45%] items-center justify-center px-6 py-12 relative">
          <div className="auth-form-card w-full max-w-[400px] relative z-10">
            {/* Mobile logo */}
            <div className="flex items-center gap-3 mb-8 justify-center lg:hidden">
              <DevSchedIcon size={40} variant="primary" />
              <div className="text-xl font-bold text-deep-50 tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
                Dev<span className="text-accent">Sched</span>
              </div>
            </div>

            {/* Header */}
            <div className="mb-7 text-center lg:text-left">
              {signupStep === 'role' && (
                <>
                  <div className="flex items-center gap-2 mb-3 justify-center lg:justify-start">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald/10 text-emerald text-[10px] font-bold">1</span>
                    <span className="text-[10px] text-deep-400 uppercase tracking-wider font-semibold">Step 1 of 2</span>
                  </div>
                  <h2 className="text-2xl font-bold text-deep-50 mb-1.5" style={{ fontFamily: 'var(--font-display)' }}>Pick your role</h2>
                  <p className="text-sm text-deep-300">How will you be using DevSched?</p>
                </>
              )}
              {signupStep === 'student-id' && (
                <>
                  <div className="flex items-center gap-2 mb-3 justify-center lg:justify-start">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald/10 text-emerald text-[10px] font-bold">✓</span>
                    <span className="text-[10px] text-deep-400 uppercase tracking-wider font-semibold">Step 1 complete</span>
                    <span className="mx-1 text-deep-400">·</span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent/10 text-accent text-[10px] font-bold">2</span>
                    <span className="text-[10px] text-deep-400 uppercase tracking-wider font-semibold">Step 2 of 2</span>
                  </div>
                  <h2 className="text-2xl font-bold text-deep-50 mb-1.5" style={{ fontFamily: 'var(--font-display)' }}>Student ID</h2>
                  <p className="text-sm text-deep-300">Enter your BISU student ID number</p>
                </>
              )}
              {signupStep === 'form' && mode === 'signin' && (
                <>
                  <h2 className="text-2xl font-bold text-deep-50 mb-1.5" style={{ fontFamily: 'var(--font-display)' }}>Welcome back</h2>
                  <p className="text-sm text-deep-300">Sign in to continue to your dashboard</p>
                </>
              )}
              {signupStep === 'form' && mode === 'signup' && (
                <>
                  <h2 className="text-2xl font-bold text-deep-50 mb-1.5" style={{ fontFamily: 'var(--font-display)' }}>Create an account</h2>
                  <p className="text-sm text-deep-300">Get started with DevSched in seconds</p>
                </>
              )}
              {signupStep === 'form' && mode === 'reset' && (
                <>
                  <h2 className="text-2xl font-bold text-deep-50 mb-1.5" style={{ fontFamily: 'var(--font-display)' }}>Reset password</h2>
                  <p className="text-sm text-deep-300">We'll send you a reset link</p>
                </>
              )}
            </div>

            {/* Mode tabs — hidden during onboarding */}
            {signupStep === 'form' && (
              <div className="flex gap-1 mb-6 p-1 rounded-xl bg-surface-warm/60 border border-border-cream">
                {([{ id: 'signin', label: 'Sign In' }, { id: 'signup', label: 'Register' }, { id: 'reset', label: 'Reset' }] as const).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => { setMode(m.id); setError(''); setResetSent(false) }}
                    className={`flex-1 py-2.5 text-xs font-semibold rounded-lg transition-all duration-200 ${
                      mode === m.id
                        ? 'bg-surface shadow-sm text-deep-100 ring-1 ring-black/5'
                        : 'text-deep-400 hover:text-deep-200 hover:bg-surface-warm/40'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}

            {/* Demo credentials - hidden during onboarding */}
            {signupStep === 'form' && mode === 'signin' && showDemoCredentials && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('visual.student@bisu.edu.ph')
                    setPassword('VisualTest123!')
                  }}
                  className="mb-5 w-full rounded-xl border border-dashed border-amber/30 bg-amber/5 px-4 py-3 text-left transition-all duration-200 hover:border-amber/50 hover:bg-amber/8 active:scale-[0.99] group"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <BookOpen className="h-3.5 w-3.5 text-amber" />
                    <p className="text-[10px] font-semibold text-amber uppercase tracking-wider">Demo Account</p>
                    <span className="ml-auto text-[9px] text-deep-400 font-medium opacity-0 group-hover:opacity-100 transition-opacity">Click to autofill</span>
                  </div>
                  <p className="text-[11px] text-deep-300">
                    <span className="font-mono text-deep-200">visual.student@bisu.edu.ph</span>
                    {' / '}
                    <span className="font-mono text-deep-200">VisualTest123!</span>
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('visual.instructor@bisu.edu.ph')
                    setPassword('VisualTest123!')
                  }}
                  className="mb-5 w-full rounded-xl border border-dashed border-violet-400/30 bg-violet-500/5 px-4 py-3 text-left transition-all duration-200 hover:border-violet-400/50 hover:bg-violet-500/8 active:scale-[0.99] group"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <GraduationCap className="h-3.5 w-3.5 text-violet-500" />
                    <p className="text-[10px] font-semibold text-violet-500 uppercase tracking-wider">Instructor Demo</p>
                    <span className="ml-auto text-[9px] text-deep-400 font-medium opacity-0 group-hover:opacity-100 transition-opacity">Click to autofill</span>
                  </div>
                  <p className="text-[11px] text-deep-300">
                    <span className="font-mono text-deep-200">visual.instructor@bisu.edu.ph</span>
                    {' / '}
                    <span className="font-mono text-deep-200">VisualTest123!</span>
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('visual.admin@bisu.edu.ph')
                    setPassword('VisualTest123!')
                  }}
                  className="mb-5 w-full rounded-xl border border-dashed border-emerald-500/30 bg-emerald-500/5 px-4 py-3 text-left transition-all duration-200 hover:border-emerald-500/50 hover:bg-emerald-500/8 active:scale-[0.99] group"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Shield className="h-3.5 w-3.5 text-emerald-500" />
                    <p className="text-[10px] font-semibold text-emerald-500 uppercase tracking-wider">Admin Demo</p>
                    <span className="ml-auto text-[9px] text-deep-400 font-medium opacity-0 group-hover:opacity-100 transition-opacity">Click to autofill</span>
                  </div>
                  <p className="text-[11px] text-deep-300">
                    <span className="font-mono text-deep-200">visual.admin@bisu.edu.ph</span>
                    {' / '}
                    <span className="font-mono text-deep-200">VisualTest123!</span>
                  </p>
                </button>
              </>
            )}

            {/* ── Onboarding: Step 1 — Role Selection ── */}
            {signupStep === 'role' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedRole('student')}
                    className={`relative flex flex-col items-center gap-3 rounded-xl border-2 px-4 py-6 transition-all duration-200 group ${
                      selectedRole === 'student'
                        ? 'border-accent bg-accent/5 shadow-sm shadow-accent/10'
                        : 'border-border-warm bg-surface-warm/30 hover:border-deep-400/30 hover:bg-surface-warm/50'
                    }`}
                  >
                    {selectedRole === 'student' && (
                      <span className="absolute top-2.5 right-2.5">
                        <CircleCheck className="h-4 w-4 text-accent" />
                      </span>
                    )}
                    <div className={`flex h-12 w-12 items-center justify-center rounded-xl transition-colors ${
                      selectedRole === 'student' ? 'bg-accent/10 text-accent' : 'bg-deep-700/40 text-deep-300 group-hover:text-deep-200'
                    }`}>
                      <GraduationCap className="h-6 w-6" />
                    </div>
                    <div className="text-center">
                      <div className={`text-sm font-semibold ${selectedRole === 'student' ? 'text-deep-50' : 'text-deep-200'}`}>Student</div>
                      <div className="text-[10px] text-deep-400 mt-0.5">Track coursework & projects</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedRole('instructor')}
                    className={`relative flex flex-col items-center gap-3 rounded-xl border-2 px-4 py-6 transition-all duration-200 group ${
                      selectedRole === 'instructor'
                        ? 'border-accent bg-accent/5 shadow-sm shadow-accent/10'
                        : 'border-border-warm bg-surface-warm/30 hover:border-deep-400/30 hover:bg-surface-warm/50'
                    }`}
                  >
                    {selectedRole === 'instructor' && (
                      <span className="absolute top-2.5 right-2.5">
                        <CircleCheck className="h-4 w-4 text-accent" />
                      </span>
                    )}
                    <div className={`flex h-12 w-12 items-center justify-center rounded-xl transition-colors ${
                      selectedRole === 'instructor' ? 'bg-accent/10 text-accent' : 'bg-deep-700/40 text-deep-300 group-hover:text-deep-200'
                    }`}>
                      <UserCheck className="h-6 w-6" />
                    </div>
                    <div className="text-center">
                      <div className={`text-sm font-semibold ${selectedRole === 'instructor' ? 'text-deep-50' : 'text-deep-200'}`}>Instructor</div>
                      <div className="text-[10px] text-deep-400 mt-0.5">Manage sections & grades</div>
                    </div>
                  </button>
                </div>

                {error && (
                  <div className="rounded-xl bg-rose/8 border border-rose/15 px-4 py-3 text-xs text-rose">
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (!selectedRole) { setError('Please select your role to continue.'); return }
                    setError('')
                    if (selectedRole === 'instructor') {
                      handleCompleteOnboarding()
                    } else {
                      setSignupStep('student-id')
                    }
                  }}
                  disabled={loading}
                  className="btn btn-primary w-full py-3 text-sm flex items-center justify-center gap-2 group"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ChevronRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform duration-200" />
                  )}
                  <span>{loading ? 'Setting up...' : selectedRole === 'instructor' ? 'Go to Dashboard' : 'Continue'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const params = new URLSearchParams(window.location.search)
                    if (params.get('onboarding') === 'true') {
                      supabase.auth.signOut().then(() => { window.location.href = '/auth' })
                    } else {
                      setSignupStep('form'); setMode('signup'); setSelectedRole(null); setError('')
                    }
                  }}
                  className="btn btn-ghost w-full text-xs py-2 text-deep-400"
                >
                  {new URLSearchParams(window.location.search).get('onboarding') === 'true'
                    ? '← Sign out'
                    : '← Back to sign up'
                  }
                </button>
              </div>
            )}

            {/* ── Onboarding: Step 2 — Student ID ── */}
            {signupStep === 'student-id' && (
              <div className="space-y-4">
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-deep-400 mb-1.5 block">
                    Student ID Number
                  </label>
                  <div className="relative">
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-deep-400" />
                    <input
                      className="input-field pl-10"
                      type="text"
                      placeholder="e.g., 2024-00001"
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      autoFocus
                    />
                  </div>
                  <p className="text-[10px] text-deep-400 mt-1.5">Your official BISU student identification number</p>
                </div>

                {error && (
                  <div className="rounded-xl bg-rose/8 border border-rose/15 px-4 py-3 text-xs text-rose">
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCompleteOnboarding}
                  disabled={loading}
                  className="btn btn-primary w-full py-3 text-sm flex items-center justify-center gap-2 group"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform duration-200" />
                  )}
                  <span>{loading ? 'Setting up...' : 'Complete Setup'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setSignupStep('role'); setStudentId(''); setError('') }}
                  className="btn btn-ghost w-full text-xs py-2 text-deep-400"
                >
                  ← Back to role selection
                </button>
              </div>
            )}

            {/* ── Standard auth forms (hidden during onboarding) ── */}
            {signupStep === 'form' && (
              <>
            {/* Sign In / Sign Up form */}
            {(mode === 'signin' || mode === 'signup') && !resetSent && (
              <form onSubmit={mode === 'signin' ? handleSignIn : handleSignUp} className="space-y-4">
                {mode === 'signup' && (
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-deep-400 mb-1.5 block">
                      Full Name
                    </label>
                    <div className="relative">
                      <UserCheck className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-deep-400" />
                      <input
                        className="input-field pl-10"
                        type="text"
                        placeholder="e.g., Juan Dela Cruz"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required={mode === 'signup'}
                      />
                    </div>
                  </div>
                )}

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

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-deep-400 mb-1.5 block">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-deep-400" />
                    <input
                      className="input-field pl-10 pr-10"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-deep-400 hover:text-deep-200 transition-colors p-0.5"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {mode === 'signin' && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => { setMode('reset'); setError('') }}
                      className="text-xs text-accent hover:text-accent-dark transition-colors font-medium"
                    >
                      Forgot password?
                    </button>
                  </div>
                )}

                {error && (
                  <div className={`flex items-start gap-2.5 rounded-xl px-4 py-3 text-xs transition-all duration-300 ${
                    error.includes('created') || error.includes('Check your email')
                      ? 'bg-emerald/8 border border-emerald/20 text-emerald-dark'
                      : 'bg-rose/8 border border-rose/15 text-rose'
                  }`}>
                    {error.includes('created') || error.includes('Check your email')
                      ? <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
                      : null
                    }
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="btn btn-primary w-full py-3 text-sm flex items-center justify-center gap-2 group"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform duration-200" />
                  )}
                  <span>
                    {loading
                      ? 'Please wait...'
                      : mode === 'signin' ? 'Sign In' : 'Create Account'
                    }
                  </span>
                </button>
              </form>
            )}

            {/* Reset password form */}
            {mode === 'reset' && !resetSent && (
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
            )}

            {/* Reset sent confirmation */}
            {resetSent && (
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
                  onClick={() => setMode('signin')}
                  className="btn btn-ghost text-xs px-6 py-2.5 inline-flex items-center gap-2"
                >
                  <ArrowRight className="h-3.5 w-3.5 rotate-180" />
                  Back to Sign In
                </button>
              </div>
            )}

            {/* Social login — shown on sign-in and register */}
            {(mode === 'signin' || mode === 'signup') && !resetSent && (
              <div className="mt-7">
                <div className="relative mb-5">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-border-warm" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-surface px-4 text-deep-400 font-medium">or continue with</span>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={handleBisuSso}
                    disabled={loading}
                    className="btn btn-ghost flex-1 py-2.5 text-xs flex items-center justify-center gap-2"
                  >
                    <Shield className="h-4 w-4" />
                    BISU SSO
                  </button>
                  <button
                    onClick={handleGoogleSignIn}
                    disabled={loading}
                    className="btn btn-ghost flex-1 py-2.5 text-xs flex items-center justify-center gap-2"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                    Google
                  </button>
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="mt-8 pt-6 border-t border-border-cream">
              <p className="text-center text-xs text-deep-400">
                {mode === 'signin' ? (
                  <>New to DevSched?{' '}
                    <button onClick={() => { setMode('signup'); setError('') }} className="text-accent hover:text-accent-dark transition-colors font-semibold">
                      Create an account
                    </button>
                  </>
                ) : mode === 'signup' ? (
                  <>Already have an account?{' '}
                    <button onClick={() => { setMode('signin'); setError('') }} className="text-accent hover:text-accent-dark transition-colors font-semibold">
                      Sign in
                    </button>
                  </>
                ) : (
                  <button onClick={() => setMode('signin')} className="text-accent hover:text-accent-dark transition-colors font-semibold inline-flex items-center gap-1.5">
                    <ArrowRight className="h-3.5 w-3.5 rotate-180" />
                    Back to Sign In
                  </button>
                )}
              </p>
              <p className="text-center text-[10px] text-deep-400/60 mt-3">
                DevSched v1.0 — BISU Calape Campus
              </p>
            </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>

    {loading && <AuthLoading />}
    </>
  )
}
