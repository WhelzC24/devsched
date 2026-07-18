import { Navigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'

type Props = {
  children: React.ReactNode
  roles?: Array<'student' | 'instructor' | 'admin'>
}

export default function ProtectedRoute({ children, roles }: Props) {
  const { loading, user, needsOnboarding } = useAuth()

  if (loading) return null

  if (!user) return <Navigate to="/auth" replace />

  if (needsOnboarding) return <Navigate to="/auth?onboarding=true" replace />

  if (roles && !roles.includes(user.role ?? 'student')) {
    return <Navigate to="/" replace />
  }

  return children as any
}