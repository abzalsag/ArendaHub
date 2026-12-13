import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import Button from '../components/Button'
import ErrorState from '../components/ErrorState'
import Input from '../components/Input'
import Modal from '../components/Modal'

describe('shared components', () => {
  it('disables a loading button', async () => {
    const onClick = vi.fn()
    render(<Button isLoading onClick={onClick}>Save</Button>)

    await userEvent.click(screen.getByRole('button'))

    expect(screen.getByRole('button')).toBeDisabled()
    expect(onClick).not.toHaveBeenCalled()
  })

  it('links an input to its label and error', () => {
    render(<Input label="Email" error="Required" />)

    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Required')
  })

  it('retries from the error state', async () => {
    const onRetry = vi.fn()
    render(<ErrorState onRetry={onRetry} />)

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('closes the modal', async () => {
    const onClose = vi.fn()
    render(<Modal isOpen title="Details" onClose={onClose}>Text</Modal>)

    await userEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(onClose).toHaveBeenCalledOnce()
  })
})
