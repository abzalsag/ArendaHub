import {t} from '../../translate'

import RentalStatus from './RentalStatus'
import type { RentalHistoryItem } from './types'

interface RentalHistoryProps {
  rentals: RentalHistoryItem[]
  isLoading?: boolean
  error?: string
}

export default function RentalHistory({
  rentals,
  isLoading = false,
  error,
}: RentalHistoryProps) {
  return (
    <section className="w-full">
      <h2 className="mb-6 text-2xl font-bold text-gray-900">{t('История аренды')} </h2>

      {isLoading ? (
        <p role="status" className="py-10 text-center text-gray-500">{t('Загружаем историю…')} </p>
      ) : error ? (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-600">
          {error}
        </p>
      ) : rentals.length === 0 ? (
        <div className="rounded-2xl border border-dashed
          border-gray-300 bg-white p-10 text-center">
          <h3 className="font-semibold text-gray-900">{t('Пока нет заявок')} </h3>

          <p className="mt-2 text-sm text-gray-500">{t('Здесь появятся ваши заявки на аренду.')} </p>
        </div>
      ) : (
        <div className="space-y-4">
          {rentals.map((rental) => (
            <article
              key={rental.id}
              className="flex flex-wrap items-center gap-4
                rounded-2xl border border-gray-200
                bg-white p-5 shadow-sm"
            >
              {rental.imageUrl && (
                <img
                  src={rental.imageUrl}
                  alt={t(rental.productName)}
                  className="h-20 w-20 rounded-xl object-cover"
                />
              )}

              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-gray-900">
                  {t(rental.productName)}
                </h3>

                <p className="mt-2 text-sm text-gray-500">
                  {rental.startDate} — {rental.endDate}
                  {rental.payment && <span className="block text-indigo-700">{rental.payment}</span>}
                </p>
              </div>

              <RentalStatus status={rental.status} />
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
