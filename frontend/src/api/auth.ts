import { request } from './client'
import type { AuthResponse, LoginRequest, RegisterRequest } from './types'

export const login = (body: LoginRequest) =>
  request<AuthResponse>('/auth/login', { method: 'POST', body })

export const register = (body: RegisterRequest) =>
  request<AuthResponse>('/auth/register', { method: 'POST', body })
