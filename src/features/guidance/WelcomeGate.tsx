import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import type { Role } from '../../components/navConfig'
import useAuth from '../../hooks/useAuth'
import { readWelcomeState, safeGuidanceReturnTo } from './guidance'
import { hasWelcomeCompletionInSession } from './welcomeSession'

export default function WelcomeGate({ children, storage }: { children: ReactNode; storage?: Storage }) {
  const { loading, user } = useAuth()
  const location = useLocation()

  if (loading || !user || location.pathname === '/welcome') return null

  const role = (user.role ?? 'student') as Role
  const welcome = readWelcomeState(user.id, storage)
  if (welcome.seen || hasWelcomeCompletionInSession(user.id)) return <>{children}</>

  const returnTo = safeGuidanceReturnTo(`${location.pathname}${location.search}`, role)
  const params = new URLSearchParams({ returnTo })
  return <Navigate to={`/welcome?${params.toString()}`} replace />
}
