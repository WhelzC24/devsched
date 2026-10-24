import { Link, Navigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'

type Props = {
  children: React.ReactNode
  roles?: Array<'student' | 'instructor' | 'admin'>
}

export default function ProtectedRoute({ children, roles }: Props) {
  const { loading, user, needsOnboarding, admission, admissionLoading } = useAuth()

  if (loading) return null

  if (!user) return <Navigate to="/auth" replace />

  if (admissionLoading && !admission) return <div className="p-4"><p role="status">Checking account access...</p><Link to="/account-status">Account status and sign out</Link></div>
  if (!admission || admission.state !== 'active' || !user.role || needsOnboarding) return <Navigate to="/account-status" replace />

  if (roles && !roles.includes(user.role ?? 'student')) {
    return <Navigate to="/" replace />
  }

  return children
}
