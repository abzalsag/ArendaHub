
import EmptyState from '../../components/EmptyState'
import ErrorState from '../../components/ErrorState'
import Spinner from '../../components/Spinner'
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
      <h2 className="mb-6 text-2xl font-bold text-gray-900">
        Rental history
      </h2>

      {isLoading ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : error ? (
        <ErrorState message={error} />
      ) : rentals.length === 0 ? (
        <EmptyState
          title="No rentals yet"
          description="Your rental history will appear here."
        />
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
                  alt={rental.productName}
                  loading="lazy"
                  className="h-20 w-20 rounded-xl object-cover"
                />
              )}

              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-gray-900">
                  {rental.productName}
                </h3>

                <p className="mt-2 text-sm text-gray-500">
                  {rental.startDate} — {rental.endDate}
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
