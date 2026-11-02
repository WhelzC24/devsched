import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import useAuth from '../../hooks/useAuth'
import { consumeOAuthRedirectError } from '../../lib/oauthRedirectError'
import { authErrorMessage } from './authErrors'
import { startGoogleSignIn } from './googleOAuth'
import { postAuthDestination } from './courseJoinIntent'
import { studentIdValidationError } from './onboarding'
import { getCurrentProfile } from '../../lib/profilePii'
import { completeStudentSetup } from './accountAdmission'
import { hasSeenAuthIntro, markAuthIntroSeen, readAuthView, readPendingSignup, savePendingSignup, saveSetupIntent, type AuthView } from './authView'

export type AuthMode = 'signin' | 'signup'
type SignupStep = 'form' | 'student-id'

export function useAuthFlow() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { user, needsOnboarding, loading: authLoading, admissionLoading, profileLoading, recoveryAccountId } = useAuth()
  const [initialPending] = useState(readPendingSignup)
  const [flipDirection, setFlipDirection] = useState<1 | -1>(1)
  const [email, setEmail] = useState(initialPending?.email ?? '')
  const [fullName, setFullName] = useState('')
  const [accountType, setAccountType] = useState<'student' | 'instructor'>(initialPending?.accountType || 'student')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(() => consumeOAuthRedirectError() ?? '')
  const [notice, setNotice] = useState(() => params.get('notice') === 'password-updated' ? 'Your password was updated. Sign in with your new password.' : '')
  const [studentId, setStudentId] = useState('')
  const [pendingUserId, setPendingUserId] = useState<string | null>(null)
  const [pendingSignInId, setPendingSignInId] = useState<string | null>(null)
  const [setupSaved, setSetupSaved] = useState(false)
  const [resendAt, setResendAt] = useState(initialPending?.resendAt ?? 0)
  const [now, setNow] = useState(Date.now)
  const requestInFlight = useRef(false)
  const studentIdInputRef = useRef<HTMLInputElement>(null)
  const passwordInputRef = useRef<HTMLInputElement>(null)
  const fullNameInputRef = useRef<HTMLInputElement>(null)
  const onboardingParam = params.get('onboarding') === 'true'
  const callbackError = params.has('code') && authLoading === false && !user
    ? 'This sign-in link could not be completed. Open it in the same browser where you requested it, or request a new link using Forgot password.'
    : ''
  const view = readAuthView(params.toString()) ?? (hasSeenAuthIntro() ? 'signin' : 'intro')
  const mode: AuthMode = view === 'signup' ? 'signup' : 'signin'
  const [credentials, setCredentials] = useState({ view, password: '', visible: false })
  // History navigation must discard drafts as well as explicit form switches.
  if (credentials.view !== view) setCredentials({ view, password: '', visible: false })
  const password = credentials.view === view ? credentials.password : ''
  const showPassword = credentials.view === view && credentials.visible
  const setPassword = (value: string) => setCredentials(previous => ({ ...previous, view, password: value }))
  const setShowPassword = (visible: boolean) => setCredentials(previous => ({ ...previous, view, visible }))
  const signupStep: SignupStep = onboardingParam ? 'student-id' : 'form'
  const showIntro = view === 'intro' && !onboardingParam && !error && !callbackError && !notice
  const resendSeconds = Math.max(0, Math.ceil((resendAt - now) / 1000))

  useEffect(() => {
    if (resendAt <= Date.now()) return
    const timer = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= resendAt) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resendAt])

  useEffect(() => {
    if (!onboardingParam) return
    let active = true
    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return
      if (!session?.user) {
        navigate('/auth?view=signin', { replace: true })
        return
      }
      setPendingUserId(session.user.id)
    }).catch(failure => { if (active) setError(authErrorMessage(failure, navigator.onLine)) })
    return () => { active = false }
  }, [onboardingParam, navigate])

  // A completed password sign-in can outlive this document (for example a
  // service-worker reload). Resume its stored session without another password.
  // Explicit intro/signup, notices, callbacks and recovery keep their own flow.
  useEffect(() => {
    if (view !== 'signin' || onboardingParam || params.has('code') || error || notice || recoveryAccountId) return
    if (authLoading !== false || admissionLoading !== false || profileLoading !== false) return
    if (user && !pendingSignInId && !pendingUserId) navigate(postAuthDestination(), { replace: true })
  }, [view, onboardingParam, params, error, notice, recoveryAccountId, authLoading, admissionLoading, profileLoading, user, pendingSignInId, pendingUserId, navigate])

  useEffect(() => {
    if (pendingSignInId && user?.id === pendingSignInId) navigate(postAuthDestination(), { replace: true })
    if (setupSaved && user?.id === pendingUserId && needsOnboarding === false) navigate(postAuthDestination(), { replace: true })
  }, [navigate, pendingSignInId, user?.id, setupSaved, pendingUserId, needsOnboarding])

  function changeView(next: AuthView) {
    if (requestInFlight.current) return
    if (next !== 'intro') markAuthIntroSeen()
    setFlipDirection(next === 'signup' ? 1 : -1)
    setPassword('')
    setShowPassword(false)
    setError('')
    setNotice('')
    setParams(previous => {
      const updated = new URLSearchParams(previous)
      updated.set('view', next)
      updated.delete('notice')
      updated.delete('onboarding')
      updated.delete('code')
      return updated
    })
  }

  function beginRequest() {
    if (requestInFlight.current) return false
    requestInFlight.current = true
    setLoading(true)
    setError('')
    setNotice('')
    return true
  }

  function endRequest() {
    requestInFlight.current = false
    setLoading(false)
  }

  async function handleSignIn(event: FormEvent) {
    event.preventDefault()
    if (!beginRequest()) return
    try {
      const { data, error: failure } = await supabase.auth.signInWithPassword({ email, password })
      if (failure) throw failure
      if (!data.user) throw new Error('Missing authenticated account')
      setPendingSignInId(data.user.id)
    } catch (failure) {
      setError(authErrorMessage(failure, navigator.onLine))
      endRequest()
    }
  }

  async function handleSignUp(event: FormEvent) {
    event.preventDefault()
    if (requestInFlight.current) return
    setError('')
    if (!fullName.trim()) {
      setError('Please enter your full name.')
      fullNameInputRef.current?.focus()
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      passwordInputRef.current?.focus()
      return
    }
    if (!beginRequest()) return
    try {
      const { data, error: failure } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName.trim(), account_type_intent: accountType } } })
      if (failure) throw failure
      savePendingSignup({ email, resendAt: 0, accountType })
      setPassword('')
      setShowPassword(false)
      if (data.session?.user) {
        setPendingUserId(data.session.user.id)
        navigate('/account-status', { replace: true })
      } else {
        setParams({ view: 'confirm-email' })
        setNotice('Check your inbox for the next step. If this email already has an account, you can sign in or reset its password.')
      }
    } catch (failure) {
      setError(authErrorMessage(failure, navigator.onLine))
    } finally { endRequest() }
  }

  async function handleResend() {
    if (!email || Date.now() < resendAt || !beginRequest()) return
    let cooldownSeconds = 60
    try {
      const { error: failure } = await supabase.auth.resend({ type: 'signup', email })
      if (failure) throw failure
      setNotice('If confirmation is needed for this address, an email has been requested. Check your inbox and spam folder.')
    } catch (failure) {
      // AuthApiError exposes the server's wait in its message, not response headers.
      const message = failure && typeof failure === 'object' && 'message' in failure ? String(failure.message) : ''
      const serverSeconds = Number(message.match(/\bafter (\d+) seconds?\b/i)?.[1])
      if (Number.isFinite(serverSeconds)) cooldownSeconds = Math.max(60, Math.min(serverSeconds, 86400))
      setError(authErrorMessage(failure, navigator.onLine))
    } finally {
      const next = Date.now() + cooldownSeconds * 1000
      setNow(Date.now())
      setResendAt(next)
      savePendingSignup({ email, resendAt: next, accountType })
      endRequest()
    }
  }

  async function handleCompleteOnboarding() {
    if (!pendingUserId || requestInFlight.current) return
    const normalizedStudentId = studentId.trim()
    const validationError = studentIdValidationError(normalizedStudentId)
    if (validationError) {
      setError(validationError)
      studentIdInputRef.current?.focus()
      return
    }
    if (!beginRequest()) return
    try {
      await completeStudentSetup(normalizedStudentId)
      const saved = await getCurrentProfile()
      if (saved?.id !== pendingUserId || !saved.onboarding_completed) throw new Error('Profile update was not confirmed')
      savePendingSignup(null)
      setSetupSaved(true)
      window.dispatchEvent(new Event('devsched-profile-updated'))
    } catch (failure) {
      setError(authErrorMessage(failure, navigator.onLine))
    } finally { endRequest() }
  }

  async function handleGoogleSignIn() {
    if (!beginRequest()) return
    saveSetupIntent(mode === 'signup' ? accountType : null)
    try {
      const { error: failure } = await startGoogleSignIn(window.location.origin)
      if (failure) throw failure
    } catch (failure) { saveSetupIntent(null); setError(authErrorMessage(failure, navigator.onLine)) }
    finally { endRequest() }
  }

  function switchMode(next: AuthMode) { changeView(next) }
  function returnToSignUp() { changeView('signup'); setStudentId('') }

  return { accountType, setAccountType, email, error: error || callbackError, notice, flipDirection, fullName, handleCompleteOnboarding, handleGoogleSignIn,
    handleSignIn, handleSignUp, handleResend, loading, mode, view, showIntro, onboardingParam, password,
    returnToSignUp, setEmail, setError, setFlipDirection, setFullName, setPassword, setShowPassword,
    setStudentId, showPassword, signupStep, studentId, studentIdInputRef, passwordInputRef, fullNameInputRef,
    switchMode, changeView, resendSeconds, setupSaved, canCompleteOnboarding: Boolean(pendingUserId) }
}
