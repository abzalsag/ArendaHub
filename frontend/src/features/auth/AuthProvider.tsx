import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import * as authApi from '../../api/auth'
import { ApiError, setUnauthorizedHandler } from '../../api/client'
import * as usersApi from '../../api/users'
import type { AuthResponse, LoginRequest, RegisterRequest } from '../../api/types'
import { AuthContext } from './authContext'
import type { AuthContextValue, AuthStatus } from './authContext'
import { tokenStorage } from './tokenStorage'

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(() => tokenStorage.get())
  const [user, setUser] = useState<AuthContextValue['user']>(null)
  const [hasError, setHasError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  const logout = useCallback(() => {
    tokenStorage.clear()
    setToken(null)
    setUser(null)
    setHasError(false)
  }, [])

  const startSession = useCallback((session: AuthResponse) => {
    tokenStorage.set(session.token)
    setToken(session.token)
    setUser(session.user)
    setHasError(false)
  }, [])

  useEffect(() => {
    // A late 401 for an old token must not end a newer session.
    setUnauthorizedHandler((rejected) => {
      if (rejected === tokenStorage.get()) logout()
    })
    return () => setUnauthorizedHandler(undefined)
  }, [logout])

  // Restores the session after a page reload.
  useEffect(() => {
    if (!token || user) return
    const controller = new AbortController()

    usersApi
      .getMe(token, controller.signal)
      .then(setUser)
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        // Checked here too: child effects can run before the handler is registered.
        if (error instanceof ApiError && error.status === 401) logout()
        else setHasError(true)
      })

    return () => controller.abort()
  }, [token, user, attempt, logout])

  const login = useCallback(
    async (credentials: LoginRequest) => startSession(await authApi.login(credentials)),
    [startSession],
  )

  const register = useCallback(
    async (data: RegisterRequest) => startSession(await authApi.register(data)),
    [startSession],
  )

  const retry = useCallback(() => {
    setHasError(false)
    setAttempt((value) => value + 1)
  }, [])

  const status: AuthStatus = !token
    ? 'anonymous'
    : user
      ? 'authenticated'
      : hasError
        ? 'error'
        : 'loading'

  const value = useMemo(
    () => ({ status, user, token, login, register, logout, retry }),
    [status, user, token, login, register, logout, retry],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
