import { preparePhoto } from './photo'
import { Camera } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Bell, CalendarDays, ChevronRight, Heart, LogOut, MessageCircle, Package, Pencil, Plus, UserRound, Wallet, X } from 'lucide-react'
import { api, clearSession, type Profile } from './catalogSession'
import './profileHome.css'

function Avatar({me, revision = 0}: {me: Profile; revision?: number}) {
  const [failed, setFailed] = useState(-1)
  if (failed !== revision) return <img className="person-avatar" alt="" style={{objectFit:'cover'}}
    src={'/api/v1/profile-images/' + me.id + '/avatar?v=' + revision} onError={() => setFailed(revision)}/>
  return <span className="person-avatar" aria-hidden="true">{me.full_name.trim().split(/\s+/).slice(0,2).map(word => word[0]).join('').toUpperCase()}</span>
}

const links = [
  [7, 'Мой профиль', UserRound], [2, 'Мои аренды', CalendarDays],
  [1, 'Избранное', Heart], [3, 'Сообщения', MessageCircle],
  [4, 'Уведомления', Bell], [5, 'Пайда Club', Wallet], [6, 'Сдать вещь', Plus],
] as const

export function ProfileMenu({me}: {me: Profile}) {
  const drawer = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  async function logout() {
    try {
      await api('auth/logout','POST')
      clearSession()
    } catch { setError('Не удалось выйти. Повторите попытку.') }
  }
  return <>
    <button className="person-trigger" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>
      <Avatar me={me}/><span>{me.full_name}</span>
    </button>
    <dialog ref={drawer} aria-label="Меню профиля" className="person-drawer"
      onClick={e => { if (e.target === e.currentTarget) drawer.current?.close() }}>
      <div>
        <header><Avatar me={me}/><div><b>{me.full_name}</b><small>{me.email}</small></div>
          <button aria-label="Закрыть" onClick={() => drawer.current?.close()}><X/></button>
        </header>
        <a className="person-banner" href="/?account&tab=6"><Plus/>Сдать вещь<ChevronRight/></a>
        {links.slice(0,-1).map(([tab, label, Icon]) =>
          <a href={'/?account&tab=' + tab} key={tab}><Icon size={20}/>{label}<ChevronRight size={16}/></a>)}
        <button onClick={logout}><LogOut size={20}/>Выйти и сменить аккаунт</button>
        {error && <p role="alert">{error}</p>}
      </div>
    </dialog>
  </>
}

type Listing = {image?:string;id:string; title:string; city:string; price_per_day:number; status:string}
type Props = {
  me: Profile; favorites: number; rentals: number; balance: number
  go: (tab:number) => void; view: (id:string) => void
  save: (fields: {full_name:string; phone:string}) => Promise<void>
}
export function ProfileHome({me, favorites, rentals, balance, go, view, save}: Props) {
  const [mine, setMine] = useState<Listing[]>()
  const [failed, setFailed] = useState(false)
  const [revision, refresh] = useState(0)
  const [upload, status] = useState('')
  const [busy, setBusy] = useState(false)
  function picker(kind: 'avatar' | 'cover') {
    return <label className={'photo-picker pick-' + kind}><Camera size={17}/>
      {kind === 'cover' ? 'Сменить фон' : 'Сменить фото'}
      <input type="file" accept="image/*" disabled={busy} onChange={async e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (!file) return
        setBusy(true)
        status('Загружаем…')
        try {
          await api('profile-images/' + kind,'PUT',await preparePhoto(file))
          refresh(x => x+1)
          status('Фото сохранено')
        } catch (err) { status(err instanceof Error ? err.message : 'Ошибка загрузки') }
        finally { setBusy(false) }
      }}/>
    </label>
  }
  const [editing, edit] = useState(false)
  useEffect(() => {
    let active = true
    api<{items: Listing[]}>('users/me/listings').then(data => {
      if (active) setMine(data.items.filter(item => item.status === 'active'))
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [me.id])
  return <section className="person-home">
    <article className="person-card">
      <div className="person-cover">
        <img key={revision} src={'/api/v1/profile-images/' + me.id + '/cover?v=' + revision} alt="" onError={e => e.currentTarget.hidden=true}/>
        {picker('cover')}
      </div>
      <div className="person-bio">
        <div className="avatar-edit"><Avatar me={me} revision={revision}/>{picker('avatar')}</div>
        <div><h1>{me.full_name}</h1><small>{me.email}</small></div>
        <button onClick={() => edit(!editing)}><Pencil size={16}/>{editing ? 'Отмена' : 'Изменить профиль'}</button>
      </div>
      {upload && <p role="status">{upload}</p>}
      {editing && <form onSubmit={e => {
        e.preventDefault()
        const fields = new FormData(e.currentTarget)
        void save({full_name:String(fields.get('full_name')).trim(),phone:String(fields.get('phone')).trim()})
      }}>
        <label>Имя и фамилия<input name="full_name" required defaultValue={me.full_name}/></label>
        <label>Телефон<input type="tel" name="phone" defaultValue={me.phone ?? ''}/></label>
        <button>Сохранить</button>
      </form>}
    </article>
    <div className="person-stats">
      <button onClick={() => go(2)}><CalendarDays/>Аренды<b>{rentals}</b></button>
      <button onClick={() => go(1)}><Heart/>Избранное<b>{favorites}</b></button>
      <button onClick={() => go(5)}><Wallet/>Пайда Club<b>{balance}</b></button>
    </div>
    <article>
      <footer><h2>Мои объявления {mine && '· ' + mine.length}</h2>
        <button className="person-banner" onClick={() => go(6)}><Plus size={18}/>Сдать вещь</button>
      </footer>
      {failed ? <p role="alert">Не удалось загрузить объявления</p> : !mine ? <p>Загрузка…</p> :
        mine.length ? mine.map(item => <button key={item.id} className="person-row" onClick={() => view(item.id)}>
           {item.image ? <img src={'/api/v1/images/'+item.image} width="58" height="52" alt="" style={{height:52,objectFit:'cover',borderRadius:8}}/> : <Package/>}{item.title}<small>{item.city}</small><b>{item.price_per_day} ₸ / сутки</b><ChevronRight/>
        </button>) : <div className="person-empty"><Package/><h2>Пока нет объявлений</h2>
          <p>Добавьте фото, укажите цену за сутки и опубликуйте первую вещь.</p></div>}
    </article>
  </section>
}
