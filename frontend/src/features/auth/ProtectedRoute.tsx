import type { ReactNode } from 'react'
import ErrorState from '../../components/ErrorState'
import Spinner from '../../components/Spinner'
import { useAuth } from './useAuth'

interface ProtectedRouteProps {
  children: ReactNode
  /** Shown to signed-out users, normally the login page. */
  fallback: ReactNode
}

export default function ProtectedRoute({ children, fallback }: ProtectedRouteProps) {
  const { status, retry, logout } = useAuth()

  if (status === 'anonymous') return fallback

  if (status === 'loading') {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="mx-auto max-w-lg space-y-3 p-6 text-center">
        <ErrorState message="We could not check your session." onRetry={retry} />
        <button type="button" onClick={logout} className="cursor-pointer text-sm underline">
          Sign out
        </button>
      </div>
    )
  }

  return children
}
