import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, request } from '../api/client'
import AuthProvider from '../features/auth/AuthProvider'
import ProtectedRoute from '../features/auth/ProtectedRoute'
import { tokenStorage } from '../features/auth/tokenStorage'
import { useAuth } from '../features/auth/useAuth'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status })

const apiUser = { id: '1', email: 'a@example.com', full_name: 'Alua', phone: '', created_at: '' }

function Private() {
  const { logout } = useAuth()
  return <button onClick={logout}>Log out</button>
}

const renderProtected = () =>
  render(
    <AuthProvider>
      <ProtectedRoute fallback={<p>Please sign in</p>}>
        <Private />
      </ProtectedRoute>
    </AuthProvider>,
  )

describe('protected routes', () => {
  it('shows the fallback without a token', () => {
    renderProtected()
    expect(screen.getByText('Please sign in')).toBeInTheDocument()
  })

  it('restores a session and logs out', async () => {
    tokenStorage.set('good')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(apiUser)))
    renderProtected()

    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }))

    expect(screen.getByText('Please sign in')).toBeInTheDocument()
    expect(tokenStorage.get()).toBeNull()
  })

  it('drops an expired token', async () => {
    tokenStorage.set('expired')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ error: { code: 'unauthorized' } }, 401)))
    renderProtected()

    expect(await screen.findByText('Please sign in')).toBeInTheDocument()
    expect(tokenStorage.get()).toBeNull()
  })

  it('keeps the token when the server is unreachable', async () => {
    tokenStorage.set('good')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
    renderProtected()

    expect(await screen.findByRole('alert')).toHaveTextContent('could not check your session')
    expect(tokenStorage.get()).toBe('good')
  })
})

describe('API client', () => {
  it('turns a server error into ApiError with field messages', async () => {
    const error = { code: 'validation_failed', message: 'bad', fields: { email: 'invalid' } }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ error }, 422)))

    await expect(request('/x')).rejects.toMatchObject({ status: 422, fields: { email: 'invalid' } })
  })

  it('handles an empty 204 response and a non-JSON page', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response('<html>'))
    vi.stubGlobal('fetch', fetchMock)

    await expect(request('/x', { method: 'DELETE' })).resolves.toBeUndefined()
    await expect(request('/x')).rejects.toBeInstanceOf(ApiError)
  })
})
