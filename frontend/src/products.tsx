import { t } from './translate'
import { Package } from 'lucide-react'
import equipment from './equipment.json'
export const details: Record<
  string,
  [string | number, Record<string, string>]
> = equipment as unknown as Record<
  string,
  [string | number, Record<string, string>]
>
export const categories: Record<string, string> = {
  jewelry: 'Украшения',
  electronics: 'Электроника',
  books: 'Книги',
  tools: 'Инструменты',
  sports: 'Спорт',
  kitchen: 'Кухня',
  clothing: 'Одежда',
  transport: 'Транспорт',
  other: 'Разное',
}
export function productPhoto(title: string) {
  const key = details[title]?.[0]
  if (typeof key === 'string' && key.startsWith('@')) {
    const [sheet, n] = key.slice(1).split('-').map(Number)
    return (
      <div
        role="img"
        aria-label={t(title)}
        className="mx-auto size-40 shrink-0"
        style={{
          backgroundImage: 'url(/partners/' + sheet + '.png)',
          backgroundSize: '400% 400%',
          backgroundPosition:
            ((n % 4) * 100) / 3 + '% ' + (Math.floor(n / 4) * 100) / 3 + '%',
        }}
      />
    )
  }
  if (typeof key === 'number')
    return (
      <div
        role="img"
        aria-label={t(title)}
        className="mx-auto size-40 shrink-0"
        style={{
          backgroundImage: 'url(/products.png)',
          backgroundSize: '500% 500%',
          backgroundPosition:
            (key % 5) * 25 + '% ' + Math.floor(key / 5) * 25 + '%',
        }}
      />
    )
  if (key)
    return (
      <img
        loading="lazy"
        className="h-40 w-full object-contain"
        src={key.startsWith('/') ? key : '/equipment/' + key + '.webp'}
        alt={t(title)}
      />
    )
  return <Package className="mx-auto size-40 text-indigo-200" />
}

export function listingPhoto(item: Item) {
  return item.image ? <img loading="lazy" src={'/api/v1/images/' + item.image} alt={item.title}
    style={{width:'100%',height:'100%',maxHeight:260,objectFit:'contain',borderRadius:14}}/> : productPhoto(item.title)
}
export type Item = {
  image?: string
  pin?: string
  pickup?: string
  id: string
  title: string
  city: string
  category: { name: string; slug: string }
  owner: { id: string; full_name: string }
  description: string
  price_per_day: number
  deposit: number
}
