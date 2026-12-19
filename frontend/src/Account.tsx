import { useEffect, useState, type FormEvent } from 'react'
import { productPhoto } from './products'
import {
  ArrowLeft,
  Heart,
  MessageCircle,
  CalendarDays,
  Bell,
  CreditCard,
  Plus,
  Search,
} from 'lucide-react'
import './account.css'

type User = { id: string; full_name: string }
type Product = {
  id: string
  title: string
  price_per_day: number
  city: string
  owner_id: string
  description: string
  image?: string
}
type Rental = {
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
type Note = { id: string; kind: string; read_at: string; created_at: string }
const sections = [
  'Каталог',
  'Избранное',
  'Аренды',
  'Чат',
  'Уведомления',
  'Пайда Club',
  'Сдать вещь',
]
const icons = [
  Search,
  Heart,
  CalendarDays,
  MessageCircle,
  Bell,
  CreditCard,
  Plus,
]
const labels: Record<string, string> = {
  pending: 'Заявка на аренду',
  rejected: 'Отклонено',
  cancelled: 'Отменено',
  confirmed: 'Подтверждено',
  completed: 'Завершено',
  paid: 'Оплачено',
  review: 'Новый отзыв',
  message: 'Новое сообщение',
}
const selected = new URLSearchParams(location.search).get('listing')
const key = 'arenda.session.v2'
let access = ''
let pending: Promise<void> | undefined
function saveSession(v: { token: string; session: string }) {
  sessionStorage.setItem(key, v.session)
  access = v.token
}
function clearSession() {
  sessionStorage.removeItem(key)
  access = ''
  location.href = '/'
}
function rotate() {
  if (!pending) {
    pending = fetch('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Arenda-Refresh': '1' },
      body: JSON.stringify({ session: sessionStorage.getItem(key) }),
    })
      .then(async (r) => {
        if (!r.ok) {
          if (r.status === 401) {
            sessionStorage.removeItem(key)
            access = ''
            location.reload()
          }
          throw Error('Не удалось продлить сессию. Попробуйте ещё раз.')
        }
        saveSession(await r.json())
      })
      .finally(() => {
        pending = undefined
      })
  }
  return pending
}
const date = (s: string) => new Date(s).toLocaleString('ru-RU')
async function api<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  retry = true,
): Promise<T> {
  const headers = new Headers()
  if (
    !access &&
    sessionStorage.getItem(key) &&
    !['auth/login', 'auth/register', 'auth/forgot', 'auth/reset'].includes(path)
  )
    await rotate()
  const token = access
  if (token) headers.set('Authorization', 'Bearer ' + token)
  if (body && !(body instanceof File))
    headers.set('Content-Type', 'application/json')
  const r = await fetch('/api/v1/' + path, {
    method,
    headers,
    body: body instanceof File ? body : JSON.stringify(body),
  })
  if (!r.ok) {
    if (r.status === 401 && token && retry) {
      if (access === token) await rotate()
      return api<T>(path, method, body, false)
    }
    const msg: Record<number, string> = {
      429: 'Слишком много запросов. Подождите минуту.',
      422: 'Проверьте введённые данные.',
      401: 'Проверьте почту и пароль',
      400: 'Проверьте поля и даты',
      409: 'Действие уже выполнено, даты заняты или недостаточно бонусов',
      503: path.startsWith('auth/')
        ? 'Сервис недоступен. Для писем включите локальный Mailpit.'
        : 'Сервис временно недоступен. Для загрузки фото нужен MinIO.',
    }
    throw Error(
      msg[r.status] ||
        'Запрос не выполнен. Проверьте подключение и права доступа.',
    )
  }
  return r.json()
}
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
  const [me, user] = useState<User>()
  const [security, settings] = useState<{
    verified: boolean
    role: string
    items: { id: string; current_session: boolean; refreshed_at: string }[]
  }>()
  const loadSecurity = async () =>
    settings(await api<NonNullable<typeof security>>('auth/sessions'))
  const [register, mode] = useState(false)
  const [tab, show] = useState(0)
  const [error, warn] = useState('')
  const [notice, info] = useState('')
  const [version, update] = useState(0)
  const [rentals, bookings] = useState<Rental[]>([])
  const [favorites, likes] = useState<Product[]>([])
  const [notes, alerts] = useState<Note[]>([])
  const [card, club] = useState<Card>()
  const [messages, chat] = useState<Message[]>([])
  const [items, products] = useState<Product[]>([])
  const [categories, cats] = useState<{ id: number; name: string }[]>([])
  const [query, search] = useState('')
  const [page, offset] = useState(0)
  const [detail, open] = useState<Product>()
  const [reviews, ratings] = useState<
    { body: string; rating: number; average: number }[]
  >([])
  const [online, presence] = useState(false)
  const [live, connected] = useState(false)
  const problem = (e: unknown) =>
    warn(e instanceof Error ? e.message : 'Ошибка подключения')
  function go(n: number) {
    show(n)
    open(undefined)
    warn('')
    info('')
  }
  async function submit(task: () => Promise<void>, success = '') {
    warn('')
    info('')
    try {
      await task()
      info(success)
      update((x) => x + 1)
    } catch (e) {
      problem(e)
    }
  }
  async function change(path: string, body?: unknown, method = 'POST') {
    await api(path, method, body)
  }
  async function view(id: string) {
    const [v, images] = await Promise.all([
      api<Product & { owner: User }>('listings/' + id),
      api<{ id: string }[]>('listings/' + id + '/images'),
    ])
    open({ ...v, owner_id: v.owner.id, image: images[0]?.id })
    ratings([])
    presence(false)
  }
  useEffect(() => {
    if (sessionStorage.getItem(key))
      api<User>('users/me').then(user).catch(problem)
  }, [])
  useEffect(() => {
    if (!me) return
    api<{ items: { id: number; name: string }[] }>('categories')
      .then((d) => {
        cats(d.items)
        if (selected) return view(selected)
      })
      .catch(problem)
    let stopped = false,
      timer = 0
    let ws: WebSocket
    function connect() {
      ws = new WebSocket(
        (location.protocol === 'https:' ? 'wss://' : 'ws://') +
          location.host +
          '/api/v1/ws',
      )
      ws.onopen = () => ws.send(access)
      ws.onmessage = () => {
        connected(true)
        update((x) => x + 1)
      }
      ws.onclose = () => {
        if (!stopped) {
          connected(false)
          timer = window.setTimeout(() => {
            api<User>('users/me')
              .catch(problem)
              .finally(() => {
                if (!stopped) connect()
              })
          }, 4000)
        }
      }
    }
    connect()
    return () => {
      stopped = true
      clearTimeout(timer)
      ws.close()
    }
  }, [me])
  useEffect(() => {
    if (!me) return
    let current = true
    Promise.all([
      api<Rental[]>('rentals/me'),
      api<Product[]>('favorites'),
      api<Note[]>('notifications'),
      api<Card[]>('club'),
      api<Message[]>('messages'),
    ])
      .then(([r, f, n, c, m]) => {
        if (current) {
          bookings(r)
          likes(f)
          alerts(n)
          club(c[0])
          chat(m)
        }
      })
      .catch(problem)
    return () => {
      current = false
    }
  }, [me, version])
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
  }, [query, page, me, tab])
  useEffect(() => {
    if (!detail) return
    let current = true
    api<typeof reviews>('reviews/' + detail.owner_id)
      .then((d) => {
        if (current) ratings(d)
      })
      .catch(problem)
    const check = () =>
      api<{ online: boolean }>('presence/' + detail.owner_id)
        .then((d) => {
          if (current) presence(d.online)
        })
        .catch(problem)
    check()
    const t = setInterval(check, 15000)
    return () => {
      current = false
      clearInterval(t)
    }
  }, [detail])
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
            Аренды, переписка и бонусы сохраняются в аккаунте. Демо-профили на
            главной странице работают отдельно.
          </p>
          <form
            onSubmit={(e) => {
              const d = form(e)
              submit(async () => {
                const v = await api<{
                  user: User
                  token: string
                  session: string
                }>('auth/' + (register ? 'register' : 'login'), 'POST', d)
                saveSession(v)
                user(v.user)
              })
            }}
          >
            {register && (
              <input required name="full_name" placeholder="Имя и фамилия" />
            )}
            <input type="email" name="email" placeholder="Почта" required />
            <input
              type="password"
              name="password"
              required
              minLength={8}
              placeholder="Пароль от 8 символов"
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
                  onClick={() => go(i)}
                >
                  <Icon size={17} />
                  {name}
                  {i === 4 && notes.some((n) => !n.read_at) ? ' •' : ''}
                </button>
              )
            })}
          </nav>
          {detail ? (
            <article>
              <button onClick={() => open(undefined)}>← Назад</button>
              <div className="photo">
                {detail.image ? (
                  <img src={'/api/v1/images/' + detail.image} />
                ) : (
                  productPhoto(detail.title)
                )}
              </div>
              <h1>{detail.title}</h1>
              <p>
                {detail.city} · {detail.price_per_day} ₸ / сутки
              </p>
              <p>{detail.description}</p>
              {heart(detail.id)}
              {detail.owner_id === me.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    const file = new FormData(e.currentTarget).get(
                      'photo',
                    ) as File
                    submit(async () => {
                      const img = await api<{ id: string }>(
                        'listings/' + detail.id + '/images',
                        'POST',
                        file,
                      )
                      open({ ...detail, image: img.id })
                    }, 'Фото загружено')
                  }}
                >
                  <input
                    type="file"
                    name="photo"
                    required
                    accept="image/jpeg,image/png,image/webp"
                  />
                  <button>Загрузить фото</button>
                </form>
              ) : (
                <>
                  <h2>Даты аренды</h2>
                  <p>
                    Дата возврата не входит в стоимость. Владелец должен
                    подтвердить заявку.
                  </p>
                  <form
                    onSubmit={(e) => {
                      const d = form(e)
                      submit(async () => {
                        await change('rentals', { ...d, listing_id: detail.id })
                        go(2)
                      }, 'Заявка отправлена')
                    }}
                  >
                    <label>
                      Начало <input type="date" required name="start_date" />
                    </label>
                    <label>
                      Возврат <input type="date" required name="end_date" />
                    </label>
                    <button>Забронировать</button>
                  </form>
                  <h2>Владелец · {online ? 'в сети' : 'не в сети'}</h2>
                  <Text send={send(detail.id, detail.owner_id)} />
                </>
              )}
              <h2>
                Отзывы{' '}
                {reviews.length
                  ? Number(reviews[0].average).toFixed(1) + ' ★'
                  : 'пока отсутствуют'}
              </h2>
              {reviews.map((r, i) => (
                <p key={i}>
                  {r.rating} ★ · {r.body}
                </p>
              ))}
            </article>
          ) : (
            <>
              <h1>{sections[tab]}</h1>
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
                        onClick={() => submit(() => view(i.id))}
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
                      <small>
                        {owner ? 'Сдаю' : 'Арендую'} · {labels[r.status]}
                      </small>
                      <h2>
                        {r.title} · {r.agreed_total_kzt} ₸
                      </h2>
                      <p>
                        {r.starts_at.slice(0, 10)} → {r.ends_at.slice(0, 10)}{' '}
                        {r.method && '· Демо-оплата через ' + r.method}
                      </p>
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
                      {r.status === 'confirmed' &&
                        r.method &&
                        owner &&
                        action('complete', 'Подтвердить возврат')}
                      {['confirmed', 'pending'].includes(r.status) &&
                        !r.method &&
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
              {tab === 3 && (
                <>
                  <p>{live ? 'Чат подключён' : 'Подключение…'}</p>
                  {messages.map((m) => {
                    const incoming = m.recipient === me.id
                    return (
                      <article key={m.id}>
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
                notes.map((n) => (
                  <article key={n.id}>
                    <small>{date(n.created_at)}</small>
                    <h2>{labels[n.kind] || n.kind}</h2>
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
                      {v.kind === 'earned' ? 'Начислено' : 'Списано'}{' '}
                      {Math.abs(v.points)}
                    </article>
                  ))}
                </>
              )}
              {tab === 6 && (
                <article>
                  <form
                    onSubmit={(e) => {
                      const d = form(e)
                      submit(async () => {
                        const v = await api<Product>('listings', 'POST', {
                          ...d,
                          price_per_day: Number(d.price_per_day),
                          category_id: Number(d.category_id),
                        })
                        go(0)
                        await view(v.id)
                      }, 'Объявление создано. Теперь можно добавить фото.')
                    }}
                  >
                    <input
                      required
                      name="title"
                      minLength={3}
                      placeholder="Название"
                    />
                    <input name="city" required placeholder="Город" />
                    <select name="category_id" required>
                      {categories.map((c) => (
                        <option value={c.id} key={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      required
                      name="price_per_day"
                      type="number"
                      min={1}
                      placeholder="Цена в сутки, ₸"
                    />
                    <input required name="description" placeholder="Описание" />
                    <button>Опубликовать</button>
                  </form>
                </article>
              )}
              {tab < 5 &&
                ![items, favorites, rentals, messages, notes][tab].length && (
                  <p>Здесь пока пусто</p>
                )}
            </>
          )}
        </>
      )}
    </main>
  )
}
