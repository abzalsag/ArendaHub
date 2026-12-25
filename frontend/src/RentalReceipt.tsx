import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { QrCode, Printer } from 'lucide-react'
import type { Rental } from './Account'
import './receipt.css'

const day=(s:string)=>s.slice(0,10).split('-').reverse().join('.')
const time=(s:string)=>new Date(s).toLocaleString('ru-RU')
const money=(n:number)=>n.toLocaleString('ru-RU')+' ₸'

export function RentalReceipt({rental:r}:{rental:Rental}){
  const ref=useRef<HTMLDialogElement>(null)
  const [visible,setVisible]=useState(false)
  const link=location.origin+'/?account&tab=2&receipt='+r.id
  useEffect(()=>{
    const url=new URL(location.href)
    if(url.searchParams.get('receipt')===r.id) {
      ref.current?.showModal()
      url.searchParams.delete('receipt')
      history.replaceState(history.state,'',url)
    }
  },[r.id])
  const cancelled=r.status==='cancelled'
  const days=Math.round((Date.parse(r.ends_at)-Date.parse(r.starts_at))/86400000)
  return <>
    <button className="receipt-trigger" type="button" onClick={()=>ref.current?.showModal()}>
      <QrCode size={18}/> {cancelled?'Отменённая бронь':'Подтверждение аренды · QR'}
    </button>
    {createPortal(<dialog ref={ref} onBeforeToggle={e=>setVisible(e.newState==="open")} className="ah-receipt" aria-label="Подтверждение аренды">
      <header>ArendaHub <button onClick={()=>ref.current?.close()}>Закрыть</button></header>
      <h2>{cancelled?'Бронь отменена':r.status==='completed'?'Аренда завершена':r.received_at?'Аренда в процессе':'Бронь подтверждена'}</h2>
      <h3>{r.title}</h3>
      <div className="receipt-proof">
        {visible && <QRCodeSVG value={link} size={152} level="M" marginSize={4} title="Открыть подтверждение аренды"/>}
        <div>
          <strong>{r.received_at?'Товар получен':cancelled?'Бронь отменена':r.status==='completed'?'Дата получения не указана':'Получение ещё не подтверждено'}</strong>
          {r.received_at && <b>{time(r.received_at)}</b>}
          <small>QR открывает документ в аккаунте арендатора или владельца</small>
        </div>
      </div>
      <small>№ {r.id}<br/>Подтверждено {time(r.confirmed_at!)}</small>
      <dl>
        <dt>Арендатор</dt><dd>{r.renter_name}</dd>
        <dt>Владелец</dt><dd>{r.owner_name}</dd>
        <dt>Начало по плану</dt><dd>{day(r.starts_at)}</dd>
        <dt>Вернуть до</dt><dd>{day(r.ends_at)}</dd>
        {r.returned_at && <><dt>Возвращено</dt><dd>{time(r.returned_at)}</dd></>}
        <dt>Суток</dt><dd>{days}</dd>
        <dt>Стоимость</dt><dd><b>{money(r.agreed_total_kzt)}</b></dd>
      </dl>
      {r.paid_at ? <>
        <b>{r.refunded_at?'Демо-оплата возвращена':'Демо-оплата прошла'} · {r.method}</b>
        <p>{money(r.amount ?? 0)} · Бонусы {r.points ?? 0}<br/>{time(r.refunded_at || r.paid_at)}</p>
      </> : <p>Оплата не проводилась</p>}
      <small>{cancelled && 'Подтверждение недействительно. '}Документ не является фискальным чеком. Реальные деньги не списываются.</small>
      <button onClick={()=>window.print()}><Printer size={16}/> Печать / Сохранить PDF</button>
    </dialog>,document.body)}
  </>
}
