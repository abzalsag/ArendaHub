import { BookingCalendar } from './BookingCalendar'
import { overlaps, useAvailability } from './useAvailability'
import { RentalPage } from './RentalPage'
import { catalogProfile } from './catalogSession'
import GiftBadge from './GiftBadge'
import { festivalName } from './festival'
import {ClubCard} from './Payda'
import {l} from './market'
import { t } from './translate'
import { Seller } from './Marketplace'
import { useState, useEffect } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  Heart,
  Pause,
  Play,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { productPhoto, details, categories, type Item } from './products'
import type { RentalHistoryItem } from './features/rentals/types'
import Mandarin from './Mandarin'
import './shop.css'

export function Hero({
  choose,
  openClub, club,
  auto,
}: {
  choose: (v: string) => void
  openClub: () => void
  club: boolean
  auto: boolean
}) {
  const [index, show] = useState(0)
  const [paused, pause] = useState(
    !auto || matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    if (paused) return
    const timer = setTimeout(() => show((index + 1) % 3), 5000)
    return () => clearTimeout(timer)
  }, [paused, index])
  const slides = [
    [
      l('Идеи новогодних подарков','Жаңа жылға сыйлықтар','New Year gift ideas'),
      l('Подарите близким день с любимым хобби','Жақындарыңызға сүйікті ісімен айналысатын күн сыйлаңыз','Give someone a day to enjoy their hobby'),
      l('Смотреть идеи','Идеяларды көру','See ideas'),
    ],
    [
      festivalName(),
      l('Подарите день с любимой техникой или новым хобби','Жақындарыңызға сүйікті ісіне бір күн сыйлаңыз','Give someone a day to try a new hobby'),
      l('Выбрать подарок','Сыйлық таңдау','Choose a gift'),
    ],
    [
      club ? l('Ваша карта Пайда Club','Сіздің Пайда Club картаңыз','Your Пайда Club card') : l('Добавьте карту Пайда Club','Пайда Club картасын қосыңыз','Add your Пайда Club card'),
      l('1 бонус за каждые 100 ₸ аренды','Әр 100 ₸ жалдау ақысына 1 бонус','1 point for every ₸100 of rent'),
      club ? l('Мои бонусы','Менің бонустарым','My points') : l('Добавить карту','Картаны қосу','Add card'),
    ],
  ]
  const [title, sub, action] = slides[index]
  return (
    <section className="hero holiday" aria-label={t('Подборки')}>
      <div key={index} className={'slide slide' + index}>
        {index===2 ? <div className="club-fan" aria-hidden="true">
          {[2,1,0].map(design => <ClubCard key={design} design={design}/>)}
        </div> : <img src={index ? '/horse.png' : '/presents.png'} alt="" />}
        <h1>{title}</h1>
        <p>{sub}</p>
        <button onClick={()=>index===2 ? openClub() : choose(index ? 'festival':'gift')}>
          {action} →
        </button>
      </div>
      <div className="pager">
        <button
          aria-label={t('Предыдущий баннер')}
          onClick={() => show((index + 2) % 3)}
        >
          <ChevronLeft size={16} />
        </button>
        {slides.map(([name], i) => (
          <button
            key={name}
            aria-label={t(name)}
            aria-pressed={index === i}
            onClick={() => show(i)}
          >
            <i />
          </button>
        ))}
        <button
          aria-label={t('Следующий баннер')}
          onClick={() => show((index + 1) % 3)}
        >
          <ChevronRight size={16} />
        </button>
        <button
          aria-label={t(paused ? 'Запустить' : 'Приостановить')}
          onClick={() => pause(!paused)}
        >
          {paused ? <Play size={14} /> : <Pause size={14} />}
        </button>
      </div>
      <Mandarin />
    </section>
  )
}
export function Like({
  active,
  toggle,
}: {
  active: boolean
  toggle: () => void
}) {
  return (
    <button
      className="like"
      aria-label={t(active ? 'Убрать из избранного' : 'В избранное')}
      aria-pressed={active}
      onClick={toggle}
    >
      <Heart size={20} fill={active ? 'currentColor' : 'none'} />
    </button>
  )
}
const money = (v: number) => v.toLocaleString('ru') + ' ₸'
const banks = ['Kaspi', 'Halyk', 'Freedom', 'Forte']
export function Product({
  item,
  items,
  back,
  open,
  active,
  toggle,
  pay,
  club,
  history,
}: {
  item: Item
  items: Item[]
  back: () => void
  open: (i: Item) => void
  active: boolean
  toggle: () => void
  pay: (r: RentalHistoryItem) => void
  club: boolean
  history: () => void
}) {
  const [start, a] = useState('')
  const [end, b] = useState('')
  const [bank, setBank] = useState('')
  const [paid, finish] = useState(false)
  const [demo, showDemo] = useState(false)
  const availability = useAvailability(item.id)
  const today = availability.calendar?.today || ''
  const unavailable = !availability.calendar || availability.failed || overlaps(availability.calendar,start,end)
  const days =
    start >= today && end > start
      ? (Date.parse(end) - Date.parse(start)) / 86400000
      : 0
  const total = days * item.price_per_day
  const bonus = club ? Math.floor(total / 100) : 0
  const score = (i: Item) =>
    Number(i.owner.id === item.owner.id) * 5 +
    Number(i.category.slug === item.category.slug) * 10 +
    Number(i.city === item.city) +
    i.title.split(' ').filter((w) => w.length > 2 && item.title.includes(w))
      .length *
      4
  const similar = items
    .filter((i) => i.id !== item.id)
    .sort(
      (a, b) =>
        score(b) - score(a) ||
        Math.abs(a.price_per_day - item.price_per_day) -
          Math.abs(b.price_per_day - item.price_per_day),
    )
    .slice(0, 4)
  const profile = catalogProfile()
  if (!demo) return <RentalPage availability={availability} demo={!profile && !item.image && !item.pickup ? () => showDemo(true) : undefined} item={item} items={items} similar={similar}
    back={back} open={open} active={active} toggle={toggle} me={profile}/>
  return (
    <main className="mx-auto max-w-7xl px-5 pb-14">
      <button className="my-5 flex gap-2 font-semibold" onClick={back}>
        <ArrowLeft />
        {t('Назад к списку')}{' '}
      </button>
      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <section className="panel relative">
          <Like active={active} toggle={toggle} />
          <div className="largephoto">{productPhoto(item.title)}</div>
          <GiftBadge title={item.title} detail />
          <h1 className="text-3xl font-bold">{t(item.title)}</h1>
          <p className="my-2 text-slate-500">
            {item.city} · {item.owner.full_name}
          </p>
          <p>{t(item.description)}</p>
          <h2 className="mt-6 mb-2 font-bold">{t('Характеристики')}</h2>
          {Object.entries({
            Категория: categories[item.category.slug] || item.category.name,
            ...details[item.title]?.[1],
          }).map(([k, v]) => (
            <div className="lineitem" key={k}>
              <span>{t(k)}</span>
              {t(v)}
            </div>
          ))}
          <a className="my-3 block font-bold text-indigo-700" href={"?account&listing="+item.id}>Бронь и чат через аккаунт →</a>
          <Seller item={item} items={items} />
        </section>
        <section className="panel self-start">
          {paid ? (
            <div role="status" className="space-y-4">
              <CheckCircle2 size={50} color="#059669" />
              <h2 className="text-2xl font-bold">{t('Демо-оплата прошла')}</h2>
              <p>
                {bank} · {money(total)} · {start} — {end}
              </p>
              <p>
                {t('Деньги не списаны. Бронь сохранена на этом устройстве.')}
              </p>
              {bonus>0 && <strong className="block text-indigo-700">Пайда Club · +{bonus} ✦</strong>}
              <button className="primary" onClick={history}>
                {t('Мои аренды →')}{' '}
              </button>
            </div>
          ) : (
            <>
              <h2 className="text-2xl font-bold">
                {money(item.price_per_day)}{' '}
                <small className="font-normal">{t('/ сутки')}</small>
              </h2>
              <BookingCalendar {...availability} start={start} end={end} choose={(from,to)=>{a(from);b(to)}}/>
              <div className="dates">
                {['Начало аренды', 'Возврат'].map((l, i) => (
                  <label key={l}>
                    {t(l)}
                    <input
                      type="date"
                      value={i ? end : start}
                      min={i && start ? start : today}
                      onChange={(e) => (i ? b : a)(e.target.value)}
                    />
                  </label>
                ))}
              </div>
              {start && end && !days && (
                <p role="alert" className="text-red-600">
                  {t(
                    'Выберите начало не раньше сегодня и возврат позже начала.',
                  )}{' '}
                </p>
              )}
              <h3 className="font-bold mb-3">{t('Способ оплаты')}</h3>
              <div className="grid grid-cols-2 gap-2">
                {banks.map((name) => (
                  <button
                    key={name}
                    className="bank"
                    aria-pressed={bank === name}
                    onClick={() => setBank(name)}
                  >
                    <img
                      alt=""
                      src={
                        name === 'Kaspi'
                          ? '/kaspi.png'
                          : '/banks/' + name.toLowerCase() + '.svg'
                      }
                    />
                    {name}
                  </button>
                ))}
              </div>
              <div className="lineitem mt-5">
                <span>
                  {t('Аренда · суток')} {days}
                </span>
                {money(total)}
              </div>
              <div className="lineitem">
                <span>{t('Залог при получении')}</span>
                {money(item.deposit)}
              </div>
              <p className="text-sm text-slate-500 my-4">
                {t(
                  'Демо-режим. Деньги не списываются. День возврата и залог не входят в сумму оплаты.',
                )}{' '}
              </p>
              {bonus>0 && <p className="font-semibold text-indigo-700">Пайда Club · +{bonus} ✦</p>}
              <button
                disabled={!days || !bank || unavailable || days>365}
                className="primary"
                onClick={() => {
                  if (!days || !bank || paid || unavailable || days>365) return
                  pay({
                    id: crypto.randomUUID(),
                    productName: item.title,
                    startDate: start,
                    endDate: end,
                    status: 'confirmed',
                    bonus,
                    payment: bank + ' · ' + money(total) + ' · Демо',
                  })
                  finish(true)
                }}
              >
                {t('Оплатить')} {money(total)} {t('· Демо')}
              </button>
            </>
          )}
        </section>
      </div>
      <h2 className="my-6 text-2xl font-bold">{t('Похожие товары')}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {similar.map((i) => (
          <button
            key={i.id}
            className="panel relative text-left hover:shadow-lg"
            onClick={() => open(i)}
          >
            <GiftBadge title={i.title} />
            {productPhoto(i.title)}
            <strong className="block my-3">{t(i.title)}</strong>
            {money(i.price_per_day)} {t('/ сутки')}
          </button>
        ))}
      </div>
    </main>
  )
}
