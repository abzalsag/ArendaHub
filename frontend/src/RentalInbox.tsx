import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { l } from './market'
import { Bell, X } from 'lucide-react'
import { access, api, catalogProfile } from './catalogSession'
import { InboxContext, useInbox, rentalDates, type Notice } from './inbox'
import './inbox.css'

export function RentalNotice({note}: {note:Notice}) {
  const {refresh}=useInbox()
  const [busy,lock]=useState(false)
  const [error,warn]=useState('')
  if(!note.rental_id || !note.starts_at) return null
  const available=note.kind==='dates_available' && note.payload?.start && note.payload.end
  const conflict=note.payload?.reason==='dates_busy'
  const first=note.payload?.first_day
  const last=note.payload?.last_day
  const format=(day:string)=>day.split('-').reverse().join('.')
  async function decide(action:'confirm'|'reject'){
    if(busy) return
    lock(true)
    try {
      await api('rentals/'+note.rental_id+'/'+action,'PATCH')
    } catch(e){warn(e instanceof Error?e.message:'Не удалось ответить')}
    finally{lock(false); refresh()}
  }
  return <div className="request-info">
    <a href={'/?product='+note.listing_id}>{note.title}</a>
    {available || (conflict && first && last) ? <>
      {available ? <strong style={{color:'#087653'}}>{format(note.payload!.start!)} → {format(available)} · {l('возврат','қайтару','return')}</strong> : (
      <div className="busy-reason">
        {l('Заявка отклонена автоматически. Занято','Өтінім автоматты түрде қайтарылды. Бос емес күндер','Request automatically declined. Booked')}
        {' · '}{format(first!)}{first!==last && ' – '+format(last!)}
      </div>)}
      <a href={'/?product='+note.listing_id+(available?'&from='+note.payload?.start+'&to='+available:'')} onClick={async e=>{
        if(note.read_at || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        const url=e.currentTarget.href
        try { await api('notifications/'+note.id+'/read','PATCH') }
        catch { refresh() }
        location.assign(url)
      }}>{available?l('Подать заявку снова','Қайта өтінім беру','Apply again'):l('Выбрать другие даты','Басқа күндерді таңдау','Choose other dates')} →</a>
    </> : <>
    <div>{note.kind==='pending'?note.renter_name+(note.status==='pending'?' хочет арендовать':' · арендатор'):note.owner_name+' · '+note.renter_name}</div>
    <strong>{rentalDates(note.starts_at,note.ends_at)}</strong>
    <small>Возврат во вторую дату · {Number(note.agreed_total_kzt).toLocaleString('ru')} ₸</small>
    {note.kind==='pending' && note.status==='pending' ?
      <div className="request-buttons">
        <button disabled={busy} onClick={()=>decide('confirm')}>Принять</button>
        <button disabled={busy} onClick={()=>decide('reject')}>Отклонить</button>
      </div> : <a href="/?account&tab=2">Открыть аренды →</a>}
    </>}
    {error && <p role="alert">{error}</p>}
  </div>
}

export function InboxBell(){
  const {notes}=useInbox()
  const count=notes.filter(n=>!n.read_at).length
  return <a href="/?account&tab=4" className="inbox-bell" aria-label={'Уведомления · '+count}><Bell size={20}/>{count>0 && <b>{count}</b>}</a>
}

export function RentalInbox({children}:{children:ReactNode}){
  const me=catalogProfile()
  const [notes,setNotes]=useState<Notice[]>([])
  const [live,connect]=useState(false)
  const [revision,update]=useState(0)
  const refresh=useCallback(()=>update(n=>n+1),[])
  useEffect(()=>{
    if(!me) return
    let closed=false, timer=0
    let socket:WebSocket
    function start(){
      if(closed) return
      socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/v1/ws')
      socket.onopen=()=>{if(!closed) socket.send(access)}
      socket.onmessage=()=>{if(!closed){connect(true);refresh()}}
      socket.onclose=()=>{
        if(closed) return
        connect(false)
        timer=window.setTimeout(()=>api('users/me').catch(()=>{}).finally(start),3000)
      }
    }
    start()
    window.addEventListener('focus', refresh)
    const backup=window.setInterval(()=>{if(socket.readyState!==WebSocket.OPEN)refresh()},10000)
    return ()=>{closed=true;clearInterval(backup);clearTimeout(timer);socket.close();window.removeEventListener('focus',refresh)}
  },[me,refresh])
  useEffect(()=>{
    if(!me) return
    let current=true
    const load=()=>api<Notice[]>('notifications').then(data=>{if(current)setNotes(data)})
      .catch(()=>{if(current)timer=window.setTimeout(load,5000)})
    let timer=0
    void load()
    return ()=>{current=false;clearTimeout(timer)}
  },[me,revision])
  const [hidden,hide]=useState<string[]>([])
  const show=notes.find(n=>!n.read_at && !hidden.includes(n.id) && n.rental_id && (n.kind==='pending'?n.status==='pending':['confirmed','rejected','cancelled','dates_available','received','completed'].includes(n.kind)))
  const labels:Record<string,string>={received:l('Арендатор получил товар','Жалға алушы тауарды алды','Item collected'),completed:l('Возврат подтверждён · аренда завершена','Қайтару расталды · жалдау аяқталды','Return confirmed · rental completed'),dates_available:l('Даты снова свободны','Күндер қайта босады','Dates available again'),pending:'Новая заявка',confirmed:'Заявка принята',rejected:'Заявка отклонена',cancelled:'Аренда отменена'}
  return <InboxContext.Provider value={{notes,live,revision,refresh}}>
    {children}
    {show && <aside className="request-popup" role="status" key={show.id}>
      <header><Bell size={19}/>{show.payload?.reason==='dates_busy'?l('Даты заняты','Күндер бос емес','Dates booked'):labels[show.kind]}
        <button aria-label="Закрыть уведомление" onClick={()=>{
          hide(old=>[...old,show.id])
          void api('notifications/'+show.id+'/read','PATCH').then(refresh).catch(refresh)
        }}><X size={18}/></button>
      </header>
      <RentalNotice note={show}/>
    </aside>}
  </InboxContext.Provider>
}
