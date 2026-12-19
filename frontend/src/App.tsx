import { t } from './translate'
import { BriefcaseBusiness } from 'lucide-react'
import { Inbox, Jobs } from './Marketplace'
import { lang, l } from './market'
import { LayoutGrid, CalendarDays, UserRound, Bell } from 'lucide-react'
const icons = {
  catalog: LayoutGrid,
  jobs: BriefcaseBusiness,
  rentals: CalendarDays,
  profile: UserRound,
  notifications: Bell,
}
import { useState } from 'react'
import Catalog from './Catalog'

import {
  Heart,
  Settings,
  Info,
  UserPlus,
  LogOut,
  ChevronRight,
} from 'lucide-react'
import RentalHistory from './features/rentals/RentalHistory'
import UserProfile from './features/profile/UserProfile'
import NotificationList from './features/notifications/NotificationList'
import { useNotifications } from './features/notifications/useNotifications'
import AIAssistant from './features/ai/AIAssistant'

import type { RentalHistoryItem } from './features/rentals/types'
import type { UserProfileData, UserProduct } from './features/profile/types'
import type { ChatMessage } from './features/ai/types'

type Page =
  | 'catalog'
  | 'jobs'
  | 'rentals'
  | 'profile'
  | 'notifications'
  | 'ai'
  | 'favorites'
  | 'settings'
  | 'about'
  | 'add'
