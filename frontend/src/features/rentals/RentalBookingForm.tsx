
import { useState } from 'react'
import type { FormEvent } from 'react'
import Button from '../../components/Button'
import Input from '../../components/Input'
import { toDateInputValue, validateRentalDates } from './validation'

interface RentalBookingFormProps {
  productName: string
  isLoading?: boolean
  onSubmit: (dates: {
    startDate: string
    endDate: string
  }) => void
}

export default function RentalBookingForm({
  productName,
  isLoading = false,
  onSubmit,
}: RentalBookingFormProps) {
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [error, setError] = useState('')
  const today = toDateInputValue(new Date())

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const message = validateRentalDates(startDate, endDate, today)
    setError(message)
    if (message) return

    onSubmit({ startDate, endDate })
    // Clearing the dates prevents sending the same request twice.
    setStartDate('')
    setEndDate('')
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="w-full max-w-lg rounded-2xl
        border border-gray-200 bg-white p-6 shadow-sm"
    >
      <h2 className="text-2xl font-bold text-gray-900">
        Rental request
      </h2>

      <p className="mt-2 text-gray-500">
        {productName}
      </p>

      <div className="mt-6 space-y-4">
        <Input
          label="Start date"
          type="date"
          min={today}
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
          required
        />

        <Input
          label="End date"
          type="date"
          min={startDate || today}
          value={endDate}
          onChange={(event) => setEndDate(event.target.value)}
          required
        />

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}

        <Button
          type="submit"
          isLoading={isLoading}
          className="w-full"
        >
          Send rental request
        </Button>
      </div>
    </form>
  )
}
