import { createPortal } from 'react-dom'
import { useState, useEffect, useRef } from 'react'
import {
  MapPin,
  Phone,
  PhoneOff,
  MessageCircle,
  Send,
  X,
  Star,
  Clock,
  BriefcaseBusiness,
} from 'lucide-react'
import {
  stores,
  boards,
  descriptions,
  contact,
  l,
  type Contact,
} from './market'
import { t } from './translate'
import type { Item } from './products'
import './market.css'

const colors = [
  '#541b39',
  '#2531ce',
  '#121c38',
  '#006255',
  '#013438',
  '#f24836',
  '#9b2353',
  '#fa8224',
  '#5822ca',
  '#da2435',
  '#ef402b',
  '#008758',
  '#1162b2',
]
const paths = [
  'M5 15 12 7H28L35 15 20 33Z M5 15H35M12 7 20 33 28 7M15 15 20 7 25 15',
  'M10 32V9H23A9 9 0 0 1 23 27H17V16H23A2 2 0 0 1 23 20H21',
  'M3 30 16 8 22 18 26 12 37 30H3M11 17 16 20 19 16M15 30 22 18',
  'M4 28 15 9 26 28H15M23 10 34 20 29 25M21 20H34',
  'M8 12H32V29H8ZM13 18H27M13 23H19',
  'M8 12H32V29H8ZM13 18H27M13 23H19',
  'M8 19 20 12 32 19V30H8ZM15 12A5 5 0 1 1 20 12',
  'M5 28V12L13 21 20 12 27 21 35 12V28',
  'M6 11H34V17A4 4 0 0 0 34 25V31H6V25A4 4 0 0 0 6 17ZM22 11V15M22 20V22M22 27V31',
]
export function Logo({ name }: { name: string }) {
  const n = [...stores, ...boards].indexOf(name)
  if (n === 4 || n === 5 || n === 10)
    return (
      <img className="brand" alt="" src={n === 4 ? '/olx.png' : '/kaspi.png'} />
    )
  return (
    <span
      className="brand"
      style={{
        background: colors[n] || '#4650c4',
        color: ['#ffda95', '#fff', '#93f8ff', '#bbff5c'][n] || '#fff',
      }}
    >
      {paths[n] ? (
        <svg
          viewBox="0 0 40 40"
          width="37"
          fill="none"
          stroke="currentColor"
          strokeWidth={n === 0 ? 1.55 : 2.8}
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <path d={paths[n]} />
        </svg>
      ) : n === 9 ? (
        'hh'
      ) : (
        name.slice(0, 1)
      )}
    </span>
  )
}
export function Stores({
  store,
  pick,
}: {
  store: string
  pick: (s: string) => void
}) {
  return (
    <section className="mb-5">
      <div className="flex justify-between items-center my-4">
        <h2 className="font-bold text-xl">
          {l('Магазины', 'Дүкендер', 'Stores')}
        </h2>
        <button onClick={() => pick('')} className="text-indigo-700">
          {l('Все магазины', 'Барлық дүкендер', 'All stores')}
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stores.map((s, i) => (
          <button
            key={s}
            className="partner"
            aria-pressed={store === s}
            onClick={() => pick(store === s ? '' : s)}
          >
            <Logo name={s} />
            <span>
              <b>{s}</b>
              <small>{t(descriptions[i])}</small>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

const jobs = [
  [
    'Ассистент на фестивале',
    'Видеомонтажёр',
    'Стажёр UX/UI',
    'Помощник в фотостудии',
    'Стажёр по маркетингу',
    'Координатор выставки',
    'Стажёр Python',
    'Автор студенческого блога',
  ],
  ['Стажёр аналитик', 'Дизайнер презентаций', 'Оператор чата', 'Стажёр QA'],
  [
    'Помощник в магазине',
    'Контент-менеджер',
    'Фотограф товаров',
    'Оператор чата',
  ],
  ['Стажёр аналитик', 'Стажёр UX/UI', 'Стажёр по маркетингу', 'Стажёр QA'],
  [
    'Помощник в библиотеке',
    'Автор студенческого блога',
    'Стажёр Python',
    'Координатор выставки',
  ],
]
export function Jobs() {
  const [board, pick] = useState('rEvent')
  const [type, filter] = useState(0)
  const [query, search] = useState('')
  const [selected, select] = useState('')
  const kinds = [
    l('Все', 'Барлығы', 'All'),
    l('Подработка', 'Қосымша жұмыс', 'Part-time'),
    l('Стажировка', 'Тағылымдама', 'Internship'),
  ]
  const list = jobs[boards.indexOf(board)]
    .map((name, i) => ({
      name,
      i,
      kind: name.startsWith('Стажёр') ? 2 : 1,
      city: ['Алматы', 'Астана', 'Шымкент'][i % 3],
    }))
    .filter(
      (j) =>
        (!type || j.kind === type) &&
        (t(j.name) + ' ' + j.city)
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
  return (
    <main className="max-w-7xl mx-auto p-5">
      <div className="jobhero">
        <BriefcaseBusiness />
        <h1>
          {l('Работа для студентов', 'Студенттерге жұмыс', 'Student jobs')} · {jobs.flat().length}
        </h1>
        <p>
          {l(
            'Вымышленные вакансии и условия. Отклики остаются в демо-чате.',
            'Вакансиялар мен шарттар ойдан шығарылған. Өтініштер демо-чатта қалады.',
            'Fictional roles and terms. Applications stay in demo chat.',
          )}
        </p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 my-5">
        {boards.map((b) => (
          <button
            className="partner"
            aria-pressed={board === b}
            key={b}
            onClick={() => {
              pick(b)
              filter(0)
              search('')
              select('')
            }}
          >
            <Logo name={b} />
            <b>{b}</b> <small>{jobs[boards.indexOf(b)].length}</small>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 mb-5">
        <input
          className="rounded-xl p-3 bg-white grow"
          placeholder={l(
            'Должность или город',
            'Лауазым немесе қала',
            'Role or city',
          )}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {kinds.map((k, i) => (
          <button
            className="rounded-xl p-3 bg-white aria-pressed:bg-indigo-700 aria-pressed:text-white"
            key={i}
            aria-pressed={i === type}
            onClick={() => filter(i)}
          >
            {k} · {jobs[boards.indexOf(board)].filter(name => !i || (name.startsWith('Стажёр') ? 2 : 1) === i).length}
          </button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {!list.length && t('Ничего не найдено')}
        {list.map(({ name, i, city, kind }) => {
          const key = board + i
          const company = [
            'Unicorn Lab',
            'Campus Media',
            'Studio Q',
            'Forma Lab',
          ][i % 4]
          return (
            <article key={key} className="panel self-start">
              <div className="flex items-center gap-3">
                <Logo name={board} />
                <div>
                  <b>
                    {board} · {company}
                  </b>
                  <p className="text-slate-500">
                    {city} · {kinds[kind]}
                  </p>
                </div>
              </div>
              <h2 className="my-4 text-2xl font-bold">{t(name)}</h2>
              <strong className="text-indigo-700">
                {kind === 2
                  ? 85 + i * 5 + ' 000 ₸ / ' + l('месяц', 'ай', 'month')
                  : 6 + i + ' 000 ₸ / ' + l('смена', 'ауысым', 'shift')}
              </strong>
              <button
                className="block mt-4 font-medium"
                aria-expanded={selected === key}
                onClick={() => select(selected === key ? '' : key)}
              >
                {selected === key
                  ? l('Свернуть', 'Жабу', 'Collapse')
                  : l(
                      'Условия и отклик',
                      'Шарттар мен өтініш',
                      'Details and application',
                    )}{' '}
                ↓
              </button>
              {selected === key && (
                <div className="mt-4 space-y-4">
                  <p>
                    {kind === 2
                      ? l(
                          '8 недель, 12 часов в неделю. Обучение с наставником и проект для портфолио.',
                          '8 апта, аптасына 12 сағат. Тәлімгермен оқу және портфолиоға жоба.',
                          '8 weeks, 12 hours a week. Mentoring and a portfolio project.',
                        )
                      : l(
                          'Дневные смены по 3 часа, 2 дня в неделю. Обучение на месте.',
                          'Күндіз 3 сағаттан, аптасына 2 күн. Жұмыс орнында оқыту.',
                          'Three-hour daytime shifts twice a week. On-site training.',
                        )}
                  </p>
                  <button
                    className="primary"
                    onClick={() =>
                      contact({
                        id: 'job' + key,
                        name: company,
                        subject: t(name),
                      })
                    }
                  >
                    {l(
                      'Откликнуться · Демо',
                      'Өтініш беру · Демо',
                      'Apply · Demo',
                    )}
                  </button>
                </div>
              )}
            </article>
          )
        })}
      </div>
    </main>
  )
}

export function Seller({ item, items }: { item: Item; items: Item[] }) {
  const name = item.owner.full_name
  const index = stores.indexOf(name)
  const seed = [...name].reduce((n, c) => n + c.charCodeAt(0), 0)
  const [call, setCall] = useState(false)
  const [zoom, setZoom] = useState(false)
  const area = ['Самал', 'Орбита', 'Арай', 'Алатау'][seed % 4]
  const point = (seed % 27) + 1
  const count = items.filter((i) => i.owner.id === item.owner.id).length
  return (
    <section className="seller">
      <h2 className="text-lg font-bold">
        {l('Об арендодателе', 'Жалға беруші туралы', 'About the owner')}
      </h2>
      <div className="flex gap-3 items-center my-4">
        <Logo name={name} />
        <div>
          <b>{name}</b>
          <p>
            {index >= 0
              ? t(descriptions[index])
              : l('Частное лицо', 'Жеке тұлға', 'Private owner')}{' '}
            · {t('Демо')}
          </p>
        </div>
      </div>
      <div className="flex gap-2 items-center">
        <Star size={17} fill="#ffbf37" stroke="#ffbf37" />
        4.{6 + (seed % 4)} · {12 + (seed % 90)}{' '}
        {l('отзывов', 'пікір', 'reviews')} ·{' '}
        {l('Объявления', 'Хабарландырулар', 'Listings')} {count}
      </div>
      <p className="my-2">
        {l('На сервисе с', 'Тіркелген жылы', 'Member since')}{' '}
        {2021 + (seed % 5)} · {l('Ответ за', 'Жауап уақыты', 'Replies in')}{' '}
        {5 + (seed % 24)} {l('мин', 'мин', 'min')}
      </p>
      <p className="flex items-center gap-2">
        <Clock size={16} />
        10:00 – 19:00 · KZ / RU / EN
      </p>
      <div className="my-4 flex gap-2 items-center">
        <MapPin size={18} />
        {item.city} · {area}, {point}
      </div>
      <button
        className="mapdemo"
        aria-label={l('Масштаб карты', 'Карта масштабы', 'Zoom map')}
        onClick={() => setZoom(!zoom)}
      >
        <svg
          viewBox="0 0 400 160"
          preserveAspectRatio="xMidYMid slice"
          style={{ transform: 'scale(' + (zoom ? 1.55 : 1) + ')' }}
        >
          <rect width="400" height="160" fill="#edf0f5" />
          <path d="M10 0H90L60 60H0ZM265 95L355 70V160H292Z" fill="#b8e5c8" />
          <path
            d="M320 -20Q280 60 420 136"
            stroke="#a2d8fe"
            strokeWidth="19"
            fill="none"
          />
          <g
            stroke="white"
            strokeWidth="7"
            transform={'rotate(' + ((seed % 32) - 16) + ' 200 80)'}
          >
            {Array.from({ length: 10 }, (_, i) => (
              <path
                key={i}
                d={'M' + i * 47 + ' -90v350M-30 ' + (i * 42 - 75) + 'h460'}
              />
            ))}
          </g>
          <path stroke="#ffd38e" strokeWidth="8" d="M-10 130 410 42" />
          <text x="208" y="68" fontSize="12" fill="#434868">
            {area}
          </text>
        </svg>
        <MapPin size={36} fill="#4844d5" color="white" />
        <small>
          {l(
            'Демо-карта · условный адрес',
            'Демо-карта · шартты мекенжай',
            'Demo map · fictional address',
          )}
        </small>
      </button>
      <h3 className="my-4 font-bold">
        {l('Связаться с продавцом', 'Сатушымен байланысу', 'Contact seller')}
      </h3>
      <div className="flex gap-2">
        <button
          className="primary"
          onClick={() => contact({ id: item.id, name, subject: t(item.title) })}
        >
          <MessageCircle size={18} />
          {l('Сообщение', 'Хабарлама', 'Message')}
        </button>
        <button className="primary" onClick={() => setCall(!call)}>
          {call ? <PhoneOff size={18} /> : <Phone size={18} />}
          {call
            ? l('Завершить', 'Аяқтау', 'End')
            : l('Звонок', 'Қоңырау', 'Call')}
        </button>
      </div>
      {call && (
        <p className="mt-3 text-indigo-700" role="status">
          {l(
            'Имитация звонка без подключения',
            'Байланыссыз демо қоңырау',
            'Simulated call · no connection',
          )}{' '}
          · {name} · +7 000 000 00 00
        </p>
      )}
    </section>
  )
}

type Thread = Contact & { messages: string[] }
export function Inbox({ account }: { account: string }) {
  const key = 'hub.inbox.' + account
  const [threads, save] = useState<Thread[]>(() =>
    JSON.parse(localStorage.getItem(key) || '[]'),
  )
  const [current, pick] = useState<Contact>()
  const [draft, write] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function begin(e: Event) {
      pick((e as CustomEvent<Contact>).detail)
      write('')
      dialog.current?.showModal()
    }
    window.addEventListener('hub-chat', begin)
    return () => window.removeEventListener('hub-chat', begin)
  }, [])
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [threads, current])
  const messages = threads.find((x) => x.id === current?.id)?.messages || []
  return (
    <>
      <button
        className="chatnav"
        onClick={event => {
          event.currentTarget.closest('details')?.removeAttribute('open')
          pick(undefined)
          dialog.current?.showModal()
        }}
      >
        <MessageCircle size={18} />
        {l('Чат', 'Чат', 'Chat')}
      </button>
      {createPortal(<dialog className="inbox" ref={dialog}>
        <div className="flex justify-between items-center">
          <button onClick={() => pick(undefined)}>
            {current ? '← ' : ''}
            {l('Чаты', 'Чаттар', 'Chats')}
          </button>
          <button
            aria-label={l('Закрыть', 'Жабу', 'Close')}
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <p className="text-xs text-slate-500 my-3">
          {l(
            'Демо-чат. Сообщения остаются на устройстве.',
            'Демо-чат. Хабарламалар құрылғыда қалады.',
            'Demo chat. Messages stay on this device.',
          )}
        </p>
        {current ? (
          <>
            <div className="flex items-center gap-3">
              <Logo name={current.name} />
              <div>
                <b>{current.name}</b>
                <p>{current.subject}</p>
              </div>
            </div>
            <div className="messages" aria-live="polite">
              <p>
                {l(
                  'Здравствуйте! Чем помочь?',
                  'Сәлеметсіз бе! Қалай көмектесейін?',
                  'Hello! How can I help?',
                )}
              </p>
              {messages.map((m, i) => (
                <p key={i} className={i % 2 ? '' : 'mine'}>
                  {m}
                </p>
              ))}
              <div ref={end} />
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (!draft.trim()) return
                const reply = current.id.startsWith('job')
                  ? l(
                      'Спасибо за интерес! Демо-отклик принят.',
                      'Рақмет! Демо-өтініш қабылданды.',
                      'Thanks! Demo application received.',
                    )
                  : l(
                      'Спасибо! Укажите даты аренды в карточке товара для расчёта цены.',
                      'Рақмет! Бағаны есептеу үшін тауар бетінде күндерді таңдаңыз.',
                      'Thank you! Choose your dates on the item page to see the price.',
                    )
                const next = [
                  { ...current, messages: [...messages, draft.trim(), reply] },
                  ...threads.filter((x) => x.id !== current.id),
                ]
                localStorage.setItem(key, JSON.stringify(next))
                save(next)
                write('')
              }}
            >
              <input
                className="min-w-0 flex-1 p-3 bg-slate-100 rounded-xl"
                maxLength={800}
                placeholder={l(
                  'Ваше сообщение',
                  'Хабарламаңыз',
                  'Your message',
                )}
                value={draft}
                onChange={(e) => write(e.target.value)}
              />
              <button
                className="rounded-xl p-3 bg-indigo-700 text-white"
                aria-label={t('Отправить')}
              >
                <Send />
              </button>
            </form>
          </>
        ) : threads.length ? (
          threads.map((th) => (
            <button
              className="partner w-full my-2"
              key={th.id}
              onClick={() => {
                pick(th)
                write('')
              }}
            >
              <Logo name={th.name} />
              <span>
                {th.name}
                <small>{th.subject}</small>
              </span>
            </button>
          ))
        ) : (
          <p>
            {l(
              'Откройте товар или вакансию, чтобы начать чат.',
              'Чатты бастау үшін тауарды немесе бос орынды ашыңыз.',
              'Open an item or job to start a chat.',
            )}
          </p>
        )}
      </dialog>, document.body)}
    </>
  )
}
