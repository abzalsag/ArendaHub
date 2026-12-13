import type { ApiErrorBody } from './types'

const BASE_URL = import.meta.env.VITE_API_URL || '/api/v1'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields: Record<string, string>

  constructor(
    status: number,
    code: string,
    message: string,
    fields: Record<string, string> = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  token?: string
  signal?: AbortSignal
}

let unauthorizedHandler: ((token: string) => void) | undefined

/** Called when the server rejects a token that was sent with a request. */
export function setUnauthorizedHandler(handler?: (token: string) => void) {
  unauthorizedHandler = handler
}

export async function request<T>(
  path: string,
  { method = 'GET', body, token, signal }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'network_error', 'Cannot reach the server.')
  }

  if (response.status === 204) return undefined as T

  const data: unknown = await response.json().catch(() => undefined)

  if (!response.ok) {
    if (response.status === 401 && token) unauthorizedHandler?.(token)

    const detail = (data as Partial<ApiErrorBody> | undefined)?.error
    throw new ApiError(
      response.status,
      detail?.code ?? 'unknown_error',
      detail?.message ?? 'Something went wrong.',
      detail?.fields,
    )
  }

  if (data === undefined) {
    throw new ApiError(response.status, 'invalid_response', 'Unexpected server response.')
  }

  return data as T
}
