import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { l, lang } from './market'
import { overlaps, type useAvailability } from './useAvailability'
import './bookingCalendar.css'

type Props = ReturnType<typeof useAvailability> & {
  start:string
  end:string
  choose?:(start:string,end:string)=>void
}
const iso=(value:Date)=>value.toISOString().slice(0,10)
const dayMs=86400000

export function BookingCalendar({calendar,failed,refresh,start,end,choose}:Props){
  const [month,setMonth]=useState(start.slice(0,7))
  const free=l('Свободно','Бос','Available')
  const busy=l('Занято','Бос емес','Booked')
  const returnOnly=l('Только возврат','Тек қайтару','Return only')
  if(failed) return <div className="bc-error" role="alert">
    {l('Не удалось проверить даты','Күндерді тексеру мүмкін болмады','Could not check dates')}
    <button type="button" onClick={refresh}>{l('Повторить','Қайталау','Retry')}</button>
  </div>
  if(!calendar) return <small>{l('Проверяем даты…','Күндер тексерілуде…','Checking dates…')}</small>
  const {today}=calendar
  const first=today.slice(0,7)
  const active=month>first?month:first
  const [year,m]=active.split('-').map(Number)
  const date=(day:number)=>new Date(Date.UTC(year,m-1,day))
  const offset=(date(1).getUTCDay()+6)%7
  const count=new Date(Date.UTC(year,m,0)).getUTCDate()
  const locale=lang()
  const fmt=(d:Date, options:Intl.DateTimeFormatOptions)=>d.toLocaleDateString(locale,{...options,timeZone:'UTC'})
  const picking=!!start&&!end&&start>=today&&!overlaps(calendar,start,'')
  const invalid=overlaps(calendar,start,end)
  const nextBusy=calendar.busy.find(p=>p.start>start)?.start
  const title=l('Доступность','Бос күндер','Availability')
  return <section className="booking-calendar" aria-label={title}>
    <div className="bc-heading">
      <strong>{title}</strong>
      {choose && start && <button type="button" onClick={()=>choose('','')}>{l('Сбросить','Тазалау','Clear')}</button>}
    </div>
    <div className="bc-month">
      <button type="button" aria-label={l('Предыдущий месяц','Алдыңғы ай','Previous month')} disabled={active===first}
        onClick={()=>setMonth(iso(date(0)).slice(0,7))}><ChevronLeft size={18}/></button>
      <b aria-live="polite">{fmt(date(1),{month:'long',year:'numeric'})}</b>
      <button type="button" disabled={active==='9999-12'} aria-label={l('Следующий месяц','Келесі ай','Next month')}
        onClick={()=>setMonth(iso(date(count+1)).slice(0,7))}><ChevronRight size={18}/></button>
    </div>
    <div className="bc-days">
      {Array.from({length:7},(_,i)=><span key={i}>{fmt(date(1-offset+i),{weekday:'short'})}</span>)}
      {Array.from({length:count},(_,index)=>{
        const day=date(index+1)
        const key=iso(day)
        const past=key<today
        const taken=overlaps(calendar,key,'')
        const boundary=picking && key===nextBusy && +day-Date.parse(start)<=365*dayMs
        const canEnd=picking && key>start && (!nextBusy || key<=nextBusy) && +day-Date.parse(start)<=365*dayMs
        const selected=!invalid && (key===start||key===end)
        const within=!invalid && key>start && key<end
        const state=past?'past':taken?'busy':'free'
        const status=past?l('Прошло','Өткен күн','Past'):boundary?returnOnly:taken?busy:free
        return <button key={key} type="button" data-date={key} data-state={state} title={status}
          style={index===0?{gridColumnStart:offset+1}:undefined}
          className={[selected?'bc-edge':'',within?'bc-range':'',boundary?'bc-return':''].join(' ')}
          aria-label={fmt(day,{day:'numeric',month:'long',year:'numeric'})+' · '+status}
          aria-pressed={selected} disabled={!choose||past||(taken&&!boundary)}
          onClick={()=>canEnd?choose?.(start,key):choose?.(key,'')}>{index+1}</button>
      })}
    </div>
    <div className="bc-key"><span>{free}</span><span>{busy}</span></div>
    {choose && <small aria-live="polite">{invalid?
      l('Эти даты уже заняты. Выберите другие.','Бұл күндер бос емес. Басқа күндерді таңдаңыз.','Dates no longer available. Choose another range.'):
      picking?l('Выберите возврат. До первой занятой даты включительно.','Қайтару күнін таңдаңыз. Алғашқы бос емес күні қайтаруға болады.','Choose a return date up to the first booked day.'):
      !end?l('Выберите начало аренды','Жалға алу күнін таңдаңыз','Choose a start date'):
      l('Нажмите на день, чтобы изменить даты','Өзгерту үшін күнді таңдаңыз','Select a day to change dates')}</small>}
  </section>
}

