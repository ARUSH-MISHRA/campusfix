import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { PageLoader } from './ui'

/** Only lets a logged-in user with the right role see the page. */
export default function ProtectedRoute({ role, children }) {
  const { user, checking } = useAuth()
  const location = useLocation()

  if (checking && !user) return <PageLoader label="Checking your session..." />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (role && user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin' : '/student'} replace />
  return children
}
