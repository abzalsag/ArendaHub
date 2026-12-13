import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import ProfileEditForm from '../features/profile/ProfileEditForm'
import RentalBookingForm from '../features/rentals/RentalBookingForm'
import { toDateInputValue, validateRentalDates } from '../features/rentals/validation'

const user = { fullName: 'Alua', email: 'a@example.com', phone: '', university: '' }

const daysFromNow = (days: number) => {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return toDateInputValue(date)
}

function fillDates(start: string, end: string) {
  fireEvent.change(screen.getByLabelText('Start date'), { target: { value: start } })
  fireEvent.change(screen.getByLabelText('End date'), { target: { value: end } })
}

describe('rental dates', () => {
  it.each([
    ['', '2030-01-02', 'Please select both rental dates.'],
    ['2029-12-31', '2030-01-02', 'Start date cannot be in the past.'],
    ['2030-01-02', '2030-01-02', 'End date must be after start date.'],
    ['2030-01-02', '2030-01-03', ''],
  ])('validates %s to %s', (start, end, message) => {
    expect(validateRentalDates(start, end, '2030-01-01')).toBe(message)
  })

  it('shows an error and does not submit an empty form', async () => {
    const onSubmit = vi.fn()
    render(<RentalBookingForm productName="Camera" onSubmit={onSubmit} />)

    await userEvent.click(screen.getByRole('button', { name: 'Send rental request' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Please select both')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits once and clears the form', async () => {
    const onSubmit = vi.fn()
    render(<RentalBookingForm productName="Camera" onSubmit={onSubmit} />)
    fillDates(daysFromNow(1), daysFromNow(3))

    await userEvent.click(screen.getByRole('button', { name: 'Send rental request' }))

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
      startDate: daysFromNow(1),
      endDate: daysFromNow(3),
    })
    expect(screen.getByLabelText('Start date')).toHaveValue('')
  })
})

describe('profile form', () => {
  it('rejects a name made of spaces', async () => {
    const onSave = vi.fn()
    render(<ProfileEditForm user={user} onSave={onSave} onCancel={vi.fn()} />)

    await userEvent.clear(screen.getByLabelText('Full name'))
    await userEvent.type(screen.getByLabelText('Full name'), '   ')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(screen.getByLabelText('Full name')).toHaveAccessibleDescription('Please enter your name.')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('saves trimmed values and allows an empty phone', async () => {
    const onSave = vi.fn()
    render(<ProfileEditForm user={{ ...user, fullName: ' Alua ' }} onSave={onSave} onCancel={vi.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(onSave).toHaveBeenCalledWith(user)
  })
})
