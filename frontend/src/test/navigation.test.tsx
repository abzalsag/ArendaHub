import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from '../App'

describe('navigation', () => {
  it('switches pages and marks the current one', async () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('My rentals')

    await userEvent.click(screen.getByRole('button', { name: 'My profile' }))

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('My profile')
    expect(screen.getByRole('button', { name: 'My profile' })).toHaveAttribute('aria-current', 'page')
  })

  it('updates the unread counter', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Notifications (1)' }))

    await userEvent.click(screen.getByRole('button', { name: 'Mark all as read' }))

    expect(screen.getByRole('button', { name: 'Notifications (0)' })).toBeInTheDocument()
  })
})
