import { Navigate, useLocation } from 'react-router-dom'

export default function PriorityMatrix() {
  const { search, hash } = useLocation()
  const params = new URLSearchParams(search)
  params.delete('view')
  params.set('mode', 'priority')
  return <Navigate to={{ pathname: '/tasks', search: params.toString(), hash }} replace />
}
