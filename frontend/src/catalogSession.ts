const key = 'arenda.session.v2'
export type Profile = { id: string; full_name: string; email: string; phone: string }
let current: Profile | null = null
export function catalogProfile() { return current }
export function rememberProfile(profile: Profile) { current = profile }
function forgetSession() {
  current = null
  sessionStorage.removeItem(key)
  sessionStorage.removeItem('arenda.catalog.profile')
}
export async function restoreProfile() {
  if (sessionStorage.getItem(key)) rememberProfile(await api<Profile>('users/me'))
}
export let access = ''
let pending: Promise<void> | undefined
export function saveSession(v: { token: string; session: string }) {
  sessionStorage.setItem(key, v.session)
  access = v.token
}
export function clearSession() {
  forgetSession()
  access = ''
  location.replace('/?account')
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
            forgetSession()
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
export async function api<T>(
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
  if (body && !(body instanceof File || body instanceof FormData))
    headers.set('Content-Type', 'application/json')
  const r = await fetch('/api/v1/' + path, {
    method,
    headers,
    body: body instanceof File || body instanceof FormData ? body : JSON.stringify(body),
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
  return r.status === 204 ? undefined as T : r.json()
}