const menu = [
  ['rentals', 'Мои аренды', CalendarDays],
  ['favorites', 'Избранное', Heart],
  ['settings', 'Настройки', Settings],
  ['about', 'О сервисе', Info],
  ['add', 'Добавить пользователя', UserPlus],
] as const
function useSaved<T>(key: string, fallback: T) {
  const [value, set] = useState<T>(
    () => JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback,
  )
  function save(next: T) {
    localStorage.setItem(key, JSON.stringify(next))
    set(next)
  }
  return [value, save] as const
}
function App() {
  const [accounts, save] = useSaved<Record<string, string>>('hub.accounts', {
    demo: 'Алуа',
  })
  const [id, switchTo] = useSaved('hub.current', 'demo')
  if (!id)
    return (
      <main className="mx-auto max-w-md p-6">
        <div className="panel space-y-4">
          <img src="/hub.svg" width="50" />
          <h1 className="text-2xl font-bold">{t('Выберите демо-профиль')}</h1>
          {Object.entries(accounts).map(([k, name]) => (
            <button className="primary" key={k} onClick={() => switchTo(k)}>
              {name}
            </button>
          ))}
        </div>
      </main>
    )
  return (
    <Session
      key={id}
      id={id}
      accounts={accounts}
      switchTo={switchTo}
      save={save}
    />
  )
}
function Session({
  id,
  accounts,
  switchTo,
  save,
}: {
  id: string
  accounts: Record<string, string>
  switchTo: (k: string) => void
  save: (a: Record<string, string>) => void
}) {
  const [language, setLanguage] = useState(lang)
  const [page, setPage] = useState<Page>('catalog')
  const [revision, refresh] = useState(0)
  function navigate(to: Page) {
    setPage(to)
    refresh((v) => v + 1)
    window.scrollTo(0, 0)
  }
  const [name, setName] = useState('')
  const [auto, setAuto] = useSaved(id + '.auto', true)
  const [favorites, saveFavorites] = useSaved<string[]>(id + '.likes', [])
  const [rentals, setRentals] = useSaved<RentalHistoryItem[]>(
    id + '.rentals',
    [],
  )
  const [user, setUser] = useSaved<UserProfileData>(id + '.user', {
    fullName: accounts[id],
    email: id === 'demo' ? 'student@example.com' : '',
    phone: '',
    university: '',
  })
  const [products] = useState<UserProduct[]>([
    {
      id: '1',
      title: 'Canon EOS 2000D',
      pricePerDay: 3000,
      imageUrl: '/equipment/canon-eos-r50-camera.webp',
    },
    {
      id: '2',
      title: 'MacBook Air',
      pricePerDay: 5000,
      imageUrl: '/equipment/apple-macbook-air-m3-13.webp',
    },
  ])

  const {
    notifications,
    unreadCount,
    addNotification,
    markAsRead,
    markAllAsRead,
  } = useNotifications([
    {
      id: 'welcome',
      title: 'Добро пожаловать в Arenda Hub!',
      message: 'Ваш профиль готов.',
      createdAt: new Date().toLocaleString(),
      isRead: false,
    },
  ])

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Привет! Я Джарвис. Что хотите арендовать? Укажите город и бюджет на сутки.',
      createdAt: new Date().toLocaleTimeString(),
    },
  ])

  const [isLoading, setIsLoading] = useState(false)

  function pay(r: RentalHistoryItem) {
    setRentals([r, ...rentals])
    addNotification({
      id: r.id,
      title: 'Демо-аренда подтверждена',
      message: r.productName + ' · ' + r.payment,
      createdAt: new Date().toLocaleString(),
      isRead: false,
    })
  }
  async function handleSend(message: string) {
    if (isLoading || !message.trim()) return

    setMessages((previous) => [
      ...previous,
      {
        id: crypto.randomUUID(),
        role: 'user',
        content: message,
        createdAt: new Date().toLocaleTimeString(),
      },
    ])

    setIsLoading(true)

    try {
      const response = await fetch('/api/jarvis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      })
      if (!response.ok) throw Error()
      const { answer } = await response.json()
      setMessages((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: answer,
          createdAt: new Date().toLocaleTimeString(),
        },
      ])
    } catch {
      setMessages((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: 'Джарвис недоступен. Попробуйте ещё раз позже.',
          createdAt: new Date().toLocaleTimeString(),
        },
      ])
    } finally {
      setIsLoading(false)
    }
  }

  const navigation = [
    { id: 'ai', label: 'Jarvis' },
    { id: 'catalog', label: 'Каталог' },
    { id: 'jobs', label: 'Работа' },
    { id: 'notifications', label: t('Уведомления') + ' (' + unreadCount + ')' },
    { id: 'profile', label: 'Мой профиль' },
  ] as const
  return (
    <div className="min-h-screen bg-[#f3f6fc] text-[#131e3d]">
      <header className="border-b border-gray-200 bg-white px-6 py-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5">
          <button
            className="flex items-center gap-3 cursor-pointer text-2xl font-extrabold tracking-tight"
            onClick={() => navigate('catalog')}
          >
            <img className="size-11" src="/hub.svg" alt="" />
            <span>
              Arenda<span className="text-[#363bcc]">Hub</span>
            </span>
          </button>{' '}
          <nav className="flex flex-wrap gap-2">
            {navigation.map((item) => {
              const Icon = item.id === 'ai' ? null : icons[item.id]
              return (
                <button
                  key={item.id}
                  aria-pressed={
                    item.id === 'profile'
                      ? !['jobs', 'catalog', 'notifications', 'ai'].includes(
                          page,
                        )
                      : page === item.id
                  }
                  className="flex items-center gap-2 cursor-pointer rounded-xl px-3 py-2 font-medium hover:bg-indigo-50 aria-pressed:bg-[#363bcc] aria-pressed:text-white"
                  onClick={() => navigate(item.id)}
                >
                  {Icon ? (
                    <Icon size={19} />
                  ) : (
                    <img
                      src="/jarvis.png"
                      className="size-8 rounded-full"
                      alt=""
                    />
                  )}
                  {t(item.label)}
                </button>
              )
            })}
          </nav>
          <div className="tools flex items-center gap-3">
            <Inbox account={id} />
            <select
              className="rounded-xl bg-slate-100 p-2 font-bold"
              aria-label="Қазақша / Русский / English"
              value={language}
              onChange={(e) => {
                localStorage.setItem('hub.lang', e.target.value)
                document.documentElement.lang = e.target.value
                setLanguage(e.target.value)
              }}
            >
              <option value="kk">ҚАЗ</option>
              <option value="ru">РУС</option>
              <option value="en">ENG</option>
            </select>
          </div>
        </div>
      </header>
      {page === 'jobs' && <Jobs />}

      {['catalog', 'favorites'].includes(page) && (
        <Catalog
          key={page + revision}
          favorites={favorites}
          only={page === 'favorites'}
          toggle={(key) =>
            saveFavorites(
              favorites.includes(key)
                ? favorites.filter((k) => k !== key)
                : [key, ...favorites],
            )
          }
          auto={auto}
          history={() => navigate('rentals')}
          pay={pay}
          ask={() => navigate('ai')}
          all={() => navigate('catalog')}
        />
      )}
      {page === 'profile' && (
        <main className="mx-auto max-w-6xl pt-6 px-4">
          <div className="panel">
            <h1 className="mb-5 text-2xl font-bold">
              {t('Мой профиль')} · {l('Демо', 'Демо', 'Demo')}
            </h1>{' '}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {menu.map(([k, label, Icon]) => (
                <button key={k} className="navtile" onClick={() => navigate(k)}>
                  <Icon />
                  {t(label)}
                  {k === 'favorites'
                    ? ' (' + favorites.length + ')'
                    : k === 'rentals'
                      ? ' (' + rentals.length + ')'
                      : ''}
                  <ChevronRight className="ml-auto" />
                </button>
              ))}
              <button
                className="navtile text-rose-600"
                onClick={() => switchTo('')}
              >
                <LogOut />
                {t('Выйти')}{' '}
              </button>
            </div>
          </div>
          <UserProfile
            user={user}
            products={id === 'demo' ? products : []}
            onSave={(u) => {
              setUser(u)
              save({ ...accounts, [id]: u.fullName })
            }}
          />
        </main>
      )}
      {['settings', 'about', 'add', 'rentals'].includes(page) && (
        <main className="mx-auto max-w-2xl p-5">
          <button className="mb-4" onClick={() => navigate('profile')}>
            {t('← Мой профиль')}{' '}
          </button>
          <section className="panel space-y-5">
            <h1 className="text-2xl font-bold">
              {t(menu.find(([k]) => k === page)?.[1] || '')}
            </h1>
            {page === 'settings' && (
              <label className="flex gap-3">
                <input
                  type="checkbox"
                  checked={auto}
                  onChange={() => setAuto(!auto)}
                />
                {t('Автоматически менять баннер каждые 5 секунд')}{' '}
              </label>
            )}
            {page === 'about' && (
              <p>
                {t(
                  'Arenda Hub помогает найти вещи в аренду в Казахстане. Выберите товар и даты, чтобы рассчитать стоимость. Профили, избранное и заказы хранятся в этом браузере. Демо-оплата не списывает деньги и не резервирует реальные товары.',
                )}{' '}
              </p>
            )}
            {page === 'rentals' && <RentalHistory rentals={rentals} />}
            {page === 'add' && (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!name.trim()) return
                  const key = crypto.randomUUID()
                  save({ ...accounts, [key]: name.trim() })
                  switchTo(key)
                }}
              >
                <p>
                  {t(
                    'Локальный демо-профиль. Переключиться между пользователями можно через «Выйти».',
                  )}{' '}
                </p>
                <input
                  required
                  maxLength={48}
                  className="w-full rounded-xl border p-3"
                  placeholder={t('Имя пользователя')}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <button disabled={!name.trim()} className="primary">
                  {t('Добавить и войти')}{' '}
                </button>
              </form>
            )}
          </section>
        </main>
      )}
      {page === 'notifications' && (
        <NotificationList
          notifications={notifications}
          onRead={markAsRead}
          onReadAll={markAllAsRead}
        />
      )}

      {page === 'ai' && (
        <AIAssistant
          messages={messages}
          onSend={handleSend}
          isLoading={isLoading}
        />
      )}
    </div>
  )
}

export default App
