import { request } from './client'
import type { ApiPublicUser, ApiUser, UpdateProfileRequest } from './types'

export const getMe = (token: string, signal?: AbortSignal) =>
  request<ApiUser>('/users/me', { token, signal })

export const updateMe = (token: string, body: UpdateProfileRequest) =>
  request<ApiUser>('/users/me', { method: 'PATCH', body, token })

export const getUser = (id: string) =>
  request<ApiPublicUser>(`/users/${encodeURIComponent(id)}`)
