import { t } from './translate'
import { Stores } from './Marketplace'
import { stores, l } from './market'
import { Hero, Like, Product } from './Shop'
import type { RentalHistoryItem } from './features/rentals/types'
import { Store, LayoutGrid, Search, ChevronDown } from 'lucide-react'
import { useState, useEffect } from 'react'
import { productPhoto, details, categories, type Item } from './products'
export default function Catalog({
  favorites,
  only,
  toggle,
  pay,
  history,
  ask,
  auto,
  all,
}: {
  favorites: string[]
  only: boolean
  toggle: (id: string) => void
  pay: (r: RentalHistoryItem) => void
  history: () => void
  ask: () => void
  auto: boolean
  all: () => void
}) {
  const [selected, select] = useState<Item | null>(null)
  function open(i: Item) {
    select(i)
    window.scrollTo(0, 0)
  }
  const [items, setItems] = useState<Item[]>([])
  const [status, setStatus] = useState('Загрузка…')
  const [query, setQuery] = useState('')
  const [city, setCity] = useState('')
  const [store, pick] = useState('')
  const [external, setExternal] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      const rows: Item[] = []
      while (true) {
        const response = await fetch(
          '/api/v1/listings?limit=50&offset=' + rows.length,
          { signal: controller.signal },
        )
        if (!response.ok) throw Error()
        const data = await response.json()
        if (!Array.isArray(data.items)) throw Error()
        rows.push(...data.items)
        if (!data.items.length || rows.length >= data.total) break
      }
      setItems(
        rows.map((i) => ({
          ...i,
          city: i.city === 'Almaty' ? 'Алматы' : i.city,
        })),
      )
      setStatus('')
    }
    load().catch(() => {
      if (!controller.signal.aborted)
        setStatus('Каталог недоступен. Проверьте Go API и обновите страницу.')
    })
    return () => controller.abort()
  }, [])
  const [category, setCategory] = useState('')
  const [selection, setSelection] = useState('')
  function choose(value: string) {
    setExternal(false)
    setQuery('')
    setCity('')
    setCategory('')
    setSelection(value)
    document.getElementById('offers')?.scrollIntoView({ behavior: 'smooth' })
  }
  if (selected)
    return (
      <Product
        key={selected.id}
        item={selected}
        items={items}
        open={open}
        active={favorites.includes(selected.id)}
        toggle={() => toggle(selected.id)}
        back={() => select(null)}
        pay={pay}
        history={history}
      />
    )
  const shown = items.filter(
    (i) =>
      (only
        ? favorites.includes(i.id)
        : external
          ? i.id.startsWith('ae500000-') &&
            stores.includes(i.owner.full_name) &&
            (!store || i.owner.full_name === store)
          : !i.id.startsWith('ae500000-')) &&
      (!selection ||
        (selection === 'party'
          ? /Xbox|PlayStation|Nintendo|JBL|Гитара|Board Games|Projector|TV|Телевизор/.test(
              i.title,
            )
          : /Canon|Watch|Гитара|JBL|Switch|Sony|Air|Кофемашина/.test(
              i.title,
            ))) &&
      (!category || i.category.slug === category) &&
      (!city || city === i.city) &&
      [
        t(i.title),
        t(i.description),
        i.title,
        i.description,
        i.owner.full_name,
        categories[i.category.slug],
        ...Object.values(details[i.title]?.[1] ?? {}),
      ]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  return (
    <main className="mx-auto max-w-7xl px-5 pb-16 pt-6">
      {only ? (
        <div className="flex justify-between">
          <h1 className="text-3xl font-bold">{t('Избранное')}</h1>
          <button onClick={all}>{t('В каталог →')}</button>
        </div>
      ) : (
        <Hero auto={auto} choose={choose} ask={ask} />
      )}
      <section id="offers" className="mt-5">
        {
          <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-2 pl-4 text-slate-800 shadow-sm">
            <Search size={20} className="text-indigo-600" />
            <input
              type="search"
              aria-label={t('Поиск')}
              className="min-w-40 flex-1 p-3"
              placeholder={t('Название, описание или владелец')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              className="rounded-xl bg-[#f3f6fc] px-4 py-3"
              aria-label={t('Категория')}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">{t('Все категории')}</option>
              {Object.entries(categories)
                .filter(([slug]) =>
                  items.some(
                    (i) =>
                      i.category.slug === slug &&
                      (only
                        ? favorites.includes(i.id)
                        : external
                          ? i.id.startsWith('ae500000-') &&
                            (!store || store === i.owner.full_name)
                          : !i.id.startsWith('ae500000-')),
                  ),
                )
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {t(v)}
                  </option>
                ))}
            </select>
            <select
              aria-label={t('Город')}
              className="rounded-xl bg-[#f3f6fc] px-5 py-3"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            >
              <option value="">{t('Все города')}</option>
              {[...new Set(items.map((i) => i.city))]
                .filter(Boolean)
                .map((c) => (
                  <option key={c}>{c}</option>
                ))}
            </select>
          </div>
        }
      </section>
      {!only && (
        <div className="my-6 flex flex-wrap gap-2 font-semibold">
          {['Arenda Hub', 'Объявления на других платформах'].map((label, n) => (
            <button
              key={t(label)}
              aria-pressed={external === !!n}
              className="flex items-center gap-2 cursor-pointer rounded-full bg-white px-5 py-3 aria-pressed:bg-[#131e3d] aria-pressed:text-white"
              onClick={() => {
                setExternal(!!n)
                pick('')
                setCategory('')
                setCity('')
                setQuery('')
                setSelection('')
              }}
            >
              {n ? <Store size={20} /> : <LayoutGrid size={20} />}
              {t(label)}
            </button>
          ))}
        </div>
      )}
      {selection && !external && (
        <button
          className="mb-3 rounded-full bg-indigo-100 px-4 py-2 cursor-pointer"
          onClick={() => setSelection('')}
        >
          {t(selection === 'party' ? 'К празднику' : 'Идеи подарков')} ×
        </button>
      )}

      {external && (
        <Stores
          store={store}
          pick={(v) => {
            pick(v)
            setCity('')
            setCategory('')
            setQuery('')
          }}
        />
      )}
      <p className="mb-4 text-sm text-slate-600">
        {status
          ? t(status)
          : l(
              'Все объявления вымышлены',
              'Барлық хабарландыру ойдан шығарылған',
              'All listings are fictional',
            )}{' '}
        · {store}{' '}
        {shown.length
          ? l('Найдено', 'Табылды', 'Results') + ' ' + shown.length
          : t('Ничего не найдено')}
      </p>
      <div className="grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {shown.map((i) => (
          <article
            key={i.id}
            className="listing relative flex flex-col gap-2 rounded-3xl bg-white p-5 shadow-sm"
            onClick={(e) => {
              if (!(e.target as HTMLElement).closest('button,details')) open(i)
            }}
          >
            <Like
              active={favorites.includes(i.id)}
              toggle={() => toggle(i.id)}
            />
            {productPhoto(i.title)}
            <span className="text-sm text-slate-500">
              {i.city} · {i.owner.full_name}
            </span>
            <h3 className="text-lg font-bold">
              <button className="text-left" onClick={() => open(i)}>
                {t(i.title)}
              </button>
            </h3>
            <p className="mb-auto text-sm">{t(i.description)}</p>
            <details className="group text-sm">
              <summary className="flex items-center gap-1 cursor-pointer font-medium text-indigo-700">
                {t('Характеристики')}{' '}
                <ChevronDown size={16} className="group-open:rotate-180" />
              </summary>
              <dl className="mt-2 space-y-1">
                {Object.entries({
                  Категория: categories[i.category.slug] || i.category.name,
                  ...details[i.title]?.[1],
                }).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2">
                    <dt className="text-slate-500">{t(k)}</dt>
                    <dd>{t(v)}</dd>
                  </div>
                ))}
              </dl>
            </details>
            <strong className="mt-3 text-xl">
              {i.price_per_day.toLocaleString('ru')} ₸ {t('/ сутки')}
            </strong>
            <span className="text-sm text-slate-500">
              {t('Залог')} {i.deposit.toLocaleString('ru')} ₸
            </span>
            <button
              className="mt-2 cursor-pointer rounded-xl bg-indigo-50 p-3 font-semibold text-[#363bcc] hover:bg-indigo-100"
              onClick={() => open(i)}
            >
              {t('Выбрать даты →')}{' '}
            </button>
          </article>
        ))}
      </div>
    </main>
  )
}
