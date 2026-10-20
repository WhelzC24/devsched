import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import useAuth from '../../hooks/useAuth'
import { consumeOAuthRedirectError } from '../../lib/oauthRedirectError'
import { authErrorMessage } from './authErrors'
import { startGoogleSignIn } from './googleOAuth'
import { studentIdValidationError } from './onboarding'

export type AuthMode = 'signin' | 'signup'
type SignupStep = 'form' | 'student-id'

export function useAuthFlow() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [flipDirection, setFlipDirection] = useState<1 | -1>(1)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(() => consumeOAuthRedirectError() ?? '')
  const [mode, setMode] = useState<AuthMode>('signin')
  const [showPassword, setShowPassword] = useState(false)
  const [fullName, setFullName] = useState('')
  const [signupStep, setSignupStep] = useState<SignupStep>('form')
  const [studentId, setStudentId] = useState('')
  const [pendingUserId, setPendingUserId] = useState<string | null>(null)
  const [pendingSignInId, setPendingSignInId] = useState<string | null>(null)
  const studentIdInputRef = useRef<HTMLInputElement>(null)
  const onboardingParam = new URLSearchParams(window.location.search).get('onboarding') === 'true'

  useEffect(() => {
    if (!onboardingParam) return
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session?.user) return
      setPendingUserId(session.user.id)
      setSignupStep('student-id')
    })
  }, [onboardingParam])

  useEffect(() => {
    if (signupStep === 'student-id') studentIdInputRef.current?.focus()
  }, [signupStep])

  useEffect(() => {
    if (!pendingSignInId || user?.id !== pendingSignInId) return
    navigate('/', { replace: true })
  }, [navigate, pendingSignInId, user?.id])

  async function handleSignIn(event: FormEvent) {
    event.preventDefault()
    if (loading) return
    setError('')
    setLoading(true)
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password })
      if (signInError) throw signInError
      if (!data.user) throw new Error('Missing authenticated account')
      setPendingSignInId(data.user.id)
    } catch (failure) {
      setLoading(false)
      setError(authErrorMessage(failure, navigator.onLine))
    }
  }

  async function handleSignUp(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (!fullName.trim()) {
      setError('Please enter your full name.')
      return
    }
    setLoading(true)
    const { data, error: signUpError } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName.trim() } } })
    setLoading(false)
    if (signUpError) {
      setError(signUpError.message)
      return
    }
    if (data.session?.user) {
      setPendingUserId(data.session.user.id)
      setSignupStep('student-id')
      return
    }
    localStorage.setItem('devsched-pending-onboarding', JSON.stringify({ email }))
    setMode('signin')
    setFullName('')
    setError('Account created! Check your email to confirm, then sign in to complete setup.')
  }

  async function handleCompleteOnboarding() {
    if (!pendingUserId) return
    setLoading(true)
    setError('')
    const normalizedStudentId = studentId.trim()
    const validationError = studentIdValidationError(normalizedStudentId)
    if (validationError) {
      setLoading(false)
      setError(validationError)
      return
    }
    const { error: updateError } = await supabase.from('profiles').update({ onboarding_completed: true, student_id: normalizedStudentId }).eq('id', pendingUserId)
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
    const { error: oauthError } = await startGoogleSignIn(window.location.origin)
    setLoading(false)
    if (oauthError) setError(oauthError.message)
  }

  function switchMode(next: AuthMode) {
    if (next === mode) return
    setMode(next)
    setError('')
  }

  function returnToSignUp() {
    setSignupStep('form')
    setMode('signup')
    setStudentId('')
    setError('')
  }

  return { email, error, flipDirection, fullName, handleCompleteOnboarding, handleGoogleSignIn, handleSignIn, handleSignUp, loading, mode, onboardingParam, password, returnToSignUp, setEmail, setError, setFlipDirection, setFullName, setMode, setPassword, setShowPassword, setStudentId, showPassword, signupStep, studentId, studentIdInputRef, switchMode }
}
