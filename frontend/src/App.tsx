import './topbar.css'
import { InboxBell } from './RentalInbox'
import { ProfileMenu } from './ProfileHome'
import { api, catalogProfile } from './catalogSession'
import Advent from './Advent'
import { Payda } from './Payda'
import { Help, Together } from './Community'
import { t } from './translate'
import { Inbox, Jobs } from './Marketplace'
import { lang, l } from './market'
import { Menu, Languages, CircleHelp, LayoutGrid, CalendarDays, UserRound, Bell } from 'lucide-react'
const icons = {
  catalog: LayoutGrid,
  rentals: CalendarDays,
  profile: UserRound,
  notifications: Bell,
}
import { useState, useEffect } from 'react'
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
    demo: 'Гость',
  })
  const [demoId, switchTo] = useSaved('hub.current', 'demo')
  const profile = catalogProfile()
  const id = profile ? 'account.' + profile.id : demoId || 'guest'
  const view = new URLSearchParams(window.location.search).get('page')
  if (view === 'help') return <Help />
  if (view === 'bizbirgemiz') return <Together account={id || 'guest'} />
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
  const profile = catalogProfile()
  function navigate(to: Page) {
    if (new URLSearchParams(location.search).has('product')) window.history.replaceState(null,'','/')
    if (to === 'profile' || (profile && ['rentals','notifications','favorites'].includes(to))) {
      location.assign('/?account&tab=' + (to === 'notifications' ? 4 : to === 'rentals' ? 2 : to === 'favorites' ? 1 : 7))
      return
    }
    setPage(to)
    refresh((v) => v + 1)
    window.scrollTo(0, 0)
  }
  const [name, setName] = useState('')
  const [design, setDesign] = useSaved(id + '.payda.style', 0)
  const [club, setClub] = useSaved(id + '.payda', false)
  const [auto, setAuto] = useSaved(id + '.auto', true)
  const [recent, saveRecent] = useSaved<string[]>(id + '.viewed', [])
  const [serverLikes, setServerLikes] = useState<string[]>([])
  const [guestLikes,storeGuestLikes]=useSaved<string[]>('demo.likes',[])
  const [importing,setImporting]=useState(false)
  async function importLikes(){
    setImporting(true)
    const pending=[...guestLikes]
    try {
      for(const key of guestLikes){
        if(!serverLikes.includes(key)){
          await api('favorites/'+encodeURIComponent(key),'PUT')
          setServerLikes(old=>[...new Set([...old,key])])
        }
        pending.shift()
      }
      setLikeError('')
    } catch {setLikeError('Часть объявлений недоступна. Оставшиеся сохранены на устройстве.')}
    finally {storeGuestLikes(pending);setImporting(false)}
  }
  const [likeError, setLikeError] = useState('')
  useEffect(() => {
    if (!profile) return
    api<{id:string}[]>('favorites').then(rows => setServerLikes(rows.map(row => row.id)))
      .catch(() => setLikeError('Не удалось загрузить избранное'))
  }, [profile])
  async function toggleServerLike(key: string) {
    const liked = serverLikes.includes(key)
    try {
      await api('favorites/' + key, liked ? 'DELETE' : 'PUT')
      setServerLikes(old => liked ? old.filter(id => id !== key) : [...new Set([...old,key])])
      setLikeError('')
    } catch { setLikeError('Не удалось изменить избранное') }
  }
  const [favorites, saveFavorites] = useSaved<string[]>(id + '.likes', [])
  const [rentals, setRentals] = useSaved<RentalHistoryItem[]>(
    id + '.rentals',
    [],
  )
  const [user, setUser] = useSaved<UserProfileData>(id + '.user', {
    fullName: profile?.full_name ?? accounts[id],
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
        body: JSON.stringify({
          message,
          language,
          history: messages.filter((m) => m.id !== 'welcome').slice(-6).map((m) => ({
            role: m.role,
            content: m.content.slice(0, 800),
          })),
        }),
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
    { id: 'help', label: l('Помощь', 'Көмек', 'Help') },
    { id: 'catalog', label: 'Каталог' },
    { id: 'advent', label: '2027' },
    { id: 'bizbirgemiz', label: '#bizbirgemiz' },
    { id: 'notifications', label: t('Уведомления') + ' (' + unreadCount + ')' },
    { id: 'profile', label: 'Мой профиль' },
  ] as const
  return (
    <div className="min-h-screen bg-[#f3f6fc] text-[#131e3d]" onPointerDown={event=>{
      if (!(event.target as HTMLElement).closest('.market-menu')) {
        event.currentTarget.querySelector('.market-menu[open]')?.removeAttribute('open')
      }
    }}>
      <header className="market-head border-b border-gray-200 bg-white">
        <div className="market-bar">
          <button className="market-wordmark" onClick={() => navigate('catalog')} aria-label="Arenda Hub">
            <svg viewBox="0 0 52 46" width="46" height="42" aria-hidden="true">
              <path fill="#453de0" d="M2 35 19 5Q22 0 28 2L37 6 16 42H6Q-2 42 2 35"/>
              <path fill="#7663ff" d="M24 3Q30-1 34 6L50 35Q54 42 46 42H36L22 16Q18 8 24 3"/>
              <path fill="#ffb600" d="M25 28a7 7 0 1 1 0 14 7 7 0 1 1 0-14"/>
            </svg>
            <span>Arenda<b>Hub</b></span>
          </button>
           {profile && <a className="quick-publish" href="/?account&tab=6">{l('+ Сдать вещь','+ Жалға беру','+ List item')}</a>}
          <details className="market-menu"
            onBlur={e=>{
              if(e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open=false
            }}
            onKeyDown={e=>{
              if(e.key==='Escape'){
                e.currentTarget.open=false
                e.currentTarget.querySelector('summary')?.focus()
              }
            }}>
            <summary aria-label={l('Меню','Мәзір','Menu')}><Menu size={23}/></summary>
            <div className="market-options">
            <a className="chatnav" href="?account"><UserRound size={18}/>{l("Личный кабинет","Жеке кабинет","My account")}</a>
            {profile ? <a className="chatnav" href="?account&tab=3">Чат</a> : <Inbox account={id} />}
            <label>
              <Languages size={18} />
              {l('Язык','Тіл','Language')}
              <select
              className="rounded-xl bg-slate-100 p-2 font-bold"
              aria-label="Қазақша / Русский / English"
              value={language}
              onChange={(e) => {
                localStorage.setItem('hub.lang', e.target.value)
                document.documentElement.lang = e.target.value
                setLanguage(e.target.value)
                e.target.closest("details")?.removeAttribute("open")
              }}
            >
              <option value="kk">ҚАЗ</option>
              <option value="ru">РУС</option>
              <option value="en">ENG</option>
              </select>
            </label>

            </div>
          </details>
          <nav className="hub-nav flex flex-wrap gap-2">
            {navigation.map((item) => {
              if (item.id === 'profile' && profile) return <ProfileMenu key={item.id} me={profile} />
              if (item.id === 'notifications' && profile) return <InboxBell key={item.id}/>
              if (item.id === 'advent') return <Advent key={item.id} account={id} />
              if (item.id === 'help' || item.id === 'bizbirgemiz') {
                return (
                  <a key={item.id} href={'?page=' + item.id} target="_blank" rel="noopener"
                    className="flex items-center gap-2 rounded-xl px-3 py-2 font-medium hover:bg-indigo-50">
                    {item.id === 'help' ? <CircleHelp size={19} /> : <Heart size={19} className="text-indigo-600" />}
                    {item.label}
                  </a>
                )
              }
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
                  {item.id === 'profile' ? l('Войти','Кіру','Sign in') : t(item.label)}
                </button>
              )
            })}
          </nav>
        </div>
      </header>
      {likeError && <p role="alert">{likeError}</p>}
      {page === 'jobs' && <Jobs />}

      {profile && guestLikes.length>0 && page==='catalog' && <aside className="ah-import">
        <span>Избранное гостя на этом устройстве · {guestLikes.length}</span>
        <button disabled={importing} onClick={importLikes}>Перенести в мой аккаунт</button>
      </aside>}
      {['catalog', 'favorites'].includes(page) && (
        <Catalog
          key={page + revision}
          recent={recent}
          onView={(key) => saveRecent([key,...recent.filter(i=>i!==key)].slice(0,8))}
          jobs={() => navigate('jobs')}
          favorites={profile ? serverLikes : favorites}
          only={page === 'favorites'}
          toggle={profile ? toggleServerLike : (key) =>
            saveFavorites(
              favorites.includes(key)
                ? favorites.filter((k) => k !== key)
                : [key, ...favorites],
            )
          }
          auto={auto}
          history={() => navigate('rentals')}
          pay={pay}
          club={club}
          openClub={() => {
            if (profile) return location.assign('/?account&tab=5')
            if (!club) setClub(true)
            navigate('profile')
          }}
          all={() => navigate('catalog')}
        />
      )}
      {page === 'profile' && (
        <main className="profile-home mx-auto max-w-6xl py-6 px-4">
          <h1 className="mb-5 text-2xl font-bold">
              {t('Мой профиль')} · {l('Демо', 'Демо', 'Demo')}
            </h1>{' '}
          <div className="profile-overview">
            <Payda design={design} onDesign={setDesign} active={club} join={()=>setClub(true)} rentals={rentals}/>
            <div className="profile-actions">
              {menu.map(([k, label, Icon]) => (
                <button key={k} className="navtile" onClick={() => navigate(k)}>
                  <Icon />
                  {t(label)}
                  {k === 'favorites'
                    ? ' (' + (profile ? serverLikes : favorites).length + ')'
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
