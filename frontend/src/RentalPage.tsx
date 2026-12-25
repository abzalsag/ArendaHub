import { BookingCalendar } from './BookingCalendar'
import { overlaps, type useAvailability } from './useAvailability'
import { l } from './market'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Camera, ChevronLeft, ChevronRight, Heart, MapPin, Maximize2, Send, Share2, X } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { api, type Profile } from './catalogSession'
import { categories, details, listingPhoto, type Item } from './products'
import { preparePhoto } from './photo'
import { t } from './translate'
import './rentalPage.css'
const PickupMap = lazy(() => import('./PickupMap'))

type Props = {
  availability:ReturnType<typeof useAvailability>
  demo?: () => void
  item: Item; items: Item[]; similar: Item[]; me: Profile | null
  back: () => void; open: (item: Item) => void; active: boolean; toggle: () => void
}
type Review = {rating:number; body:string; average:number}
const money = (n:number) => n.toLocaleString('ru-RU') + ' ₸'
const message = (e:unknown) => e instanceof Error ? e.message : 'Ошибка подключения'

export function RentalPage({availability,item,items,similar,me,back,open,active,toggle,demo}:Props) {
  const [pin,mark]=useState(item.pin || '')
  const [city,locate]=useState(item.city)
  const [editing,edit]=useState(false)
  const owner = item.owner
  const mine = me?.id === owner.id
  const [images, setImages] = useState<string[]>(item.image ? [item.image] : [])
  const [index, select] = useState(0)
  const [reviews, setReviews] = useState<Review[]>()
  const [joined, setJoined] = useState('')
  const [online, presence] = useState<boolean>()
  const [error, warn] = useState('')
  const [notice, inform] = useState('')
  const [busy, lock] = useState(false)
  const params=new URLSearchParams(location.search)
  const from=params.get('from') || ''
  const to=params.get('to') || ''
  const validDay=(day:string)=>/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(day) && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().startsWith(day)
  const retry=params.get('product')===item.id && validDay(from) && validDay(to) && from<to
  const [start, setStart] = useState(retry?from:'')
  const [end, setEnd] = useState(retry?to:'')
  const zoom = useRef<HTMLDialogElement>(null)
  const today = availability.calendar?.today || ''
  const unavailable = !availability.calendar || availability.failed || overlaps(availability.calendar,start,end)
  const days = start >= today && end > start ? (Date.parse(end)-Date.parse(start))/86400000 : 0
  const canBook = !busy && !unavailable && days > 0 && days <= 365
  const address = [item.city,item.pickup].filter(Boolean).join(', ')
  const query = encodeURIComponent(address + ', Казахстан')
  const [ownerPage,setOwnerPage]=useState<{items:Item[];total:number}>()
  const owned=ownerPage?.items??items.filter(row=>row.owner.id===owner.id)
  useEffect(()=>{
    let active=true
    api<{items:Item[];total:number}>('catalog?owner='+owner.id)
      .then(page=>{if(active&&page.total)setOwnerPage(page)})
      .catch(()=>{})
    return ()=>{active=false}
  },[owner.id])
  const login = '/?account&listing=' + item.id + (canBook ? '&from='+start+'&to='+end : '')
  useEffect(() => {
    let current = true
    function fail(e: unknown) { if (current) warn(message(e)) }
    api<{id:string}[]>('listings/'+item.id+'/images').then(rows => {
      if (current) setImages(rows.map(row=>row.id))
    }).catch(fail)
    api<Review[]>('reviews/'+owner.id).then(rows => { if(current) setReviews(rows) }).catch(fail)
    api<{created_at:string}>('users/'+owner.id).then(user => {
      if(current) setJoined(new Date(user.created_at).toLocaleDateString('ru-RU',{month:'long',year:'numeric'}))
    }).catch(fail)
    const check = () => {
      if(me) api<{online:boolean}>('presence/'+owner.id).then(data => {
        if(current) presence(data.online)
      }).catch(()=>{ if(current) presence(undefined) })
    }
    check()
    const timer = setInterval(check,30000)
    return () => { current=false; clearInterval(timer) }
  },[item.id,owner.id,me])
  async function run(task:()=>Promise<void>) {
    if (busy) return
    lock(true); warn(''); inform('')
    try { await task() } catch(e) { warn(message(e)) } finally { lock(false) }
  }
  const photo = () => listingPhoto({...item,image:images[index] || item.image})
  const arrows = images.length > 1 && <>
    <button className="rp-prev" aria-label="Предыдущее фото" onClick={()=>select((index+images.length-1)%images.length)}><ChevronLeft/></button>
    <button className="rp-next" aria-label="Следующее фото" onClick={()=>select((index+1)%images.length)}><ChevronRight/></button>
  </>
  return <main className="rp">
    <div className="rp-bar">
      <button onClick={back}><ArrowLeft size={18}/>Назад</button>
      <span>{categories[item.category.slug] || item.category.name}</span>
      <button aria-label="Поделиться" onClick={async()=>{
        const url = location.origin+'/?product='+item.id
        try { await navigator.clipboard.writeText(url); inform('Ссылка скопирована') }
        catch { window.prompt('Скопируйте ссылку',url) }
      }}><Share2 size={19}/></button>
      <button aria-label="В избранное" aria-pressed={active} onClick={toggle}><Heart size={20} fill={active?'#ef476f':'none'}/></button>
    </div>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <div className="rp-grid">
      <div className="rp-body">
        <div className="rp-top">
      <section className="rp-gallery">
        <div className="rp-photo">
          <button className="rp-enlarge" onClick={()=>zoom.current?.showModal()} aria-label="Увеличить фото">{photo()}<Maximize2 size={18}/></button>
          {arrows}
        </div>
        {images.length>1 && <div className="rp-thumbs">{images.map((id,i)=><button key={id} aria-pressed={i===index} onClick={()=>select(i)}>
          <img src={'/api/v1/images/'+id} alt={'Фото '+(i+1)}/></button>)}</div>}
        <dialog ref={zoom} className="rp-zoom" onClick={e=>{if(e.target===e.currentTarget) zoom.current?.close()}}>
          {photo()}{arrows}<button className="rp-close" aria-label="Закрыть" onClick={()=>zoom.current?.close()}><X/></button>
        </dialog>
      </section>
      <section className="rp-info">
        <h1>{t(item.title)}</h1>
        <p className="rp-place"><MapPin size={17}/>{item.city}</p>
        <p className="rp-description">{t(item.description)}</p>
        <h2>Характеристики</h2>
        {Object.entries({Категория:categories[item.category.slug] || item.category.name,...details[item.title]?.[1]}).map(([key,value])=>
          <div key={key} className="rp-line"><span>{t(key)}</span><b>{t(value)}</b></div>)}
        <div className="rp-line"><span>Залог</span><b>{item.deposit ? money(item.deposit) : 'Без залога'}</b></div>
        <a href="#owner" className="rp-owner">
          <span>{owner.full_name[0]}<img alt="" src={'/api/v1/profile-images/'+owner.id+'/avatar'} onError={e=>e.currentTarget.hidden=true}/></span>
          <div><b>{owner.full_name}</b><small>{reviews?.length ? '★ '+Number(reviews[0].average).toFixed(1)+' · ' : ''}{ownerPage?.total??owned.length} объявл. {online===undefined?'':online?' · в сети':' · не в сети'}</small></div>
          <ChevronRight size={18}/>
        </a>
      </section>
        </div>
    <div className="rp-more">
      <section id="owner">
        <h2>Об арендодателе</h2>
        <div className="rp-cover"><img src={'/api/v1/profile-images/'+owner.id+'/cover'} alt="" onError={e=>e.currentTarget.hidden=true}/><b>{owner.full_name}</b></div>
        {joined && <p>Дата регистрации · {joined}</p>}
        <details><summary>Объявления владельца · {ownerPage?.total??owned.length}</summary>
          {owned.map(row=><button className="rp-line" key={row.id} disabled={row.id===item.id} onClick={()=>open(row)}>{row.title}<b>{money(row.price_per_day)}</b></button>)}
          {ownerPage && owned.length<ownerPage.total && <button disabled={busy} onClick={()=>run(async()=>{
            const next=await api<{items:Item[];total:number}>('catalog?owner='+owner.id+'&offset='+owned.length)
            setOwnerPage({total:next.total,items:[...owned,...next.items]})
          })}>Показать ещё</button>}
        </details>
        {!mine && me && <form className="rp-chat" onSubmit={e=>{
          e.preventDefault()
          const body=String(new FormData(e.currentTarget).get('body')).trim()
          if(body) void run(async()=>{
            await api('messages','POST',{body,listing_id:item.id,recipient:owner.id})
            location.assign('/?account&tab=3')
          })
        }}><input name="body" placeholder="Задать вопрос владельцу" required maxLength={2000}/><button aria-label="Отправить" disabled={busy}><Send size={19}/></button></form>}
        <h2>Отзывы {reviews && '· '+reviews.length}</h2>
        {reviews?.length===0 && <p>Пока нет отзывов</p>}
        {reviews?.map((review,i)=><p key={i}>★ {review.rating} · {review.body}</p>)}
      </section>
      <section id="pickup"><h2>Где забрать</h2>
        <p>{address}{!item.pickup && ' · Точное место уточните в чате'}</p>
        {item.pin ? <Suspense fallback={<p>Загрузка карты…</p>}><PickupMap city={item.city} pin={item.pin}/></Suspense> : address && <><iframe title="Карта места выдачи" loading="lazy" referrerPolicy="no-referrer" src={'https://yandex.ru/map-widget/v1/?text='+query+'&z='+(item.pickup?16:11)}/>
          <a target="_blank" rel="noopener noreferrer" href={'https://yandex.kz/maps/?text='+query}>Открыть в Яндекс Картах ↗</a></>}
      </section>
    </div>
      </div>
      <aside className="rp-order">
        <h2>{money(item.price_per_day)} <small>/ сутки</small></h2>
        <BookingCalendar {...availability} start={start} end={end}
          choose={!mine ? (from,to)=>{setStart(from);setEnd(to);warn('')} : undefined}/>
        {mine ? <>
          <p>Это ваше объявление</p>
          <details className="rp-edit" onToggle={e=>edit(e.currentTarget.open)}>
            <summary>Изменить объявление</summary>
            <form onSubmit={e=>{
              e.preventDefault()
              const fields=new FormData(e.currentTarget)
              void run(async()=>{
                await api('listings/'+item.id,'PATCH',{...Object.fromEntries(fields),
                  price_per_day:Number(fields.get('price_per_day')),deposit:Number(fields.get('deposit'))})
                location.reload()
              })
            }}>
              <label>Название<input name="title" defaultValue={item.title} required minLength={3} maxLength={120}/></label>
              <label>Описание<textarea name="description" rows={4} defaultValue={item.description} maxLength={2000}/></label>
              <label>Цена за сутки, ₸<input name="price_per_day" type="number" min={1} max={10000000} required defaultValue={item.price_per_day}/></label>
              <label>Залог, ₸<input name="deposit" type="number" min={0} max={10000000} defaultValue={item.deposit}/></label>
              <label>Город<input name="city" required maxLength={100} value={city} onChange={e=>{locate(e.target.value);mark('')}}/></label>
              <label>Публичное место встречи<input name="pickup" maxLength={160} defaultValue={item.pickup}/></label>
              {editing && <Suspense fallback={<p>Загрузка карты…</p>}><PickupMap city={city} pin={pin} mark={mark}/></Suspense>}
              <button className="rp-action" disabled={busy || !pin}>Сохранить</button>
            </form>
          </details>
          {images.length<10 && <label className="rp-action"><Camera size={18}/>Добавить фото
            <input hidden type="file" accept="image/*" disabled={busy} onChange={e=>{
              const file=e.target.files?.[0]
              e.target.value=''
              if(file) void run(async()=>{
                const result=await api<{id:string}>('listings/'+item.id+'/images','POST',await preparePhoto(file))
                setImages(old=>[...old,result.id]); select(images.length); inform('Фото добавлено')
              })
            }}/></label>}
          <a href="/?account&tab=2">Заявки на аренду →</a>
        </> : <>
          <form onSubmit={e=>{
            e.preventDefault()
            if(me && canBook) void run(async()=>{
              try {
                await api('rentals','POST',{listing_id:item.id,start_date:start,end_date:end})
              } catch(e) {
                availability.refresh()
                throw e
              }
              location.assign('/?account&tab=2')
            })
          }}>
            <div className="bc-inputs">
            <label>{l('Начало','Басталуы','Start')}<input name="start_date" type="date" required min={today} value={start} onChange={e=>{setStart(e.target.value);setEnd('');warn('')}}/></label>
            <label>{l('Возврат','Қайтару','Return')}<input name="end_date" type="date" required min={start||today} value={end} onChange={e=>{setEnd(e.target.value);warn('')}}/></label>
            </div>
            {start && end && (!days || days>365) && <p role="alert">Выберите от 1 до 365 суток</p>}
            <div className="rp-line"><span>Итого · {days} сут.</span><b>{!days || unavailable || days>365 ? "—" : money(days*item.price_per_day)}</b></div>
            <div className="rp-line"><span>{l('Возвратный залог','Қайтарылатын кепілақы','Refundable deposit')}</span><b>{money(item.deposit)}</b></div>
            {canBook && <div className="rp-line ah-budget"><span>{l('С учётом залога','Кепілақымен бірге','Including deposit')}</span><b>{money(days*item.price_per_day+item.deposit)}</b></div>}
            {me ? <button className="rp-action" disabled={!canBook}>{l('Забронировать','Брондау','Book')}</button> : <a className="rp-action" href={login}>{l('Войти и забронировать','Кіру және брондау','Sign in to book')}</a>}
            <small>День возврата не оплачивается. Заявку подтверждает владелец.</small>
          </form>
          {me && <a href="#owner">Написать владельцу</a>}
        </>}
        {demo && <button onClick={demo} className="text-sm text-indigo-700">Попробовать демо-аренду</button>}
        <a className="rp-place" href="#pickup"><MapPin size={18}/>{address || 'Уточнить место выдачи'}</a>
      </aside>
    </div>
    <h2>Похожие товары</h2>
    <div className="rp-similar">{similar.map(row=><button key={row.id} onClick={()=>open(row)}>
      <div>{listingPhoto(row)}</div><b>{money(row.price_per_day)} / сутки</b>{t(row.title)}</button>)}</div>
  </main>
}
