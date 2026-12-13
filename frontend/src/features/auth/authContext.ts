import { createContext } from 'react'
import type { ApiUser, LoginRequest, RegisterRequest } from '../../api/types'

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous' | 'error'

export interface AuthContextValue {
  status: AuthStatus
  user: ApiUser | null
  token: string | null
  login: (credentials: LoginRequest) => Promise<void>
  register: (data: RegisterRequest) => Promise<void>
  logout: () => void
  /** Repeats the session check after a network or server error. */
  retry: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
