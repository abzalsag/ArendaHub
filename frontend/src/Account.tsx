import './account.css'
import { Publish } from './Publish'
import { ProfileHome } from './ProfileHome'
import { useEffect, useState, type FormEvent } from 'react'
import { RentalNotice } from './RentalInbox'
import { useInbox, rentalDates } from './inbox'
import { api, saveSession, clearSession, rememberProfile, catalogProfile, type Profile } from './catalogSession'
import { productPhoto } from './products'
import {
  ArrowLeft,
  Heart,
  MessageCircle,
  CalendarDays,
  Bell,
  CreditCard,
  Plus,
  UserRound,
  Search,
} from 'lucide-react'

type Product = {
  id: string
  title: string
  price_per_day: number
  city: string
  owner_id: string
  description: string
  image?: string
  gallery?: string[]
}
import { RentalReceipt } from './RentalReceipt'
export type Rental = {
  listing_id:string
  released:boolean
  received_at?:string
  returned_at?:string
  confirmed_at?:string
  paid_at?:string
  refunded_at?:string
  points?:number
  amount?:number
  renter_name:string
  owner_name:string
  id: string
  owner_id: string
  renter_id: string
  title: string
  starts_at: string
  ends_at: string
  status: string
  method?: string
  agreed_total_kzt: number
}
type Message = {
  id: string
  listing_id: string
  sender: string
  recipient: string
  body: string
  title: string
  read_at: string
  created_at: string
}
type Card = {
  number: number
  balance: number
  history?: { kind: string; points: number; created_at: string }[]
}
const sections = [
  'Каталог',
  'Избранное',
  'Мои аренды',
  'Чат',
  'Уведомления',
  'Пайда Club',
  'Сдать вещь',
  'Профиль',
]
const icons = [
  Search,
  Heart,
  CalendarDays,
  MessageCircle,
  Bell,
  CreditCard,
  Plus,
  UserRound,
]
const labels: Record<string, string> = {
  pending: 'Заявка на аренду',
  dates_available:'Даты снова свободны',
  rejected: 'Отклонено',
  cancelled: 'Отменено',
  confirmed: 'Подтверждено',
  received: 'Арендатор получил товар',
  completed: 'Аренда завершена',
  paid: 'Оплачено',
  review: 'Новый отзыв',
  message: 'Новое сообщение',
}
const selected = new URLSearchParams(location.search).get('listing')
const date = (s: string) => new Date(s).toLocaleString('ru-RU')
function form(e: FormEvent<HTMLFormElement>) {
  e.preventDefault()
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<
    string,
    string
  >
}
function Text({ send }: { send: (body: string) => Promise<void> }) {
  return (
    <form
      onSubmit={(e) => {
        const f = e.currentTarget
        const d = form(e)
        void send(d.body)
          .then(() => f.reset())
          .catch(() => {})
      }}
    >
      <input name="body" required maxLength={2000} placeholder="Сообщение" />
      <button>Отправить</button>
    </form>
  )
}
export default function Account() {
  const [me, user] = useState<Profile | null>(catalogProfile)
  const [security, settings] = useState<{
    verified: boolean
    role: string
    items: { id: string; current_session: boolean; refreshed_at: string }[]
  }>()
  const loadSecurity = async () =>
    settings(await api<NonNullable<typeof security>>('auth/sessions'))
  const [register, mode] = useState(false)
  const [tab, show] = useState(() => {
    const n = Number(new URLSearchParams(location.search).get('tab'))
    return Number.isInteger(n) && n > 0 && n < sections.length ? n : 7
  })
  const [error, warn] = useState('')
  const [notice, info] = useState('')
  const [version, update] = useState(0)
  const [rentals, bookings] = useState<Rental[]>([])
  const [favorites, likes] = useState<Product[]>([])
  const {notes,live,revision,refresh} = useInbox()
  const [card, club] = useState<Card>()
  const [filter,setFilter]=useState('')
  const [unread,onlyUnread]=useState(false)
  const [thread,setThread]=useState('')
  const [messages, chat] = useState<Message[]>([])
  const [items, products] = useState<Product[]>([])
  const [categories, cats] = useState<{ id: number; name: string }[]>([])
  const [query, search] = useState('')
  const [page, offset] = useState(0)
  const problem = (e: unknown) =>
    warn(e instanceof Error ? e.message : 'Ошибка подключения')
  useEffect(() => {
    document.querySelector('.ah-account > nav [aria-pressed="true"]')?.scrollIntoView({block:'nearest', inline:'nearest'})
  }, [tab, me])
  function go(n: number) {
    window.history.replaceState(null, '', '/?account&tab=' + n)
    settings(undefined)
    show(n)
    warn('')
    info('')
  }
  async function submit(task: () => Promise<void>, success = '') {
    warn('')
    info('')
    try {
      await task()
      info(success)
      refresh()
      update((x) => x + 1)
    } catch (e) {
      problem(e)
    }
  }
  async function change(path: string, body?: unknown, method = 'POST') {
    await api(path, method, body)
  }
  function view(id: string) {
    location.assign('/?product=' + encodeURIComponent(id))
  }
  useEffect(() => {
    if (!me) return
    api<{ items: { id: number; name: string }[] }>('categories')
      .then((d) => {
        cats(d.items)
        const listing = new URLSearchParams(location.search).get('listing')
        if (listing) return view(listing)
      })
      .catch(problem)
  }, [me])
  useEffect(() => {
    if (!me) return
    let current = true
    Promise.all([
      api<Rental[]>('rentals/me'),
      api<Product[]>('favorites'),
      api<Card[]>('club'),
      api<Message[]>('messages'),
    ])
      .then(([r, f, c, m]) => {
        if (current) {
          bookings(r)
          likes(f)
          club(c[0])
          chat(m)
        }
      })
      .catch(problem)
    return () => {
      current = false
    }
  }, [me, version, revision])
  useEffect(() => {
    if (!me || tab !== 0) return
    let current = true
    const timer = setTimeout(
      () =>
        api<Product[]>(
          'search?q=' + encodeURIComponent(query) + '&offset=' + page,
        )
          .then((d) => {
            if (current) products(d)
          })
          .catch(problem),
      220,
    )
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [query, page, me, tab, version])
  const send =
    (listing_id: string, recipient: string) => async (body: string) => {
      try {
        await change('messages', { listing_id, recipient, body })
        go(3)
      } catch (e) {
        problem(e)
        throw e
      }
    }
  const liked = (id: string) => favorites.some((f) => f.id === id)
  const heart = (id: string) => (
    <button
      aria-label="Избранное"
      onClick={() =>
        submit(() =>
          change('favorites/' + id, undefined, liked(id) ? 'DELETE' : 'PUT'),
        )
      }
    >
      <Heart size={18} fill={liked(id) ? 'currentColor' : 'none'} />
    </button>
  )
  const conversation=(m:Message)=>m.listing_id+':'+(m.sender===me?.id?m.recipient:m.sender)
  const threads=new Map(messages.map(m=>[conversation(m),m.title]))
  const shownMessages=messages.filter(m=>(!thread||thread===conversation(m))&&(!unread||(!m.read_at&&m.recipient===me?.id))&&(m.title+' '+m.body).toLowerCase().includes(filter.trim().toLowerCase()))
  const shownNotes=notes.filter(n=>!unread||!n.read_at)
  return (
    <main className="ah-account">
      <header>
        <a href="/">
          <ArrowLeft size={17} /> Arenda Hub
        </a>
        {me && (
          <>
            <strong>{me.full_name}</strong>
            <button
              onClick={() =>
                security ? settings(undefined) : submit(loadSecurity)
              }
            >
              Безопасность
            </button>
            <button
              onClick={() =>
                submit(async () => {
                  await api('auth/logout', 'POST')
                  clearSession()
                })
              }
            >
              Выйти
            </button>
          </>
        )}
      </header>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {me && security && (
        <article>
          <h2>Безопасность аккаунта</h2>
          <p>
            Роль · {security.role} ·{' '}
            {security.verified ? 'Почта подтверждена' : 'Почта не подтверждена'}
          </p>
          {!security.verified && (
            <>
              <button
                onClick={() =>
                  submit(async () => {
                    await api('auth/verify-request', 'POST')
                  }, 'Проверьте локальную почту Mailpit. Код действует 15 минут.')
                }
              >
                Получить код
              </button>
              <form
                onSubmit={(e) => {
                  const d = form(e)
                  submit(async () => {
                    await api('auth/verify', 'POST', d)
                    await loadSecurity()
                  }, 'Почта подтверждена')
                }}
              >
                <input name="code" placeholder="Код подтверждения" required />
                <button>Подтвердить почту</button>
              </form>
            </>
          )}
          <h2>Активные сеансы</h2>
          {security.items.map((i) => (
            <footer key={i.id}>
              {date(i.refreshed_at)}{' '}
              {i.current_session ? (
                'Текущий сеанс'
              ) : (
                <button
                  onClick={() =>
                    submit(async () => {
                      await api('auth/sessions/' + i.id, 'DELETE')
                      await loadSecurity()
                    })
                  }
                >
                  Завершить сеанс
                </button>
              )}
            </footer>
          ))}
          <button
            onClick={() =>
              submit(async () => {
                await api('auth/logout-all', 'POST')
                clearSession()
              })
            }
          >
            Выйти на всех устройствах
          </button>
        </article>
      )}
      {!me ? (
        <article className="login">
          <h1>{register ? 'Регистрация' : 'Личный кабинет'}</h1>
          <p>
            После входа откроется {selected ? 'объявление' : 'главный каталог'}.
          </p>
          <form
            onSubmit={(e) => {
              const d = form(e)
              submit(async () => {
                const v = await api<{
                  user: Profile
                  token: string
                  session: string
                }>('auth/' + (register ? 'register' : 'login'), 'POST', d)
                saveSession(v)
                rememberProfile(v.user)
                const params=new URLSearchParams(location.search)
                if(selected){
                  const next=new URLSearchParams({product:selected})
                  for(const key of ['from','to'])if(params.has(key))next.set(key,params.get(key)!)
                  location.replace('/?'+next)
                }
                else if(params.has('admin'))location.replace('/?admin')
                else location.replace('/')
              })
            }}
          >
            {register && (
              <input required aria-label="Имя и фамилия" autoComplete="name" name="full_name" placeholder="Имя и фамилия" />
            )}
            <input type="email" aria-label="Почта" autoComplete="email" name="email" placeholder="Почта" required />
            <input
              type="password"
              name="password"
              required
              minLength={8}
              aria-label="Пароль" autoComplete={register?"new-password":"current-password"} placeholder="Пароль от 8 символов"
            />
            <button>{register ? 'Создать аккаунт' : 'Войти'}</button>
          </form>
          <button
            onClick={() => {
              mode(!register)
              warn('')
            }}
          >
            {register ? 'Уже есть аккаунт' : 'Зарегистрироваться'}
          </button>
          {!register && (
            <details>
              <summary>Забыли пароль?</summary>
              <p>В локальном режиме письма доступны в Mailpit.</p>
              <form
                onSubmit={(e) => {
                  const d = form(e)
                  submit(async () => {
                    await api('auth/forgot', 'POST', d)
                  }, 'Если аккаунт найден, код отправлен. Проверьте Mailpit.')
                }}
              >
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="Почта аккаунта"
                />
                <button>Отправить код</button>
              </form>
              <form
                onSubmit={(e) => {
                  const f = e.currentTarget
                  const d = form(e)
                  submit(async () => {
                    await api('auth/reset', 'POST', d)
                    f.reset()
                    f.closest('details')?.removeAttribute('open')
                  }, 'Войдите с новым паролем.')
                }}
              >
                <input name="code" required placeholder="Код из письма" />
                <input
                  name="password"
                  required
                  type="password"
                  minLength={8}
                  placeholder="Новый пароль"
                />
                <button>Изменить пароль</button>
              </form>
            </details>
          )}
        </article>
      ) : (
        <>
          <nav>
            {sections.map((name, i) => {
              const Icon = icons[i]
              return (
                <button
                  key={name}
                  aria-pressed={tab === i}
                  onClick={() => i === 0 ? location.assign('/') : go(i)}
                >
                  <Icon size={17} />
                  {name}
                  {i===3 && messages.some(m=>m.recipient===me.id&&!m.read_at) && ' · '+messages.filter(m=>m.recipient===me.id&&!m.read_at).length}
                  {i === 4 && notes.some((n) => !n.read_at) ? ' · '+notes.filter(n=>!n.read_at).length : ''}
                </button>
              )
            })}
          </nav>
              {tab === 7 ? (
                <ProfileHome me={me} favorites={favorites.length} rentals={rentals.length}
                  balance={card?.balance ?? 0} go={go} view={(id) => view(id)}
                  save={(fields) => submit(async () => {
                    const updated = await api<Profile>('users/me', 'PATCH', fields)
                    rememberProfile(updated)
                    user(updated)
                  }, 'Профиль обновлён')} />
              ) : <h1>{sections[tab]}</h1>}
              {tab === 0 && (
                <input
                  placeholder="Название или город"
                  value={query}
                  onChange={(e) => {
                    search(e.target.value)
                    offset(0)
                  }}
                />
              )}
              {tab < 2 && (
                <div className="goods">
                  {(tab ? favorites : items).map((i) => (
                    <article key={i.id}>
                      <button
                        className="preview"
                        onClick={() => view(i.id)}
                      >
                        <div className="photo">
                          {i.image ? (
                            <img src={'/api/v1/images/' + i.image} />
                          ) : (
                            productPhoto(i.title)
                          )}
                        </div>
                        {i.title}
                      </button>
                      <footer>
                        {i.price_per_day} ₸ / сутки {heart(i.id)}
                      </footer>
                    </article>
                  ))}
                </div>
              )}
              {tab === 0 && (
                <footer>
                  <button disabled={!page} onClick={() => offset(page - 20)}>
                    Назад
                  </button>
                  <span>{page / 20 + 1}</span>
                  <button
                    disabled={items.length < 20}
                    onClick={() => offset(page + 20)}
                  >
                    Далее
                  </button>
                </footer>
              )}
              {tab === 2 &&
                rentals.map((r) => {
                  const owner = r.owner_id === me.id
                  const path = 'rentals/' + r.id + '/'
                  const action = (name: string, label: string) => (
                    <button
                      onClick={() =>
                        submit(() => change(path + name, undefined, 'PATCH'))
                      }
                    >
                      {label}
                    </button>
                  )
                  return (
                    <article key={r.id}>
                      <div className="rental-summary">
                      <small>
                        {owner ? 'Сдаю' : 'Арендую'} · {r.status==='confirmed' && r.received_at ? 'Аренда в процессе' : labels[r.status]}
                      </small>
                      <h2>
                        {r.title} · {r.agreed_total_kzt} ₸
                      </h2>
                      <p>
                        {owner ? 'Арендатор · ' + r.renter_name : 'Владелец · ' + r.owner_name}<br/>
                        {rentalDates(r.starts_at,r.ends_at)}{' '}
                        {r.refunded_at ? '· Демо-оплата возвращена' : r.method && '· Демо-оплата через ' + r.method}
                      </p>
                      {r.confirmed_at && <RentalReceipt rental={r}/>}
                      </div>
                      {r.released && !owner && <a href={'/?product='+r.listing_id}>Проверить даты и подать заявку снова →</a>}
                      {r.status==='rejected' && !r.released && notes.some(n=>n.rental_id===r.id && n.payload?.reason==='dates_busy') &&
                        <small className="busy-reason">Даты заняты · заявка отклонена автоматически</small>}
                      {r.status === 'pending' && owner && (
                        <>
                          {action('confirm', 'Подтвердить')}
                          {action('reject', 'Отклонить')}
                        </>
                      )}
                      {!owner && r.status === 'confirmed' && !r.method && (
                        <form
                          onSubmit={(e) => {
                            const d = form(e)
                            submit(
                              () =>
                                change(path + 'pay', {
                                  method: d.method,
                                  points: Number(d.points || 0),
                                }),
                              'Демо-оплата прошла. Деньги не списаны.',
                            )
                          }}
                        >
                          <select name="method">
                            <option>Kaspi</option>
                            <option>Halyk</option>
                            <option>Forte</option>
                          </select>
                          {card && (
                            <label>
                              Списать бонусы{' '}
                              <input
                                name="points"
                                type="number"
                                min={0}
                                max={Math.min(card.balance, r.agreed_total_kzt)}
                                defaultValue={0}
                              />
                            </label>
                          )}
                          <button>Оплатить в деморежиме</button>
                        </form>
                      )}
                      {r.status === 'confirmed' && r.method && (
                        r.received_at ? <>
                          <p>{owner ? 'Арендатор получил товар' : 'Вы получили товар'} · {date(r.received_at)}</p>
                          {owner ? action('complete', 'Подтвердить возврат') : <small>После возврата владелец подтвердит получение товара.</small>}
                        </> : owner ? <p>Ожидаем подтверждения получения от арендатора</p> : <>
                          <p>Нажмите после получения товара. После этого отменить бронь нельзя.</p>
                          {action('receive', 'Я получил товар')}
                        </>
                      )}
                      {r.returned_at && <p>Владелец подтвердил возврат · {date(r.returned_at)}</p>}
                      {!r.received_at && ['confirmed', 'pending'].includes(r.status) &&
                        action('cancel', 'Отменить')}
                      {r.status === 'completed' && (
                        <form
                          onSubmit={(e) => {
                            const d = form(e)
                            submit(
                              () =>
                                change(path + 'reviews', {
                                  rating: Number(d.rating),
                                  body: d.body,
                                }),
                              'Отзыв опубликован',
                            )
                          }}
                        >
                          <select name="rating">
                            {[5, 4, 3, 2, 1].map((n) => (
                              <option key={n} value={n}>
                                {n} ★
                              </option>
                            ))}
                          </select>
                          <input
                            name="body"
                            placeholder="Поделитесь впечатлениями"
                          />
                          <button>Оставить отзыв</button>
                        </form>
                      )}
                    </article>
                  )
                })}
              {(tab===3||tab===4)&&<div className="ah-toolbar">
                {tab===3&&<>
                  <input type="search" aria-label="Поиск в чате" placeholder="Товар или сообщение" value={filter} onChange={e=>setFilter(e.target.value)}/>
                  <select aria-label="Диалог" value={thread} onChange={e=>setThread(e.target.value)}>
                    <option value="">Все диалоги</option>
                    {[...threads].map(([id,title])=><option key={id} value={id}>{title} · {id.split(':')[1].slice(0,6)}</option>)}
                  </select>
                </>}
                <button aria-pressed={unread} onClick={()=>onlyUnread(!unread)}>{unread?'Показать все':'Только непрочитанные'}</button>
              </div>}
              {tab===4&&!!notes.length&&!shownNotes.length&&<p>Все уведомления прочитаны</p>}
              {tab === 3 && (
                <>
                  <p>{live ? 'Чат подключён' : 'Подключение…'}</p>
                  {!!messages.length&&!shownMessages.length&&<p>Нет сообщений по этим фильтрам</p>}
                  {shownMessages.map((m) => {
                    const incoming = m.recipient === me.id
                    return (
                      <article className={incoming?"ah-in":"ah-out"} key={m.id}>
                        <small>
                          {incoming ? 'Входящее' : 'Вы'} · {m.title} ·{' '}
                          {date(m.created_at)} {m.read_at ? '✓✓' : ''}
                        </small>
                        <p>{m.body}</p>
                        {incoming && (
                          <>
                            {!m.read_at && (
                              <button
                                onClick={() =>
                                  submit(() =>
                                    change(
                                      'messages/' + m.id + '/read',
                                      undefined,
                                      'PATCH',
                                    ),
                                  )
                                }
                              >
                                Прочитано
                              </button>
                            )}
                            <Text send={send(m.listing_id, m.sender)} />
                          </>
                        )}
                      </article>
                    )
                  })}
                </>
              )}
              {tab === 4 &&
                shownNotes.map((n) => (
                  <article key={n.id}>
                    <small>{date(n.created_at)}</small>
                    <h2>{n.kind==='pending' && n.status!=='pending' ? labels[n.status] : labels[n.kind] || n.kind}</h2>
                    <RentalNotice note={n}/>
                    {!n.read_at && (
                      <button
                        onClick={() =>
                          submit(() =>
                            change(
                              'notifications/' + n.id + '/read',
                              undefined,
                              'PATCH',
                            ),
                          )
                        }
                      >
                        Прочитано
                      </button>
                    )}
                  </article>
                ))}
              {tab === 5 && (
                <>
                  <article className="club">
                    <strong>Пайда Club</strong>
                    <h1>
                      {card
                        ? card.balance + ' бонусов'
                        : '1 бонус за каждые 100 ₸'}
                    </h1>
                    {card ? (
                      '№ ' + String(card.number).padStart(8, '0')
                    ) : (
                      <button onClick={() => submit(() => change('club'))}>
                        Добавить карту
                      </button>
                    )}
                  </article>
                  <p>
                    Бонусы начисляются после возврата вещи. 1 бонус равен 1 ₸
                    при демо-оплате.
                  </p>
                  {card?.history?.map((v, i) => (
                    <article key={i}>
                      {date(v.created_at)} ·{' '}
                      {v.kind === 'refunded' ? 'Возвращено' : v.kind === 'earned' ? 'Начислено' : 'Списано'}{' '}
                      {Math.abs(v.points)}
                    </article>
                  ))}
                </>
              )}
              {tab === 6 && <Publish categories={categories} onPublished={view} />}
              {tab < 5 &&
                ![items, favorites, rentals, messages, notes][tab].length && (
                  <p>Здесь пока пусто</p>
                )}
        </>
      )}
    </main>
  )
}
