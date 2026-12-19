import {t} from '../../translate'
import type { UserProduct } from './types'

interface UserProductsProps {
  products: UserProduct[]
}

export default function UserProducts({
  products,
}: UserProductsProps) {
  return (
    <section>
      <h2 className="mb-5 text-2xl font-bold">{t('Мои объявления')} </h2>

      {products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center text-gray-500">{t('У вас пока нет объявлений.')} </div>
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
                  className="h-40 w-full object-cover"
                />
              )}

              <div className="p-5">
                <h3 className="font-semibold">
                  {product.title}
                </h3>

                <p className="mt-2 font-bold text-blue-600">
                  {product.pricePerDay.toLocaleString()} ₸ {t('/ сутки')}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}