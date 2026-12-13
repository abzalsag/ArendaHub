import EmptyState from '../../components/EmptyState'
import type { UserProduct } from './types'

interface UserProductsProps {
  products: UserProduct[]
}

export default function UserProducts({
  products,
}: UserProductsProps) {
  return (
    <section>
      <h2 className="mb-5 text-2xl font-bold">
        My listings
      </h2>

      {products.length === 0 ? (
        <EmptyState
          title="No listings yet"
          description="You have no listed products yet."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {products.map((product) => (
            <article
              key={product.id}
              className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"
            >
              {product.imageUrl && (
                <img
                  src={product.imageUrl}
                  alt={product.title}
                  loading="lazy"
                  className="h-40 w-full object-cover"
                />
              )}

              <div className="p-5">
                <h3 className="font-semibold">
                  {product.title}
                </h3>

                <p className="mt-2 font-bold text-blue-600">
                  {product.pricePerDay.toLocaleString()} ₸ / day
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}