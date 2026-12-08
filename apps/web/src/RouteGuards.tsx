import { Navigate, Outlet } from 'react-router'
import { useAuth } from './AuthContext.tsx'

// Only for signed-in users
export function ProtectedRoute() {
  const { status } = useAuth()

  if (status === 'loading') return null
  if (status === 'unauthenticated') return <Navigate to="/signin" replace />

  return <Outlet />
}

// Only for signed-out users
export function GuestRoute() {
  const { status } = useAuth()

  if (status === 'loading') return null
  if (status === 'authenticated') return <Navigate to="/home" replace />

  return <Outlet />
}