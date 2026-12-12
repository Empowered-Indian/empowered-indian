import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { ShieldX } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface ProtectedRouteProps {
  children: ReactNode
  requireAdmin?: boolean
}

const ProtectedRoute = ({ children, requireAdmin = false }: ProtectedRouteProps) => {
  const { loading, isAuthenticated, isAdmin } = useAuth()
  const location = useLocation()

  // Show loading while checking authentication
  if (loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4" role="status">
        <div
          className="h-10 w-10 animate-spin rounded-full border-[3px] border-border border-t-primary"
          aria-hidden="true"
        />
        <p className="text-muted-foreground">Checking authentication...</p>
      </div>
    )
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated()) {
    // Redirect to global login route; keep attempted location for post-login return
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Admin access required but user is not an admin
  if (requireAdmin && !isAdmin()) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 p-8 text-center">
        <ShieldX className="h-14 w-14 text-destructive" aria-hidden="true" />
        <h2 className="mb-2 text-2xl text-foreground">Access Denied</h2>
        <p className="mb-6 text-muted-foreground">
          You don't have permission to access this area. Admin privileges required.
        </p>
        <Button onClick={() => window.history.back()}>Go Back</Button>
      </div>
    )
  }

  return children
}

export default ProtectedRoute
