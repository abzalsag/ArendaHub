
import { useState } from 'react'
import type { FormEvent } from 'react'
import Button from '../../components/Button'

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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!startDate || !endDate) {
      setError('Выберите обе даты аренды.')
      return
    }

    if (endDate <= startDate) {
      setError('Дата окончания должна быть позже начала аренды.')
      return
    }

    setError('')
    onSubmit({ startDate, endDate })
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-lg rounded-2xl
        border border-gray-200 bg-white p-6 shadow-sm"
    >
      <h2 className="text-2xl font-bold text-gray-900">
        Заявка на аренду
      </h2>

      <p className="mt-2 text-gray-500">
        {productName}
      </p>

      <div className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="rental-start"
            className="mb-2 block text-sm font-medium"
          >
            Начало аренды
          </label>

          <input
            id="rental-start"
            type="date"
            value={startDate}
            onChange={(event) =>
              setStartDate(event.target.value)
            }
            required
            className="w-full rounded-xl border
              border-gray-300 p-3"
          />
        </div>

        <div>
          <label
            htmlFor="rental-end"
            className="mb-2 block text-sm font-medium"
          >
            Конец аренды
          </label>

          <input
            id="rental-end"
            type="date"
            min={startDate || undefined}
            value={endDate}
            onChange={(event) =>
              setEndDate(event.target.value)
            }
            required
            className="w-full rounded-xl border
              border-gray-300 p-3"
          />
        </div>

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
          Отправить заявку
        </Button>
      </div>
    </form>
  )
}
